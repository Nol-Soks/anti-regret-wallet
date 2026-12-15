import React, { useState, useEffect } from "react";
import {
  Link2,
  ArrowRight,
  AlertCircle,
  Terminal,
  Coins,
  Sparkles,
  Receipt,
} from "lucide-react";
import {
  fetchPortfolio,
  fetchPresets,
  extractProductFromUrl,
  runEvaluation,
  type PortfolioResponse,
  type ProductPreset,
  type EvaluateResponse,
} from "./lib/api";
import { WalletBar } from "./components/WalletBar";
import { VerdictDashboard } from "./components/VerdictDashboard";
import { HindsightCard } from "./components/HindsightCard";

const FALLBACK_PRESETS: ProductPreset[] = [
  { id: "ps5", name: "PlayStation 5 Slim", priceUsd: 500, category: "Gaming" },
  { id: "macbook", name: "MacBook Air M4", priceUsd: 1199, category: "Tech" },
  { id: "airpods", name: "AirPods Pro", priceUsd: 249, category: "Audio" },
  { id: "flight", name: "Weekend Flight", priceUsd: 400, category: "Travel" },
  { id: "sneakers", name: "Limited Sneakers", priceUsd: 180, category: "Apparel" },
];

export function App() {
  const [portfolio, setPortfolio] = useState<PortfolioResponse | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  const [presets, setPresets] = useState<ProductPreset[]>(FALLBACK_PRESETS);
  const [productUrl, setProductUrl] = useState("");
  const [extractingUrl, setExtractingUrl] = useState(false);
  const [urlNotice, setUrlNotice] = useState<string | null>(null);
  const [productName, setProductName] = useState("PlayStation 5 Slim");
  const [priceInput, setPriceInput] = useState("500");

  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evaluationResult, setEvaluationResult] = useState<EvaluateResponse | null>(null);

  useEffect(() => {
    fetchPresets()
      .then((res) => {
        if (res.presets && res.presets.length > 0) {
          setPresets(res.presets);
        }
      })
      .catch(() => {});
  }, []);

  const handleLoadDemo = async () => {
    setWalletLoading(true);
    setWalletError(null);
    setEvalError(null);
    try {
      const data = await fetchPortfolio({ demo: true });
      setPortfolio(data);
      setEvaluationResult(null);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : "Failed to load demo wallet.");
    } finally {
      setWalletLoading(false);
    }
  };

  const handleConnectAddress = async (address: string) => {
    setWalletLoading(true);
    setWalletError(null);
    setEvalError(null);
    try {
      const data = await fetchPortfolio({ walletAddress: address });
      setPortfolio(data);
      setEvaluationResult(null);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : "Failed to fetch Solana portfolio.");
    } finally {
      setWalletLoading(false);
    }
  };

  const handleDisconnect = () => {
    setPortfolio(null);
    setEvaluationResult(null);
    setWalletError(null);
    setEvalError(null);
  };

  const handleExtractUrl = async () => {
    const trimmed = productUrl.trim();
    if (!trimmed) return;
    setExtractingUrl(true);
    setUrlNotice(null);
    try {
      const res = await extractProductFromUrl(trimmed);
      if (res.name) setProductName(res.name);
      if (typeof res.priceUsd === "number" && res.priceUsd > 0) {
        setPriceInput(String(res.priceUsd));
      }
      if (res.fallbackRequired) {
        setUrlNotice(
          res.reason || "Could not auto-extract full pricing from this URL. Please confirm price manually."
        );
      } else {
        setUrlNotice("Product details extracted from link.");
      }
    } catch (err) {
      setUrlNotice(
        err instanceof Error ? err.message : "Link extraction unavailable. Enter item & price manually."
      );
    } finally {
      setExtractingUrl(false);
    }
  };
  const parsedPrice = Number.parseFloat(priceInput) || 0;

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    setEvalError(null);

    if (!portfolio) {
      setEvalError("Connect a Solana wallet or load the Demo Wallet first.");
      return;
    }
    if (portfolio.holdings.length === 0) {
      setEvalError("No liquid tokens >= $1.00 found in this wallet to evaluate.");
      return;
    }
    if (!productName.trim()) {
      setEvalError("Enter a product name.");
      return;
    }
    if (parsedPrice <= 0) {
      setEvalError("Enter a valid USD purchase price greater than $0.");
      return;
    }

    setEvaluating(true);
    try {
      const res = await runEvaluation({
        walletAddress: portfolio.walletAddress,
        productName: productName.trim(),
        productUrl: productUrl.trim() || null,
        priceUsd: parsedPrice,
        holdings: portfolio.holdings,
      });
      setEvaluationResult(res);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <WalletBar
        walletAddress={portfolio?.walletAddress ?? null}
        isDemo={portfolio?.isDemo ?? false}
        totalUsd={portfolio?.totalUsd ?? null}
        isLoading={walletLoading}
        onLoadDemo={handleLoadDemo}
        onConnectAddress={handleConnectAddress}
        onDisconnect={handleDisconnect}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {walletError && (
          <div className="mb-6 hw-panel border-signal bg-[#FDECE8] text-signal px-4 py-3 flex items-center gap-2.5 font-mono text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{walletError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-6">
            <section className="hw-panel">
              <div className="border-b-[1.5px] border-ink px-5 py-3 bg-recessed flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5" />
                  <span className="font-mono text-[11px] font-bold uppercase tracking-widest">
                    01 // PURCHASE TERMINAL
                  </span>
                </div>
                <span className="font-mono text-[10px] text-muted uppercase">INPUT DECK</span>
              </div>

              <div className="p-5 space-y-5">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-widest text-muted mb-2">
                    QUICK-SELECT PRESET
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                    {presets.map((preset) => {
                      const isSelected =
                        productName.toLowerCase() === preset.name.toLowerCase() &&
                        Number(priceInput) === preset.priceUsd;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setProductName(preset.name);
                            setPriceInput(String(preset.priceUsd));
                            setUrlNotice(null);
                          }}
                          className={`text-left p-2.5 border-[1.5px] border-ink transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-ink text-card"
                              : "bg-paper hover:bg-recessed text-ink"
                          }`}
                        >
                          <div className="text-xs font-semibold truncate">{preset.name}</div>
                          <div
                            className={`font-mono text-xs tabular-nums mt-0.5 ${
                              isSelected ? "text-card/80" : "text-muted"
                            }`}
                          >
                            ${preset.priceUsd.toLocaleString("en-US")}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="product-url-input"
                    className="block font-mono text-[10px] uppercase tracking-widest text-muted mb-1.5"
                  >
                    OPTIONAL PRODUCT LINK EXTRACTOR
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Link2 className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="product-url-input"
                        type="url"
                        value={productUrl}
                        onChange={(e) => setProductUrl(e.target.value)}
                        placeholder="https://store.com..."
                        className="w-full bg-paper border-[1.5px] border-ink pl-8 pr-3 py-2 font-mono text-xs focus:outline-none focus:bg-card"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleExtractUrl}
                      disabled={extractingUrl || !productUrl.trim()}
                      className="hw-btn bg-recessed px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      {extractingUrl ? "..." : "Extract"}
                    </button>
                  </div>
                  {urlNotice && (
                    <p className="mt-1.5 font-mono text-[11px] text-amber-ink">{urlNotice}</p>
                  )}
                </div>

                <form onSubmit={handleEvaluate} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="item-name-input"
                        className="block font-mono text-[10px] uppercase tracking-widest text-muted mb-1.5"
                      >
                        ITEM NAME
                      </label>
                      <input
                        id="item-name-input"
                        type="text"
                        value={productName}
                        onChange={(e) => setProductName(e.target.value)}
                        placeholder="e.g. PlayStation 5 Slim"
                        className="w-full bg-paper border-[1.5px] border-ink px-3 py-2 text-sm font-medium focus:outline-none focus:bg-card"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="item-price-input"
                        className="block font-mono text-[10px] uppercase tracking-widest text-muted mb-1.5"
                      >
                        PRICE (USD)
                      </label>
                      <div className="relative">
                        <span className="font-mono text-xs text-muted absolute left-3 top-1/2 -translate-y-1/2">
                          $
                        </span>
                        <input
                          id="item-price-input"
                          type="number"
                          min="1"
                          step="any"
                          value={priceInput}
                          onChange={(e) => setPriceInput(e.target.value)}
                          className="w-full bg-paper border-[1.5px] border-ink pl-6 pr-2.5 py-2 font-mono text-sm font-bold tabular-nums focus:outline-none focus:bg-card"
                        />
                      </div>
                    </div>
                  </div>
                  {evalError && (
                    <div className="border border-signal bg-[#FDECE8] text-signal px-3 py-2 font-mono text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{evalError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={evaluating}
                    className="hw-btn w-full bg-signal text-white py-3 px-4 font-mono text-xs sm:text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <span>
                      {evaluating ? "Computing Opportunity Cost..." : "Check Regret"}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </section>

            {portfolio && (
              <section className="hw-panel">
                <div className="border-b-[1.5px] border-ink px-5 py-3 bg-recessed flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Coins className="w-3.5 h-3.5" />
                    <span className="font-mono text-[11px] font-bold uppercase tracking-widest">
                      WALLET LIQUID HOLDINGS LEDGER
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-muted">
                    {portfolio.holdings.length} ASSETS
                  </span>
                </div>

                {portfolio.holdings.length === 0 ? (
                  <div className="p-5 font-mono text-xs text-muted">
                    No liquid tokens valued at $1.00 or more were detected in this wallet.
                  </div>
                ) : (
                  <div className="divide-y divide-ink/20">
                    {portfolio.holdings.map((token) => (
                      <div
                        key={`${token.symbol}-${token.address}`}
                        className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-paper/70 transition-colors"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold">{token.symbol}</span>
                            {token.conviction && (
                              <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 border border-ink/40 bg-recessed text-muted">
                                {token.conviction}
                              </span>
                            )}
                            {token.isStablecoin && (
                              <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 border border-emerald-ink bg-[#E6F2EE] text-emerald-ink">
                                STABLE
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[11px] text-muted tabular-nums mt-0.5">
                            {token.amount.toLocaleString("en-US", {
                              maximumFractionDigits: 4,
                            })}{" "}
                            @ $
                            {token.currentPrice.toLocaleString("en-US", {
                              maximumFractionDigits: 4,
                            })}
                          </div>
                        </div>

                        <div className="text-right font-mono tabular-nums">
                          <div className="text-xs font-bold">
                            $
                            {token.balanceUsd.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </div>
                          <div
                            className={`text-[11px] ${
                              token.change7dPct >= 0 ? "text-emerald-ink" : "text-signal"
                            }`}
                          >
                            {token.change7dPct >= 0 ? "+" : ""}
                            {token.change7dPct.toFixed(1)}% (7D)
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>

          <div className="lg:col-span-7 space-y-6">
            {evaluationResult ? (
              <VerdictDashboard result={evaluationResult} />
            ) : (
              <div className="hw-panel p-6 sm:p-8 bg-card">
                <div className="border-[1.5px] border-dashed border-ink/40 p-6 text-center space-y-3">
                  <div className="w-10 h-10 mx-auto border border-ink bg-recessed flex items-center justify-center">
                    <Receipt className="w-5 h-5 text-ink" />
                  </div>
                  <div className="font-mono text-xs font-bold uppercase tracking-wider">
                    02 // AWAITING WALLET & TARGET EVALUATION
                  </div>
                  <p className="text-xs sm:text-sm text-muted max-w-md mx-auto leading-relaxed">
                    Load the <strong className="text-ink">Demo Wallet</strong> or connect a
                    Solana address in the top bar, choose a purchase item on the left, and run{" "}
                    <strong className="text-ink">Check Regret</strong> to print your
                    opportunity-cost audit slip.
                  </p>
                  {!portfolio && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleLoadDemo}
                        disabled={walletLoading}
                        className="hw-btn bg-ink text-card px-4 py-2 font-mono text-xs uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {walletLoading ? "Loading Demo..." : "Quick-Start with Demo Wallet"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <HindsightCard productName={productName} priceUsd={parsedPrice} />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
