import React, { useState } from "react";
import { History, Copy, Check, ArrowUpRight, AlertCircle } from "lucide-react";
import { runHindsight, type HindsightResponse } from "../lib/api";

interface HindsightCardProps {
  productName: string;
  priceUsd: number;
}

const HINDSIGHT_COINS = ["SOL", "BTC", "ETH", "BONK", "JUP"] as const;

export const HindsightCard: React.FC<HindsightCardProps> = ({
  productName,
  priceUsd,
}) => {
  const [selectedCoin, setSelectedCoin] = useState<string>("SOL");
  const [data, setData] = useState<HindsightResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleRunHindsight = async (coinToRun = selectedCoin) => {
    const cleanName = productName.trim() || "this item";
    if (!priceUsd || priceUsd <= 0) {
      setError("Enter a valid USD price above $0 to run hindsight.");
      return;
    }

    setSelectedCoin(coinToRun);
    setIsLoading(true);
    setError(null);
    setCopied(false);

    try {
      const res = await runHindsight({
        symbol: coinToRun,
        productName: cleanName,
        priceUsd,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to compute 12-month hindsight.");
    } finally {
      setIsLoading(false);
    }
  };
  const formatUsd = (val: number) =>
    Math.abs(val).toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatTokens = (val: number) => {
    if (val >= 1000) return val.toLocaleString("en-US", { maximumFractionDigits: 2 });
    if (val >= 1) return val.toLocaleString("en-US", { maximumFractionDigits: 4 });
    return val.toLocaleString("en-US", { maximumFractionDigits: 6 });
  };

  const handleCopyForX = async () => {
    if (!data) return;
    const costMore = data.deltaUsd > 0;
    const deltaText = costMore
      ? `+$${Math.abs(data.deltaUsd).toFixed(2)} more than sticker price`
      : `saved $${Math.abs(data.deltaUsd).toFixed(2)} vs holding`;

    const shareText = [
      `12-Month Crypto Spending Hindsight (${data.symbol}):`,
      `Buying a $${data.originalPriceUsd.toFixed(0)} ${data.productName} with ${formatTokens(data.tokensWouldHaveSpent)} ${data.symbol} 12 months ago effectively costs $${data.effectiveCostToday.toFixed(2)} today (${data.multiple.toFixed(2)}x — ${deltaText}).`,
      `${data.verdict}`,
      `Checked via Wealth Translator`,
    ].join("\n\n");

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Unable to copy to clipboard.");
    }
  };

  return (
    <section className="hw-panel">
      <div className="border-b-[1.5px] border-ink px-5 py-3 bg-recessed flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="w-3.5 h-3.5" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-widest">
            03 // 12-MONTH HINDSIGHT TIME-CAPSULE
          </span>
        </div>
        <span className="font-mono text-[10px] uppercase text-muted">
          WORKS WITH OR WITHOUT WALLET
        </span>
      </div>

      <div className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight">
              What if you bought{" "}
              <span className="underline decoration-signal decoration-2 underline-offset-4">
                {productName.trim() || "this item"}
              </span>{" "}
              12 months ago?
            </h2>
            <p className="font-mono text-xs text-muted mt-1">
              Select an asset to simulate historical token spend at $
              {(priceUsd || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })} USD:
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center border-[1.5px] border-ink bg-paper p-0.5">
              {HINDSIGHT_COINS.map((coin) => {
                const active = selectedCoin === coin;
                return (
                  <button
                    key={coin}
                    type="button"
                    onClick={() => handleRunHindsight(coin)}
                    disabled={isLoading}
                    className={`px-2.5 py-1.5 font-mono text-xs font-bold transition-colors cursor-pointer ${
                      active ? "bg-ink text-card" : "text-ink hover:bg-recessed"
                    }`}
                  >
                    {coin}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => handleRunHindsight(selectedCoin)}
              disabled={isLoading}
              className="hw-btn bg-signal text-white px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              {isLoading ? "Simulating..." : "Run Hindsight"}
            </button>
          </div>
        </div>
        {error && (
          <div className="mt-4 border border-signal bg-[#FDECE8] text-signal px-3.5 py-2 font-mono text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {data && (
          <div className="mt-5 border-[1.5px] border-ink bg-paper p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-dashed border-ink/40">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-muted">
                  HISTORICAL SPEND AUDIT // {data.symbol} @ ${data.price1yAgo.toFixed(2)} (12M AGO)
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                  <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums">
                    {formatUsd(data.effectiveCostToday)}
                  </span>
                  <span className="font-mono text-xs px-2 py-0.5 border border-ink bg-card font-bold tabular-nums">
                    {data.multiple.toFixed(2)}x
                  </span>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums px-2 py-0.5 border ${
                      data.deltaUsd > 0
                        ? "border-signal bg-[#FDECE8] text-signal"
                        : "border-emerald-ink bg-[#E6F2EE] text-emerald-ink"
                    }`}
                  >
                    {data.deltaUsd > 0
                      ? `+${formatUsd(data.deltaUsd)} REGRET COST`
                      : `-${formatUsd(data.deltaUsd)} NET SAVED`}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyForX}
                className="hw-btn bg-card text-ink px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-ink" />
                    <span>Copied Post</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Post for X</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>

            <div className="pt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-medium text-ink leading-relaxed">
                {data.verdict}
              </p>
              <div className="font-mono text-[11px] text-muted shrink-0 tabular-nums">
                SPENT: {formatTokens(data.tokensWouldHaveSpent)} {data.symbol} (NOW{" "}
                {formatUsd(data.currentPrice)}/ea)
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
