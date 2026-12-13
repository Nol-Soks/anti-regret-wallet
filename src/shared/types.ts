export type ConvictionLevel = "low" | "medium" | "high";

export interface EnrichedHolding {
  symbol: string;
  name: string;
  address: string;
  coingeckoId: string | null;
  amount: number;
  currentPrice: number;
  balanceUsd: number;
  athPrice: number;
  change7dPct: number;
  price1yAgo: number | null;
  isStablecoin: boolean;
  logoUrl?: string | null;
  conviction?: ConvictionLevel;
}

export interface EvaluatedAsset {
  symbol: string;
  name: string;
  amountHeld: number;
  balanceUsd: number;
  currentPrice: number;
  athPrice: number;
  isStablecoin: boolean;
  canCoverFullPurchase: boolean;
  pctOfHoldingSold: number;
  tokensNeeded: number;
  opportunityCostScore: number; // 0 - 100 (lower = better to spend)
  regretScore: number;          // 0.0 - 10.0 (higher = more regret)
  portfolioImpact: string;
  futureCost: {
    bear: number;
    current: number;
    bull: number;
  };
  hindsight1y: {
    price1yAgo: number;
    tokensWouldHaveSpent: number;
    effectiveCostToday: number;
    multiple: number;
  } | null;
}

export interface SplitSpendLeg {
  symbol: string;
  usdAmount: number;
  tokenAmount: number;
  pctOfHoldingSold: number;
}

export interface PortfolioEvaluation {
  purchasePriceUsd: number;
  totalPortfolioUsd: number;
  canAffordTotal: boolean;
  canCoverWithSingleAsset: boolean;
  bestAsset: EvaluatedAsset | null;
  worstAsset: EvaluatedAsset | null;
  reason: string;
  splitPlan: SplitSpendLeg[];
  assets: EvaluatedAsset[];
}
