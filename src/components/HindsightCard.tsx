import { useState } from "react";
import { History, Copy, Check, Loader2 } from "lucide-react";
import { runHindsight, type HindsightResponse } from "../lib/api";

const COINS = ["SOL", "BTC", "ETH", "BONK", "JUP"] as const;

interface HindsightCardProps {
  defaultProductName: string;
  defaultPriceUsd: number;
}

export function HindsightCard({
  defaultProductName,
  defaultPriceUsd,
}: HindsightCardProps) {
  const [symbol, setSymbol] = useState<(typeof COINS)[number]>("SOL");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<HindsightResponse | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSimulate(nextSymbol = symbol) {
    setSymbol(nextSymbol);
    setLoading(true);
    setError(null);
    try {
      const res = await runHindsight({
        symbol: nextSymbol,
        productName: defaultProductName || "MacBook Air M4",
        priceUsd: defaultPriceUsd > 0 ? defaultPriceUsd : 1199,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run hindsight");
    } finally {
      setLoading(false);
    }
  }

  function handleCopyPost() {
    if (!data) return;
    const text = `If I bought a ${data.productName} ($${data.originalPriceUsd}) with ${data.symbol} 12 months ago (${data.tokensWouldHaveSpent} ${data.symbol}), its effective cost today would be $${data.effectiveCostToday.toLocaleString()}. ${data.verdict}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414] p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#d4a373]">
            <History className="h-3.5 w-3.5" />
            12-Month Hindsight Check
          </p>
          <h3 className="mt-1 text-lg font-semibold text-[#f3f2ee]">
            What if you bought {defaultProductName || "this"} last year?
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {COINS.map((coin) => (
            <button
              key={coin}
              type="button"
              disabled={loading}
              onClick={() => handleSimulate(coin)}
              className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition ${
                symbol === coin && data
                  ? "border-[#d4a373] bg-[#d4a373]/15 text-[#f3f2ee]"
                  : "border-white/10 bg-[#0d0d0d] text-[#9a9891] hover:border-white/25 hover:text-[#f3f2ee]"
              }`}
            >
              {coin}
            </button>
          ))}
        </div>
      </div>

      {!data && !loading && !error && (
        <div className="mt-4 flex items-center justify-between rounded-xl border border-dashed border-white/10 bg-[#0d0d0d] p-4">
          <p className="text-xs text-[#9a9891]">
            Pick any coin above to calculate the effective cost today of buying{" "}
            <span className="text-[#f3f2ee]">{defaultProductName}</span> ($
            {defaultPriceUsd}) 12 months ago.
          </p>
          <button
            type="button"
            onClick={() => handleSimulate(symbol)}
            className="shrink-0 rounded-lg bg-[#d4a373] px-3.5 py-2 text-xs font-semibold text-[#0a0a0a] transition hover:brightness-110"
          >
            Run Hindsight
          </button>
        </div>
      )}

      {loading && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/5 bg-[#0d0d0d] p-4 text-xs text-[#9a9891]">
          <Loader2 className="h-4 w-4 animate-spin text-[#d4a373]" />
          Checking historical {symbol} price from 12 months ago...
        </div>
      )}

      {error && <p className="mt-3 text-xs text-rose-400">{error}</p>}

      {data && !loading && (
        <div className="mt-5 rounded-xl border border-[#d4a373]/25 bg-[#0a0a0a] p-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#9a9891]">
                Spent 12 Months Ago
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-[#f3f2ee]">
                {data.tokensWouldHaveSpent} {data.symbol}
              </p>
              <p className="text-xs text-[#9a9891]">
                @ ${data.price1yAgo.toLocaleString()}/{data.symbol}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#9a9891]">
                Effective Cost Today
              </p>
              <p
                className={`mt-1 font-mono text-2xl font-semibold ${
                  data.deltaUsd > 0 ? "text-rose-400" : "text-emerald-400"
                }`}
              >
                ${data.effectiveCostToday.toLocaleString()}
              </p>
              <p className="text-xs text-[#9a9891]">
                {data.multiple}x original sticker price
              </p>
            </div>
            <div className="flex flex-col items-start justify-between sm:items-end">
              <p className="text-[11px] uppercase tracking-wider text-[#9a9891]">
                Net Difference
              </p>
              <p
                className={`font-mono text-lg font-semibold ${
                  data.deltaUsd > 0 ? "text-rose-400" : "text-emerald-400"
                }`}
              >
                {data.deltaUsd > 0 ? "+" : "-"}$
                {Math.abs(data.deltaUsd).toLocaleString()}
              </p>
              <button
                type="button"
                onClick={handleCopyPost}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#f3f2ee] transition hover:border-[#d4a373]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Post for X
                  </>
                )}
              </button>
            </div>
          </div>

          <p className="mt-4 border-t border-white/10 pt-3 text-xs text-[#f3f2ee]/85">
            {data.verdict}
          </p>
        </div>
      )}
    </section>
  );
}
