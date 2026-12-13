import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../index";
import { portfolioSnapshots } from "../db/schema";
import {
  enrichHoldingsWithMarketData,
  fetchSolanaWalletBalances,
  getDemoRawHoldings,
} from "../services/coingecko";

const portfolioRequestSchema = z.object({
  walletAddress: z.string().trim().min(32).max(64).optional(),
  demo: z.boolean().optional(),
});

export const portfolioRoute = new Hono<AppEnv>();

portfolioRoute.post("/", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = portfolioRequestSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: "Provide a valid Solana walletAddress or demo: true" }, 400);
  }

  const isDemo = Boolean(parsed.data.demo || !parsed.data.walletAddress);
  const walletAddress = isDemo ? "DEMO_SOLANA_WALLET" : parsed.data.walletAddress!;
  const db = c.get("db");

  try {
    const rawHoldings = isDemo
      ? getDemoRawHoldings()
      : await fetchSolanaWalletBalances(walletAddress, c.env.COINGECKO_PRO_API_KEY);

    const holdings = await enrichHoldingsWithMarketData(
      db,
      rawHoldings,
      c.env.COINGECKO_PRO_API_KEY
    );

    const totalUsd = Number(
      holdings.reduce((sum, h) => sum + h.balanceUsd, 0).toFixed(2)
    );

    const [snapshot] = await db
      .insert(portfolioSnapshots)
      .values({
        walletAddress,
        totalUsd,
        holdings: holdings.map((h) => ({
          symbol: h.symbol,
          name: h.name,
          address: h.address,
          amount: h.amount,
          priceUsd: h.currentPrice,
          balanceUsd: Number(h.balanceUsd.toFixed(2)),
          logoUrl: h.logoUrl ?? null,
        })),
      })
      .returning({ id: portfolioSnapshots.id });

    return c.json({
      snapshotId: snapshot?.id ?? null,
      walletAddress,
      isDemo,
      totalUsd,
      holdings,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load portfolio";
    return c.json({ error: message }, 502);
  }
});
