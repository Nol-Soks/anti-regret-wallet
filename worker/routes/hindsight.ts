import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../index";
import { enrichHoldingsWithMarketData } from "../services/coingecko";
import { calculateHindsight } from "../../src/shared/engine";

const SUPPORTED_HINDSIGHT_COINS: Record<string, { name: string; coingeckoId: string }> = {
  SOL: { name: "Solana", coingeckoId: "solana" },
  BTC: { name: "Bitcoin", coingeckoId: "bitcoin" },
  ETH: { name: "Ethereum", coingeckoId: "ethereum" },
  BONK: { name: "Bonk", coingeckoId: "bonk" },
  JUP: { name: "Jupiter", coingeckoId: "jupiter-exchange-solana" },
};

const hindsightSchema = z.object({
  symbol: z.string().trim().toUpperCase().default("SOL"),
  productName: z.string().trim().min(1).max(120).default("MacBook Air"),
  priceUsd: z.number().positive().max(1_000_000),
});

export const hindsightRoute = new Hono<AppEnv>();

hindsightRoute.post("/", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = hindsightSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: "Provide a valid symbol, productName, and priceUsd" }, 400);
  }

  const { symbol, productName, priceUsd } = parsed.data;
  const coin = SUPPORTED_HINDSIGHT_COINS[symbol];
  if (!coin) {
    return c.json(
      {
        error: `Unsupported symbol. Choose one of: ${Object.keys(SUPPORTED_HINDSIGHT_COINS).join(", ")}`,
      },
      400
    );
  }

  try {
    const [enriched] = await enrichHoldingsWithMarketData(
      c.get("db"),
      [
        {
          symbol,
          name: coin.name,
          address: "hindsight",
          coingeckoId: coin.coingeckoId,
          amount: 100, // dummy balance solely to pass >= $1 filter
          priceUsd: 0,
          balanceUsd: 0,
          logoUrl: null,
        },
      ],
      c.env.COINGECKO_PRO_API_KEY
    );

    if (!enriched || !enriched.price1yAgo) {
      return c.json({ error: `1-year historical price unavailable for ${symbol}` }, 404);
    }

    const result = calculateHindsight(priceUsd, enriched.currentPrice, enriched.price1yAgo);
    if (!result) {
      return c.json({ error: "Unable to calculate hindsight cost" }, 500);
    }

    const deltaUsd = Number((result.effectiveCostToday - priceUsd).toFixed(2));
    const verdict =
      deltaUsd > 0
        ? `Buying that ${productName} with ${symbol} 12 months ago effectively cost you $${deltaUsd.toLocaleString()} extra.`
        : `Spending ${symbol} on that ${productName} 12 months ago actually saved you $${Math.abs(deltaUsd).toLocaleString()} compared to holding.`;

    return c.json({
      symbol,
      productName,
      originalPriceUsd: priceUsd,
      currentPrice: enriched.currentPrice,
      ...result,
      deltaUsd,
      verdict,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to compute hindsight";
    return c.json({ error: message }, 502);
  }
});
