import { useState } from "react";
import { Wallet, Sparkles, Search, LogOut, Loader2 } from "lucide-react";

interface PhantomProvider {
  isPhantom?: boolean;
  connect: () => Promise<{ publicKey: { toString: () => string } }>;
  disconnect?: () => Promise<void>;
}

declare global {
  interface Window {
    phantom?: { solana?: PhantomProvider };
    solana?: PhantomProvider;
  }
}

interface WalletBarProps {
  walletAddress: string | null;
  isDemo: boolean;
  totalUsd: number;
  loading: boolean;
  onLoadWallet: (opts: { walletAddress?: string; demo?: boolean }) => void;
  onDisconnect: () => void;
}

function shortAddr(addr: string) {
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

export function WalletBar({
  walletAddress,
  isDemo,
  totalUsd,
  loading,
  onLoadWallet,
  onDisconnect,
}: WalletBarProps) {
  const [manualAddr, setManualAddr] = useState("");
  const [showAddressInput, setShowAddressInput] = useState(false);
  const [phantomError, setPhantomError] = useState<string | null>(null);

  async function handleConnectPhantom() {
    setPhantomError(null);
    const provider = window.phantom?.solana ?? window.solana;
    if (!provider?.isPhantom) {
      setPhantomError("Phantom extension not detected. Paste an address or try Demo Wallet.");
      setShowAddressInput(true);
      return;
    }

    try {
      const resp = await provider.connect();
      onLoadWallet({ walletAddress: resp.publicKey.toString() });
    } catch {
      setPhantomError("Wallet connection cancelled.");
    }
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = manualAddr.trim();
    if (trimmed.length < 32) {
      setPhantomError("Enter a valid Solana mainnet address.");
      return;
    }
    setPhantomError(null);
    setShowAddressInput(false);
    onLoadWallet({ walletAddress: trimmed });
  }

  return (
    <header className="border-b border-white/10 bg-[#0d0d0d]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#d4a373]/40 bg-[#d4a373]/10 text-sm font-semibold tracking-tight text-[#d4a373]">
            WT
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-[#f3f2ee]">
              Wealth Translator
            </h1>
            <p className="text-xs text-[#9a9891]">
              Spend-asset optimizer &amp; regret simulator
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {walletAddress ? (
            <>
              <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-[#141414] px-3 py-2 text-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span className="font-mono text-[#f3f2ee]">
                  {isDemo ? "DEMO WALLET" : shortAddr(walletAddress)}
                </span>
                <span className="border-l border-white/10 pl-3 font-medium text-[#d4a373]">
                  ${totalUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </span>
              </div>
              <button
                type="button"
                onClick={onDisconnect}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-[#9a9891] transition hover:border-white/25 hover:text-[#f3f2ee]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Switch
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={() => onLoadWallet({ demo: true })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4a373]/40 bg-[#d4a373]/15 px-3.5 py-2 text-xs font-medium text-[#d4a373] transition hover:bg-[#d4a373]/25 disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Try Demo Wallet
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={handleConnectPhantom}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#f3f2ee] px-3.5 py-2 text-xs font-semibold text-[#0a0a0a] transition hover:bg-white disabled:opacity-50"
              >
                <Wallet className="h-3.5 w-3.5" />
                Connect Phantom
              </button>

              <button
                type="button"
                onClick={() => setShowAddressInput((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-[#9a9891] transition hover:border-white/25 hover:text-[#f3f2ee]"
              >
                <Search className="h-3.5 w-3.5" />
                Address
              </button>
            </>
          )}
        </div>
      </div>

      {(showAddressInput || phantomError) && !walletAddress && (
        <div className="mx-auto max-w-6xl border-t border-white/5 px-4 py-3">
          {showAddressInput && (
            <form onSubmit={handleManualSubmit} className="flex gap-2">
              <input
                type="text"
                value={manualAddr}
                onChange={(e) => setManualAddr(e.target.value)}
                placeholder="Paste any Solana mainnet wallet address..."
                className="flex-1 rounded-lg border border-white/10 bg-[#141414] px-3 py-2 font-mono text-xs text-[#f3f2ee] placeholder:text-[#6f6d66] focus:border-[#d4a373] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-[#d4a373] px-4 py-2 text-xs font-semibold text-[#0a0a0a] transition hover:brightness-110 disabled:opacity-50"
              >
                Load Wallet
              </button>
            </form>
          )}
          {phantomError && (
            <p className="mt-2 text-xs text-amber-400">{phantomError}</p>
          )}
        </div>
      )}
    </header>
  );
}
