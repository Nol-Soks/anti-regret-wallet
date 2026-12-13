import type {
  EnrichedHolding,
  EvaluatedAsset,
  PortfolioEvaluation,
  SplitSpendLeg,
} from "./types";

const round2 = (n: number) => Number(n.toFixed(2));
const round4 = (n: number) => Number(n.toFixed(4));

export function calculateHindsight(
  purchasePriceUsd: number,
  currentPrice: number,
  price1yAgo: number | null
): EvaluatedAsset["hindsight1y"] {
  if (!price1yAgo || price1yAgo <= 0 || currentPrice <= 0) return null;

  const tokensWouldHaveSpent = purchasePriceUsd / price1yAgo;
  const effectiveCostToday = tokensWouldHaveSpent * currentPrice;

  return {
    price1yAgo: round4(price1yAgo),
    tokensWouldHaveSpent: round4(tokensWouldHaveSpent),
    effectiveCostToday: round2(effectiveCostToday),
    multiple: round2(effectiveCostToday / purchasePriceUsd),
  };
}

export function evaluateAsset(
  asset: EnrichedHolding,
  purchasePriceUsd: number,
  totalPortfolioUsd: number
): EvaluatedAsset {
  const canCoverFullPurchase = asset.balanceUsd >= purchasePriceUsd;
  const pctOfHoldingSold =
    asset.balanceUsd > 0 ? (purchasePriceUsd / asset.balanceUsd) * 100 : 100;
  const tokensNeeded =
    asset.currentPrice > 0 ? purchasePriceUsd / asset.currentPrice : 0;

  const hindsight1y = asset.isStablecoin
    ? {
        price1yAgo: 1,
        tokensWouldHaveSpent: round2(purchasePriceUsd),
        effectiveCostToday: round2(purchasePriceUsd),
        multiple: 1,
      }
    : calculateHindsight(purchasePriceUsd, asset.currentPrice, asset.price1yAgo);

  // 1. Future Cost Engine
  const bullMultiplier = asset.isStablecoin
    ? 1
    : Math.max(asset.athPrice / Math.max(asset.currentPrice, 1e-9), 1.25);

  const futureCost = {
    bear: asset.isStablecoin
      ? round2(purchasePriceUsd)
      : round2(purchasePriceUsd * 0.8),
    current: round2(purchasePriceUsd),
    bull: round2(purchasePriceUsd * bullMultiplier),
  };

  // Stablecoin fast path
  if (asset.isStablecoin) {
    return {
      symbol: asset.symbol,
      name: asset.name,
      amountHeld: round4(asset.amount),
      balanceUsd: round2(asset.balanceUsd),
      currentPrice: round4(asset.currentPrice),
      athPrice: 1,
      isStablecoin: true,
      canCoverFullPurchase,
      pctOfHoldingSold: Number(Math.min(pctOfHoldingSold, 999).toFixed(1)),
      tokensNeeded: round2(tokensNeeded),
      opportunityCostScore: 2,
      regretScore: 0.0,
      portfolioImpact: "Portfolio growth allocation unchanged",
      futureCost,
      hindsight1y,
    };
  }

  // 2. Asset Intelligence Score (0 - 100)
  const athMultiple = Math.max(
    1,
    asset.athPrice / Math.max(asset.currentPrice, 1e-9)
  );
  const portfolioShare =
    totalPortfolioUsd > 0 ? asset.balanceUsd / totalPortfolioUsd : 0;

  const growthPotentialWeight = Math.min(40, Math.log2(athMultiple) * 18);
  const concentrationWeight = Math.min(25, portfolioShare * 30);
  const momentumWeight = Math.min(
    15,
    Math.max(0, (asset.change7dPct + 10) * 0.5)
  );
  const volatilityWeight =
    asset.conviction === "high" ? 20 : asset.conviction === "low" ? 8 : 15;

  const opportunityCostScore = Math.round(
    Math.min(
      100,
      growthPotentialWeight +
        concentrationWeight +
        momentumWeight +
        volatilityWeight
    )
  );

  // 3. Regret Engine (normalized 0.0 - 10.0)
  const upsideComponent = Math.min(10, Math.log2(athMultiple) * 4.5);
  const importanceComponent = Math.min(10, portfolioShare * 12);
  const convictionMult =
    asset.conviction === "high"
      ? 1.2
      : asset.conviction === "low"
        ? 0.75
        : 1.0;

  const rawRegret =
    (upsideComponent * 0.65 + importanceComponent * 0.35) * convictionMult;
  const regretScore = Number(Math.min(10, Math.max(0.5, rawRegret)).toFixed(1));

  const portfolioImpact =
    portfolioShare >= 0.35
      ? "Reduces core growth exposure"
      : athMultiple >= 2
        ? "Gives up high recovery upside"
        : "Trims secondary speculative exposure";

  return {
    symbol: asset.symbol,
    name: asset.name,
    amountHeld: round4(asset.amount),
    balanceUsd: round2(asset.balanceUsd),
    currentPrice: round4(asset.currentPrice),
    athPrice: round4(asset.athPrice),
    isStablecoin: false,
    canCoverFullPurchase,
    pctOfHoldingSold: Number(Math.min(pctOfHoldingSold, 999).toFixed(1)),
    tokensNeeded: round4(tokensNeeded),
    opportunityCostScore,
    regretScore,
    portfolioImpact,
    futureCost,
    hindsight1y,
  };
}

