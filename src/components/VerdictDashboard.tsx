import React, { useState, useEffect } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Split,
  TrendingDown,
  TrendingUp,
  Minus,
  Layers,
} from "lucide-react";
import type { EvaluatedAsset } from "../shared/types";
import type { EvaluateResponse } from "../lib/api";



interface VerdictDashboardProps {
  result: EvaluateResponse;
}

export const VerdictDashboard: React.FC<VerdictDashboardProps> = ({ result }) => {
  const { productName, aiExplanation, evaluation } = result;
  const {
    purchasePriceUsd,
    canAffordTotal,
    canCoverWithSingleAsset,
    bestAsset,
    worstAsset,
    splitPlan,
    assets,
  } = evaluation;

  const [selectedSymbol, setSelectedSymbol] = useState<string>(
    bestAsset?.symbol ?? assets[0]?.symbol ?? ""
  );

  useEffect(() => {
    setSelectedSymbol(bestAsset?.symbol ?? assets[0]?.symbol ?? "");
  }, [result, bestAsset, assets]);

  const activeAsset: EvaluatedAsset | undefined =
    assets.find((a) => a.symbol === selectedSymbol) ?? bestAsset ?? assets[0];

  const formatUsd = (val: number) =>
    val.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatTokens = (val: number) => {
    if (val === 0) return "0";
    if (val >= 1000) return val.toLocaleString("en-US", { maximumFractionDigits: 2 });
    if (val >= 1) return val.toLocaleString("en-US", { maximumFractionDigits: 4 });
    return val.toLocaleString("en-US", { maximumFractionDigits: 6 });
  };

  const getRegretTier = (score: number) => {
    if (score <= 3.3) {
      return {
        label: "LOW REGRET",
        badgeClass: "bg-[#E6F2EE] text-emerald-ink border-emerald-ink",
      };
    }
    if (score <= 6.6) {
      return {
        label: "MODERATE REGRET",
        badgeClass: "bg-[#FEF3C7] text-amber-ink border-amber-ink",
      };
    }
    return {
      label: "CRITICAL REGRET",
      badgeClass: "bg-[#FDECE8] text-signal border-signal",
    };
  };

  const markerLeftPct = activeAsset
    ? Math.min(98, Math.max(0, (activeAsset.regretScore / 10) * 100))
    : 0;
  return (
    <div className="hw-panel">
      <div className="border-b-[1.5px] border-ink px-5 py-3 bg-recessed flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-bold uppercase tracking-widest">
          02 // OPPORTUNITY-COST AUDIT SLIP
        </span>
        <div className="font-mono text-[11px] text-muted uppercase">
          TARGET: <span className="text-ink font-semibold">{productName}</span> ({formatUsd(purchasePriceUsd)})
        </div>
      </div>

      <div className="p-5 sm:p-6 border-b-[1.5px] border-ink">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          {!canAffordTotal ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 border-[1.5px] border-signal bg-[#FDECE8] text-signal font-mono text-xs font-bold uppercase tracking-wider">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>INSUFFICIENT PORTFOLIO LIQUIDITY</span>
            </div>
          ) : !canCoverWithSingleAsset ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 border-[1.5px] border-amber-ink bg-[#FEF3C7] text-amber-ink font-mono text-xs font-bold uppercase tracking-wider">
              <Split className="w-4 h-4 shrink-0" />
              <span>SPLIT-ASSET SPEND RECOMMENDED</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 border-[1.5px] border-emerald-ink bg-[#E6F2EE] text-emerald-ink font-mono text-xs font-bold uppercase tracking-wider">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>CLEARED TO SPEND: {bestAsset?.symbol ?? "ASSET"}</span>
            </div>
          )}

          {worstAsset && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-signal bg-[#FDECE8] text-signal font-mono text-[11px] font-semibold uppercase tracking-wider">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>
                KEEP {worstAsset.symbol} ({worstAsset.regretScore.toFixed(1)}/10)
              </span>
            </div>
          )}
        </div>

        <div className="bg-recessed/70 border-l-[3px] border-ink pl-4 pr-3 py-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted mb-1">
            ADVISOR VERDICT // DETERMINISTIC ENGINE SUMMARY
          </p>
          <p className="text-sm sm:text-base leading-relaxed font-medium text-ink">
            {aiExplanation}
          </p>
        </div>

        {splitPlan.length > 0 && (
          <div className="mt-4 border-[1.5px] border-ink bg-card p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                OPTIMAL SPLIT-SPEND ALLOCATION
              </span>
              <span className="font-mono text-[11px] text-muted">
                {splitPlan.length} LEGS
              </span>
            </div>
            <div className="divide-y divide-ink/20 border-t border-b border-ink/20">
              {splitPlan.map((leg) => (
                <div
                  key={leg.symbol}
                  className="py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-bold px-1.5 py-0.5 bg-recessed border border-ink">
                      {leg.symbol}
                    </span>
                    <span className="text-muted">
                      {formatTokens(leg.tokenAmount)} {leg.symbol}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="font-bold">{formatUsd(leg.usdAmount)}</span>
                    <span className="text-[11px] text-muted">
                      ({leg.pctOfHoldingSold.toFixed(1)}% of bag)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {assets.length > 0 && (
        <div className="border-b-[1.5px] border-ink bg-recessed px-5 py-3">
          <div className="font-mono text-[10px] uppercase tracking-widest text-muted mb-2">
            INSPECT PORTFOLIO TOKEN // CLICK TO AUDIT SCENARIOS
          </div>
          <div className="flex flex-wrap gap-2">
            {assets.map((asset) => {
              const isSelected = asset.symbol === activeAsset?.symbol;
              const isBest = bestAsset?.symbol === asset.symbol;
              return (
                <button
                  key={asset.symbol}
                  type="button"
                  onClick={() => setSelectedSymbol(asset.symbol)}
                  className={`px-3 py-1.5 font-mono text-xs border-[1.5px] border-ink transition-all cursor-pointer flex items-center gap-2 ${
                    isSelected
                      ? "bg-ink text-card font-bold translate-x-[1px] translate-y-[1px]"
                      : "bg-card text-ink hover:bg-paper"
                  }`}
                >
                  <span>{asset.symbol}</span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      isSelected ? "text-card/80" : "text-muted"
                    }`}
                  >
                    {asset.regretScore.toFixed(1)}
                  </span>
                  {isBest && (
                    <span
                      className={`text-[9px] uppercase px-1 border ${
                        isSelected
                          ? "border-card/50 bg-emerald-ink text-white"
                          : "border-emerald-ink bg-[#E6F2EE] text-emerald-ink"
                      }`}
                    >
                      BEST
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeAsset && (
        <div className="p-5 sm:p-6 space-y-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-mono text-xs font-bold uppercase tracking-wider">
                  REGRET INDEX // {activeAsset.name} ({activeAsset.symbol})
                </h3>
                <p className="text-xs text-muted mt-0.5">{activeAsset.portfolioImpact}</p>
              </div>
              {(() => {
                const tier = getRegretTier(activeAsset.regretScore);
                return (
                  <div
                    className={`px-2.5 py-1 border font-mono text-xs font-bold tabular-nums ${tier.badgeClass}`}
                  >
                    {activeAsset.regretScore.toFixed(1)} / 10 — {tier.label}
                  </div>
                );
              })()}
            </div>

            <div className="border-[1.5px] border-ink bg-paper p-3.5">
              <div className="relative h-7 regret-ruler mb-1.5">
                <div
                  className="absolute top-0 bottom-0 w-1 bg-ink transition-all duration-300"
                  style={{ left: `${markerLeftPct}%` }}
                />
              </div>
              <div className="flex justify-between font-mono text-[10px] text-muted tabular-nums">
                <span>0.0 (SAFE)</span>
                <span>2.5</span>
                <span>5.0 (NEUTRAL)</span>
                <span>7.5</span>
                <span>10.0 (SEVERE)</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
              <div className="border border-ink bg-card p-3">
                <div className="font-mono text-[10px] text-muted uppercase">TOKENS NEEDED</div>
                <div className="font-mono text-xs sm:text-sm font-bold tabular-nums mt-1">
                  {formatTokens(activeAsset.tokensNeeded)} {activeAsset.symbol}
                </div>
              </div>

              <div className="border border-ink bg-card p-3">
                <div className="font-mono text-[10px] text-muted uppercase">BAG LIQUIDATED</div>
                <div
                  className={`font-mono text-xs sm:text-sm font-bold tabular-nums mt-1 ${
                    !activeAsset.canCoverFullPurchase ? "text-signal" : "text-ink"
                  }`}
                >
                  {activeAsset.pctOfHoldingSold.toFixed(1)}%
                  {!activeAsset.canCoverFullPurchase && " (SHORT)"}
                </div>
              </div>

              <div className="border border-ink bg-card p-3">
                <div className="font-mono text-[10px] text-muted uppercase">OPP. COST SCORE</div>
                <div className="font-mono text-xs sm:text-sm font-bold tabular-nums mt-1">
                  {activeAsset.opportunityCostScore} / 100
                </div>
              </div>

              <div className="border border-ink bg-card p-3">
                <div className="font-mono text-[10px] text-muted uppercase">YOUR HOLDING</div>
                <div className="font-mono text-xs sm:text-sm font-bold tabular-nums mt-1">
                  {formatTokens(activeAsset.amountHeld)} ({formatUsd(activeAsset.balanceUsd)})
                </div>
              </div>
            </div>
          </div>

          <div className="border-t-[1.5px] border-ink pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider">
                FUTURE COST TRAJECTORY // {formatTokens(activeAsset.tokensNeeded)}{" "}
                {activeAsset.symbol} VALUATION
              </h3>
              <span className="font-mono text-[11px] text-muted tabular-nums">
                SPOT: {formatUsd(activeAsset.currentPrice)} | ATH: {formatUsd(activeAsset.athPrice)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="border-[1.5px] border-ink bg-paper p-3.5">
                <div className="flex items-center justify-between font-mono text-[10px] text-muted uppercase">
                  <span>BEAR CASE (-20%)</span>
                  <TrendingDown className="w-3.5 h-3.5 text-emerald-ink" />
                </div>
                <div className="font-mono text-lg font-bold tabular-nums mt-1.5 text-emerald-ink">
                  {formatUsd(activeAsset.futureCost.bear)}
                </div>
              </div>

              <div className="border-[1.5px] border-ink bg-card p-3.5">
                <div className="flex items-center justify-between font-mono text-[10px] text-muted uppercase">
                  <span>CURRENT STICKER COST</span>
                  <Minus className="w-3.5 h-3.5 text-ink" />
                </div>
                <div className="font-mono text-lg font-bold tabular-nums mt-1.5">
                  {formatUsd(activeAsset.futureCost.current)}
                </div>
              </div>

              <div className="border-[1.5px] border-ink bg-[#FDECE8] p-3.5">
                <div className="flex items-center justify-between font-mono text-[10px] text-signal font-bold uppercase">
                  <span>BULL CASE (IF {activeAsset.symbol} REVISITS ATH)</span>
                  <TrendingUp className="w-3.5 h-3.5 text-signal" />
                </div>
                <div className="font-mono text-lg font-bold tabular-nums mt-1.5 text-signal">
                  {formatUsd(activeAsset.futureCost.bull)}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
