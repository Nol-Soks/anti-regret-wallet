import { useState, useEffect } from "react";
import { ShieldCheck, AlertTriangle, TrendingUp, Layers } from "lucide-react";
import type { EvaluateResponse } from "../lib/api";
import type { EvaluatedAsset } from "../shared/types";

interface VerdictDashboardProps {
  result: EvaluateResponse;
}

function regretTone(score: number) {
  if (score >= 7) return { bar: "bg-rose-500", text: "text-rose-400", label: "High Regret Risk" };
  if (score >= 3.5) return { bar: "bg-[#d4a373]", text: "text-[#d4a373]", label: "Moderate Regret" };
  return { bar: "bg-emerald-500", text: "text-emerald-400", label: "Low Regret" };
}

export function VerdictDashboard({ result }: VerdictDashboardProps) {
  const { evaluation, aiExplanation, productName } = result;
  const [selectedSymbol, setSelectedSymbol] = useState<string>(
    evaluation.worstAsset?.symbol ?? evaluation.assets[0]?.symbol ?? ""
  );

  useEffect(() => {
    setSelectedSymbol(
      evaluation.worstAsset?.symbol ?? evaluation.assets[0]?.symbol ?? ""
    );
  }, [result.evaluationId, evaluation.worstAsset?.symbol]);

  const activeAsset: EvaluatedAsset | undefined =
    evaluation.assets.find((a) => a.symbol === selectedSymbol) ??
    evaluation.assets[0];

  if (!activeAsset) return null;

  const tone = regretTone(activeAsset.regretScore);
  const maxFuture = Math.max(activeAsset.futureCost.bull, activeAsset.futureCost.current, 1);

  return (
    <section className="space-y-5">
      {/* Top Recommendation Banner */}
      <div className="rounded-2xl border border-[#d4a373]/30 bg-[#141414] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              {evaluation.canCoverWithSingleAsset && evaluation.bestAsset
                ? `Recommended: Spend ${evaluation.bestAsset.tokensNeeded.toLocaleString()} ${evaluation.bestAsset.symbol}`
                : evaluation.canAffordTotal
                  ? "Recommended: Split-Asset Spend"
                  : "Insufficient Portfolio Balance"}
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#f3f2ee]">
              {productName}{" "}
              <span className="font-mono text-[#d4a373]">
                ${evaluation.purchasePriceUsd.toLocaleString()}
              </span>
            </h2>
          </div>

          {evaluation.worstAsset && (
            <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 px-4 py-2.5 text-right">
              <p className="text-[11px] uppercase tracking-wider text-[#9a9891]">
                Highest Regret Asset
              </p>
              <p className="mt-0.5 flex items-center justify-end gap-1.5 font-mono text-sm font-semibold text-rose-400">
                <AlertTriangle className="h-3.5 w-3.5" />
                Keep {evaluation.worstAsset.symbol} ({evaluation.worstAsset.regretScore}/10)
              </p>
            </div>
          )}
        </div>

        {/* Gemini Explanation Layer */}
        <p className="mt-4 border-l-2 border-[#d4a373] pl-4 text-sm leading-relaxed text-[#f3f2ee]/90">
          {aiExplanation}
        </p>

        {/* Split-Spend Plan (shown when no single token covers the item) */}
        {!evaluation.canCoverWithSingleAsset && evaluation.splitPlan.length > 0 && (
          <div className="mt-5 rounded-xl border border-white/10 bg-[#0d0d0d] p-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#d4a373]">
              <Layers className="h-3.5 w-3.5" />
              Optimal Split-Spend Allocation
            </p>
            <div className="flex flex-wrap gap-2">
              {evaluation.splitPlan.map((leg) => (
                <div
                  key={leg.symbol}
                  className="rounded-lg border border-white/10 bg-[#141414] px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-[#f3f2ee]">{leg.symbol}</span>{" "}
                  <span className="font-mono text-[#d4a373]">${leg.usdAmount}</span>{" "}
                  <span className="text-[#9a9891]">
                    ({leg.tokenAmount} · {leg.pctOfHoldingSold}% of bag)
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Asset Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs text-[#9a9891]">Inspect asset:</span>
        {evaluation.assets.map((asset) => {
          const isSelected = asset.symbol === activeAsset.symbol;
          const isBest = evaluation.bestAsset?.symbol === asset.symbol;
          return (
            <button
              key={asset.symbol}
              type="button"
              onClick={() => setSelectedSymbol(asset.symbol)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                isSelected
                  ? "border-[#d4a373] bg-[#d4a373]/15 text-[#f3f2ee]"
                  : "border-white/10 bg-[#141414] text-[#9a9891] hover:border-white/25 hover:text-[#f3f2ee]"
              }`}
            >
              <span>{asset.symbol}</span>
              <span className="font-mono text-[11px] opacity-80">
                {asset.regretScore}/10
              </span>
              {isBest && (
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  Best
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Two-Column Engine Breakdown */}
      <div className="grid gap-5 md:grid-cols-2">
        {/* Left: Regret Engine + Allocation Impact */}
        <div className="rounded-2xl border border-white/10 bg-[#141414] p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#9a9891]">
                Regret Score · {activeAsset.symbol}
              </p>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className={`font-mono text-4xl font-semibold ${tone.text}`}>
                  {activeAsset.regretScore.toFixed(1)}
                </span>
                <span className="text-sm text-[#9a9891]">/ 10</span>
              </div>
            </div>
            <span className={`rounded-full border border-white/10 px-2.5 py-1 text-xs ${tone.text}`}>
              {tone.label}
            </span>
          </div>

          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
              style={{ width: `${Math.min(100, activeAsset.regretScore * 10)}%` }}
            />
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-white/5 bg-[#0d0d0d] p-3">
              <dt className="text-[#9a9891]">Item Cost in {activeAsset.symbol}</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-[#f3f2ee]">
                {activeAsset.tokensNeeded.toLocaleString()} {activeAsset.symbol}
              </dd>
            </div>
            <div className="rounded-xl border border-white/5 bg-[#0d0d0d] p-3">
              <dt className="text-[#9a9891]">% of Holding Sold</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-[#f3f2ee]">
                {activeAsset.canCoverFullPurchase
                  ? `${activeAsset.pctOfHoldingSold}%`
                  : `Exceeds bag (${activeAsset.pctOfHoldingSold}%)`}
              </dd>
            </div>
            <div className="col-span-2 rounded-xl border border-white/5 bg-[#0d0d0d] p-3">
              <dt className="text-[#9a9891]">Portfolio Impact</dt>
              <dd className="mt-1 text-sm text-[#f3f2ee]">{activeAsset.portfolioImpact}</dd>
            </div>
          </dl>
        </div>

        {/* Right: Future Cost Engine */}
        <div className="rounded-2xl border border-white/10 bg-[#141414] p-6">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#9a9891]">
              <TrendingUp className="h-3.5 w-3.5 text-[#d4a373]" />
              Future Cost Simulation
            </p>
            <span className="font-mono text-xs text-[#9a9891]">
              ATH ${activeAsset.athPrice.toLocaleString()}
            </span>
          </div>

          <div className="mt-5 space-y-4">
            {[
              {
                label: "Bear Case (-20%)",
                value: activeAsset.futureCost.bear,
                barClass: "bg-white/30",
              },
              {
                label: "Current Cost",
                value: activeAsset.futureCost.current,
                barClass: "bg-[#f3f2ee]",
              },
              {
                label: `If ${activeAsset.symbol} Revisits ATH`,
                value: activeAsset.futureCost.bull,
                barClass: activeAsset.isStablecoin ? "bg-emerald-500" : "bg-[#d4a373]",
              },
            ].map((row) => (
              <div key={row.label}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-[#9a9891]">{row.label}</span>
                  <span className="font-mono font-semibold text-[#f3f2ee]">
                    ${row.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${row.barClass}`}
                    style={{ width: `${Math.max(4, (row.value / maxFuture) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-xl border border-white/5 bg-[#0d0d0d] p-3 text-xs text-[#9a9891]">
            Holding{" "}
            <span className="font-mono text-[#f3f2ee]">
              {activeAsset.amountHeld.toLocaleString()} {activeAsset.symbol}
            </span>{" "}
            worth{" "}
            <span className="font-mono text-[#f3f2ee]">
              ${activeAsset.balanceUsd.toLocaleString()}
            </span>{" "}
            at ${activeAsset.currentPrice.toLocaleString()}/token.
          </div>
        </div>
      </div>
    </section>
  );
}