export function evaluatePortfolio(
  holdings: EnrichedHolding[],
  purchasePriceUsd: number
): PortfolioEvaluation {
  const totalPortfolioUsd = round2(
    holdings.reduce((sum, h) => sum + h.balanceUsd, 0)
  );
  const assets = holdings
    .map((h) => evaluateAsset(h, purchasePriceUsd, totalPortfolioUsd))
    .sort((a, b) => a.opportunityCostScore - b.opportunityCostScore);

  const affordable = assets.filter((a) => a.canCoverFullPurchase);
  const canCoverWithSingleAsset = affordable.length > 0;
  const canAffordTotal = totalPortfolioUsd >= purchasePriceUsd;

  const bestAsset = canCoverWithSingleAsset
    ? affordable[0]
    : (assets[0] ?? null);

  // Worst asset is the highest-regret holding in the wallet
  const worstAsset =
    assets.length > 0
      ? [...assets].sort((a, b) => b.regretScore - a.regretScore)[0]
      : null;

  // Build greedy split-spend plan if no single asset covers the purchase
  const splitPlan: SplitSpendLeg[] = [];
  if (!canCoverWithSingleAsset && assets.length > 0) {
    let remaining = purchasePriceUsd;
    for (const asset of assets) {
      if (remaining <= 0.01) break;
      if (asset.balanceUsd <= 0) continue;

      const spendUsd = Math.min(asset.balanceUsd, remaining);
      splitPlan.push({
        symbol: asset.symbol,
        usdAmount: round2(spendUsd),
        tokenAmount: round4(spendUsd / Math.max(asset.currentPrice, 1e-9)),
        pctOfHoldingSold: Number(((spendUsd / asset.balanceUsd) * 100).toFixed(1)),
      });
      remaining -= spendUsd;
    }
  }

  let reason = "No liquid holdings found to cover this purchase.";
  if (bestAsset && worstAsset) {
    if (canCoverWithSingleAsset) {
      reason = bestAsset.isStablecoin
        ? `Spending ${bestAsset.symbol} preserves 100% of your ${worstAsset.symbol} upside (ATH cost: $${worstAsset.futureCost.bull.toLocaleString()}).`
        : `${bestAsset.symbol} carries the lowest opportunity cost (${bestAsset.regretScore}/10 regret) compared to ${worstAsset.symbol} (${worstAsset.regretScore}/10).`;
    } else if (canAffordTotal) {
      reason = `No single token covers $${purchasePriceUsd}. Combine ${splitPlan
        .map((s) => `$${s.usdAmount} ${s.symbol}`)
        .join(" + ")} to avoid touching higher-conviction bags.`;
    } else {
      reason = `Portfolio total ($${totalPortfolioUsd.toLocaleString()}) is below the $${purchasePriceUsd.toLocaleString()} purchase price.`;
    }
  }

  return {
    purchasePriceUsd: round2(purchasePriceUsd),
    totalPortfolioUsd,
    canAffordTotal,
    canCoverWithSingleAsset,
    bestAsset,
    worstAsset,
    reason,
    splitPlan,
    assets,
  };
}
