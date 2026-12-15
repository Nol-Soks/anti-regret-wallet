import React, { useState } from "react";
import { Wallet, Play, KeyRound, Power, AlertCircle, Check } from "lucide-react";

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
  totalUsd: number | null;
  isLoading: boolean;
  onLoadDemo: () => Promise<void>;
  onConnectAddress: (address: string) => Promise<void>;
  onDisconnect: () => void;
}

export const WalletBar: React.FC<WalletBarProps> = ({
  walletAddress,
  isDemo,
  totalUsd,
  isLoading,
  onLoadDemo,
  onConnectAddress,
  onDisconnect,
}) => {
  const [showAddressInput, setShowAddressInput] = useState(false);
  const [manualAddress, setManualAddress] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const handlePhantomConnect = async () => {
    setLocalError(null);
    const provider = window.phantom?.solana ?? window.solana;
    if (!provider) {
      setLocalError("Phantom extension not detected. Paste a Solana address or load the Demo Wallet.");
      return;
    }
    try {
      const resp = await provider.connect();
      const pubkey = resp.publicKey.toString();
      await onConnectAddress(pubkey);
      setShowAddressInput(false);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Phantom connection cancelled.");
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const trimmed = manualAddress.trim();
    if (trimmed.length < 32) {
      setLocalError("Enter a valid Solana mainnet public address.");
      return;
    }
    await onConnectAddress(trimmed);
    setShowAddressInput(false);
  };

  const formatShortAddress = (addr: string) =>
    addr.length > 10 ? `${addr.slice(0, 4)}...${addr.slice(-4)}` : addr;
  return (
    <header className="border-b-[1.5px] border-ink bg-card sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 border-[1.5px] border-ink bg-ink text-card flex items-center justify-center font-mono font-bold text-sm tracking-tighter select-none">
            WT
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-base sm:text-lg tracking-tight uppercase leading-none">
                Wealth Translator
              </h1>
              <span className="hidden sm:inline-block font-mono text-[10px] uppercase tracking-widest px-1.5 py-0.5 border border-ink bg-recessed">
                REV 2.4
              </span>
            </div>
            <p className="font-mono text-[11px] text-muted uppercase tracking-wider mt-1">
              Spend-Asset Optimizer // Opportunity-Cost Engine
            </p>
          </div>
        </div>

        {!walletAddress ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                onLoadDemo();
              }}
              disabled={isLoading}
              className="hw-btn bg-ink text-card px-3.5 py-2 font-mono text-xs uppercase tracking-wider font-medium flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {isLoading ? "Loading..." : "Try Demo Wallet"}
            </button>

            <button
              type="button"
              onClick={handlePhantomConnect}
              disabled={isLoading}
              className="hw-btn bg-card text-ink px-3.5 py-2 font-mono text-xs uppercase tracking-wider font-medium flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Wallet className="w-3.5 h-3.5" />
              Connect Phantom
            </button>

            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                setShowAddressInput((v) => !v);
              }}
              disabled={isLoading}
              className={`hw-btn px-3 py-2 font-mono text-xs uppercase tracking-wider font-medium flex items-center gap-1.5 cursor-pointer ${
                showAddressInput ? "bg-recessed" : "bg-card"
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              Paste Address
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 bg-recessed border-[1.5px] border-ink px-3.5 py-1.5">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-ink animate-pulse" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                {isDemo ? "DEMO WALLET" : formatShortAddress(walletAddress)}
              </span>
            </div>

            {totalUsd !== null && (
              <>
                <span className="text-muted font-mono text-xs">|</span>
                <span className="font-mono tabular-nums text-xs sm:text-sm font-bold">
                  $
                  {totalUsd.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  <span className="text-[10px] font-normal text-muted">USD</span>
                </span>
              </>
            )}

            <button
              type="button"
              onClick={onDisconnect}
              className="ml-1 border border-ink bg-card hover:bg-ink hover:text-card transition-colors px-2 py-1 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
              title="Switch or Disconnect Wallet"
            >
              <Power className="w-3 h-3" />
              Switch / Disconnect
            </button>
          </div>
        )}
      </div>
      {!walletAddress && showAddressInput && (
        <div className="border-t border-ink bg-recessed px-4 sm:px-6 py-3">
          <form
            onSubmit={handleManualSubmit}
            className="max-w-7xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <label
              htmlFor="solana-addr-input"
              className="font-mono text-xs uppercase tracking-wider text-muted shrink-0"
            >
              Mainnet Address:
            </label>
            <input
              id="solana-addr-input"
              type="text"
              value={manualAddress}
              onChange={(e) => setManualAddress(e.target.value)}
              placeholder="Paste read-only Solana wallet address (e.g. 7xKX...)"
              className="flex-1 bg-card border border-ink px-3 py-1.5 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-ink"
            />
            <button
              type="submit"
              disabled={isLoading || !manualAddress.trim()}
              className="hw-btn bg-ink text-card px-4 py-1.5 font-mono text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              Load Wallet
            </button>
          </form>
        </div>
      )}

      {localError && (
        <div className="border-t border-ink bg-[#FDECE8] text-signal px-4 sm:px-6 py-2">
          <div className="max-w-7xl mx-auto flex items-center gap-2 font-mono text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{localError}</span>
          </div>
        </div>
      )}
    </header>
  );
};
