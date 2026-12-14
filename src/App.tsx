import { useEffect, useState } from "react";
import { Link2, ArrowRight, Loader2 } from "lucide-react";
import {
  extractProductFromUrl,
  fetchPortfolio,
  fetchPresets,
  runEvaluation,
  type EvaluateResponse,
  type PortfolioResponse,
  type ProductPreset,
} from "./lib/api";
import { WalletBar } from "./components/WalletBar";
import { VerdictDashboard } from "./components/VerdictDashboard";
import { HindsightCard } from "./components/HindsightCard";

export function App() {
  const [portfolio, setPortfolio] = useState<PortfolioResponse | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  const [presets, setPresets] = useState<ProductPreset[]>([]);
  const [productUrl, setProductUrl] = useState("");
  const [productName, setProductName] = useState("PlayStation 5 Slim");
  const [priceUsd, setPriceUsd] = useState("500");
  const [extractingUrl, setExtractingUrl] = useState(false);
  const [urlNotice, setUrlNotice] = useState<string | null>(null);

  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evalResult, setEvalResult] = useState<EvaluateResponse | null>(null);

  useEffect(() => {
    fetchPresets()
      .then((res) => setPresets(res.presets))
      .catch(() => {});
  }, []);

  async function handleLoadWallet(opts: { walletAddress?: string; demo?: boolean }) {
    setWalletLoading(true);
    setWalletError(null);
    setEvalResult(null);
    try {
      const data = await fetchPortfolio(opts);
      if (data.holdings.length === 0) {
        setWalletError("No liquid tokens (>= $1) found in this wallet.");
      }
      setPortfolio(data);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : "Failed to load wallet");
    } finally {
      setWalletLoading(false);
    }
  }

  async function handleExtractUrl() {
    const trimmed = productUrl.trim();
    if (!trimmed) return;
    setExtractingUrl(true);
    setUrlNotice(null);
    try {
      const res = await extractProductFromUrl(trimmed);
      if (res.name) setProductName(res.name);
      if (!res.fallbackRequired && res.priceUsd) {
        setPriceUsd(String(res.priceUsd));
        setUrlNotice("Extracted product details from link.");
      } else {
        setUrlNotice("Store blocked auto-price lookup. Enter the USD price manually below.");
      }
    } catch {
      setUrlNotice("Could not parse URL. Enter item name and price manually.");
    } finally {
      setExtractingUrl(false);
    }
  }

  async function handleEvaluate(e: React.FormEvent) {
    e.preventDefault();
    if (!portfolio || portfolio.holdings.length === 0) {
      setEvalError("Connect Phantom, paste a Solana address, or load the Demo Wallet first.");
      return;
    }

    const numericPrice = Number.parseFloat(priceUsd);
    if (!productName.trim() || Number.isNaN(numericPrice) || numericPrice <= 0) {
      setEvalError("Enter a valid product name and positive USD price.");
      return;
    }

    setEvaluating(true);
    setEvalError(null);
    try {
      const res = await runEvaluation({
        walletAddress: portfolio.walletAddress,
        productName: productName.trim(),
        productUrl: productUrl.trim() ? productUrl.trim() : null,
        priceUsd: numericPrice,
        holdings: portfolio.holdings,
      });
      setEvalResult(res);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : "Evaluation failed");
    } finally {
      setEvaluating(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#f3f2ee]">
      <WalletBar
        walletAddress={portfolio?.walletAddress ?? null}
        isDemo={portfolio?.isDemo ?? false}
        totalUsd={portfolio?.totalUsd ?? 0}
        loading={walletLoading}
        onLoadWallet={handleLoadWallet}
        onDisconnect={() => {
          setPortfolio(null);
          setEvalResult(null);
        }}
      />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-10">
        {walletError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            {walletError}
          </div>
        )}

        {/* Portfolio Holdings Strip */}
        {portfolio && portfolio.holdings.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#9a9891]">Loaded bags:</span>
            {portfolio.holdings.map((h) => (
              <span
                key={`${h.symbol}-${h.address}`}
                className="rounded-lg border border-white/10 bg-[#141414] px-3 py-1.5 text-xs"
              >
                <span className="font-semibold text-[#f3f2ee]">{h.symbol}</span>{" "}
                <span className="font-mono text-[#d4a373]">
                  ${h.balanceUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </span>
              </span>
            ))}
          </div>
        )}

        {/* Target Purchase Input Panel */}
        <section className="rounded-2xl border border-white/10 bg-[#141414] p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[#f3f2ee]">
                What are you about to buy?
              </h2>
              <p className="text-xs text-[#9a9891]">
                Paste a product link, pick a preset, or type a price to see which coin hurts least to spend.
              </p>
            </div>
          </div>

          {/* Preset Chips */}
          {presets.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setProductName(p.name);
                    setPriceUsd(String(p.priceUsd));
                    setProductUrl("");
                    setUrlNotice(null);
                  }}
                  className="rounded-full border border-white/10 bg-[#0d0d0d] px-3 py-1.5 text-xs text-[#9a9891] transition hover:border-[#d4a373]/50 hover:text-[#f3f2ee]"
                >
                  {p.name} · <span className="font-mono text-[#d4a373]">${p.priceUsd}</span>
                </button>
              ))}
            </div>
          )}

          {/* Optional Product Link Scraper */}
          <div className="mb-4 flex gap-2">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f6d66]" />
              <input
                type="url"
                value={productUrl}
                onChange={(e) => setProductUrl(e.target.value)}
                placeholder="Optional: paste a product URL to auto-extract price..."
                className="w-full rounded-xl border border-white/10 bg-[#0d0d0d] py-2.5 pl-9 pr-3 text-xs text-[#f3f2ee] placeholder:text-[#6f6d66] focus:border-[#d4a373] focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={extractingUrl || !productUrl.trim()}
              onClick={handleExtractUrl}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-medium text-[#f3f2ee] transition hover:border-[#d4a373] disabled:opacity-40"
            >
              {extractingUrl ? "Parsing..." : "Extract"}
            </button>
          </div>
          {urlNotice && <p className="mb-4 text-xs text-[#d4a373]">{urlNotice}</p>}

          {/* Product Name + Price Submit */}
          <form onSubmit={handleEvaluate} className="grid gap-3 sm:grid-cols-[1fr_160px_auto]">
            <input
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="Item name (e.g. PlayStation 5 Slim)"
              className="rounded-xl border border-white/10 bg-[#0d0d0d] px-3.5 py-3 text-sm text-[#f3f2ee] placeholder:text-[#6f6d66] focus:border-[#d4a373] focus:outline-none"
            />
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#9a9891]">
                $
              </span>
              <input
                type="number"
                min="1"
                step="0.01"
                value={priceUsd}
                onChange={(e) => setPriceUsd(e.target.value)}
                placeholder="500"
                className="w-full rounded-xl border border-white/10 bg-[#0d0d0d] py-3 pl-7 pr-3 font-mono text-sm text-[#f3f2ee] focus:border-[#d4a373] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={evaluating}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#d4a373] px-5 py-3 text-sm font-semibold text-[#0a0a0a] transition hover:brightness-110 disabled:opacity-50"
            >
              {evaluating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Simulating...
                </>
              ) : (
                <>
                  Check Regret
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {evalError && <p className="mt-3 text-xs text-rose-400">{evalError}</p>}
        </section>

        {/* Verdict Dashboard */}
        {evalResult && <VerdictDashboard result={evalResult} />}

        {/* Viral Hindsight Card */}
        <HindsightCard
          defaultProductName={productName}
          defaultPriceUsd={Number.parseFloat(priceUsd) || 500}
        />
      </main>
    </div>
  );
}

export default App;
