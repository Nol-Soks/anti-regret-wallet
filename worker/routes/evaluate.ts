import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { GoogleGenAI } from "@google/genai";
import type { AppEnv } from "../index";
import { evaluations } from "../db/schema";
import { evaluatePortfolio } from "../../src/shared/engine";

const holdingSchema = z.object({
  symbol: z.string(),
  name: z.string(),
  address: z.string(),
  coingeckoId: z.string().nullable(),
  amount: z.number(),
  currentPrice: z.number(),
  balanceUsd: z.number(),
  athPrice: z.number(),
  change7dPct: z.number(),
  price1yAgo: z.number().nullable(),
  isStablecoin: z.boolean(),
  logoUrl: z.string().nullable().optional(),
  conviction: z.enum(["low", "medium", "high"]).optional(),
});

const evaluateRequestSchema = z.object({
  walletAddress: z.string().default("DEMO_SOLANA_WALLET"),
  productName: z.string().trim().min(1).max(120),
  productUrl: z.string().url().optional().nullable(),
  priceUsd: z.number().positive().max(1_000_000),
  holdings: z.array(holdingSchema).min(1),
});

async function generateGeminiExplanation(
  apiKey: string,
  payload: Record<string, unknown>,
  fallback: string
): Promise<string> {
  if (!apiKey) return fallback;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [
        "You are a concise, sharp crypto spending advisor.",
        "Write exactly 2 plain-text sentences explaining which asset to spend and why, using ONLY the numbers provided in the JSON below.",
        "Do not invent numbers, do not use markdown or bullet points, and do not add disclaimers.",
        JSON.stringify(payload),
      ].join("\n"),
      config: {
        temperature: 0.3,
        maxOutputTokens: 140,
      },
    });

    const text = response.text?.trim();
    return text && text.length > 10 ? text : fallback;
  } catch {
    return fallback;
  }
}

export const evaluateRoute = new Hono<AppEnv>();

evaluateRoute.post("/", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = evaluateRequestSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      { error: "Invalid evaluation request", details: parsed.error.flatten() },
      400
    );
  }

  const { walletAddress, productName, productUrl, priceUsd, holdings } = parsed.data;
  const evaluation = evaluatePortfolio(holdings, priceUsd);

  const aiPayload = {
    productName,
    priceUsd: evaluation.purchasePriceUsd,
    canAffordTotal: evaluation.canAffordTotal,
    canCoverWithSingleAsset: evaluation.canCoverWithSingleAsset,
    bestAsset: evaluation.bestAsset
      ? {
          symbol: evaluation.bestAsset.symbol,
          tokensNeeded: evaluation.bestAsset.tokensNeeded,
          pctOfHoldingSold: evaluation.bestAsset.pctOfHoldingSold,
          regretScore: evaluation.bestAsset.regretScore,
        }
      : null,
    worstAsset: evaluation.worstAsset
      ? {
          symbol: evaluation.worstAsset.symbol,
          regretScore: evaluation.worstAsset.regretScore,
          futureCostAtAthUsd: evaluation.worstAsset.futureCost.bull,
          hindsightEffectiveCost1yUsd:
            evaluation.worstAsset.hindsight1y?.effectiveCostToday ?? null,
        }
      : null,
    splitPlan: evaluation.splitPlan,
  };

  const aiExplanation = await generateGeminiExplanation(
    c.env.GEMINI_API_KEY,
    aiPayload,
    evaluation.reason
  );

  const db = c.get("db");
  const [saved] = await db
    .insert(evaluations)
    .values({
      walletAddress,
      productName,
      productUrl: productUrl ?? null,
      priceUsd: evaluation.purchasePriceUsd,
      bestAsset: evaluation.bestAsset?.symbol ?? "NONE",
      worstAsset: evaluation.worstAsset?.symbol ?? "NONE",
      regretScore: evaluation.worstAsset?.regretScore ?? 0,
      futureCostBull: evaluation.worstAsset?.futureCost.bull ?? evaluation.purchasePriceUsd,
      hindsightCost1y: evaluation.worstAsset?.hindsight1y?.effectiveCostToday ?? null,
      aiExplanation,
    })
    .returning({ id: evaluations.id, createdAt: evaluations.createdAt });

  return c.json({
    evaluationId: saved?.id ?? null,
    createdAt: saved?.createdAt ?? null,
    productName,
    aiExplanation,
    evaluation,
  });
});

// Fetch a saved evaluation for shareable links (/share/:id)
evaluateRoute.get("/:id", async (c) => {
  const id = c.req.param("id");
  const uuidCheck = z.string().uuid().safeParse(id);
  if (!uuidCheck.success) {
    return c.json({ error: "Invalid evaluation ID" }, 400);
  }

  const db = c.get("db");
  const [row] = await db
    .select()
    .from(evaluations)
    .where(eq(evaluations.id, id))
    .limit(1);

  if (!row) return c.json({ error: "Evaluation not found" }, 404);
  return c.json({ evaluation: row });
});
