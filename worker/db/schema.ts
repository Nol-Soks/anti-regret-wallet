import {
  pgTable,
  text,
  doublePrecision,
  boolean,
  timestamp,
  jsonb,
  uuid,
} from "drizzle-orm/pg-core";

export interface PortfolioHolding {
  symbol: string;
  name: string;
  address: string;
  amount: number;
  priceUsd: number;
  balanceUsd: number;
  logoUrl?: string | null;
}

// 1. CoinGecko market + 12-month history cache
export const tokenMarketCache = pgTable("token_market_cache", {
  symbol: text("symbol").primaryKey(),
  coingeckoId: text("coingecko_id").notNull(),
  currentPrice: doublePrecision("current_price").notNull(),
  athPrice: doublePrecision("ath_price").notNull(),
  change7dPct: doublePrecision("change_7d_pct").notNull(),
  price1yAgo: doublePrecision("price_1y_ago").notNull(),
  isStablecoin: boolean("is_stablecoin").default(false).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// 2. Wallet portfolio snapshots
export const portfolioSnapshots = pgTable("portfolio_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  walletAddress: text("wallet_address").notNull(),
  totalUsd: doublePrecision("total_usd").notNull(),
  holdings: jsonb("holdings").$type<PortfolioHolding[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// 3. Saved spending evaluations (powers shareable links)
export const evaluations = pgTable("evaluations", {
  id: uuid("id").defaultRandom().primaryKey(),
  walletAddress: text("wallet_address").notNull(),
  productName: text("product_name").notNull(),
  productUrl: text("product_url"),
  priceUsd: doublePrecision("price_usd").notNull(),
  bestAsset: text("best_asset").notNull(),
  worstAsset: text("worst_asset").notNull(),
  regretScore: doublePrecision("regret_score").notNull(),
  futureCostBull: doublePrecision("future_cost_bull").notNull(),
  hindsightCost1y: doublePrecision("hindsight_cost_1y"),
  aiExplanation: text("ai_explanation").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
