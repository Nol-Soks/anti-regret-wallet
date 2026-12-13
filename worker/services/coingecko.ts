import { inArray } from "drizzle-orm";
import type { Database } from "../db";
import { tokenMarketCache } from "../db/schema";
import type { EnrichedHolding } from "../../src/shared/types";

const CG_BASE = "https://pro-api.coingecko.com/api/v3";
const CACHE_TTL_MS = 5 * 60 * 1000;

const STABLECOIN_SYMBOLS = new Set([
  "USDC",
  "USDT",
  "PYUSD",
  "USDS",
  "DAI",
  "FDUSD",
  "USDG",
]);

const KNOWN_SOLANA_COINGECKO_IDS: Record<string, string> = {
  SOL: "solana",
  WSOL: "solana",
  USDC: "usd-coin",
  USDT: "tether",
  BONK: "bonk",
  JUP: "jupiter-exchange-solana",
  JTO: "jito-governance-token",
  PYTH: "pyth-network",
  WIF: "dogwifcoin",
  RAY: "raydium",
  MSOL: "msol",
  JITOSOL: "jito-staked-sol",
};

interface RawWalletHolding {
  symbol: string;
  name: string;
  address: string;
  coingeckoId: string | null;
  amount: number;
  priceUsd: number;
  balanceUsd: number;
  logoUrl: string | null;
}

async function cgFetch<T>(path: string, apiKey: string): Promise<T> {
  const res = await fetch(`${CG_BASE}${path}`, {
    headers: {
      "x-cg-pro-api-key": apiKey,
      Accept: "application/json",
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`CoinGecko ${res.status} on ${path}: ${body.slice(0, 180)}`);
  }

  return res.json() as Promise<T>;
}

function getDateOneYearAgo(): string {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - 1);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export async function fetchSolanaWalletBalances(
  walletAddress: string,
  apiKey: string
): Promise<RawWalletHolding[]> {
  const query = new URLSearchParams({
    networks: "solana",
    value_usd_min: "1",
    reserve_in_usd_min: "10000",
    sort: "value_usd_desc",
    per_page: "50",
  });

  const json = await cgFetch<{
    data?: {
      attributes?: {
        balances?: Array<Record<string, unknown>>;
      };
    };
  }>(`/onchain/wallets/${encodeURIComponent(walletAddress)}/balances?${query}`, apiKey);

  const items = json.data?.attributes?.balances ?? [];
  const parsed: RawWalletHolding[] = [];

  for (const item of items) {
    const symbol = String(item.symbol ?? item.token_symbol ?? "").toUpperCase();
    if (!symbol) continue;

    const decimals = Number(item.decimals ?? 9);
    const amount =
      item.balance !== null && item.balance !== undefined
        ? Number(item.balance)
        : Number(item.balance_raw ?? 0) / 10 ** decimals;

    const priceUsd = Number(item.price_usd ?? 0);
    const balanceUsd =
      item.value_usd !== null && item.value_usd !== undefined
        ? Number(item.value_usd)
        : amount * priceUsd;

    if (!Number.isFinite(balanceUsd) || balanceUsd < 1) continue;

    const coingeckoId =
      (typeof item.coingecko_coin_id === "string" && item.coingecko_coin_id) ||
      KNOWN_SOLANA_COINGECKO_IDS[symbol] ||
      null;

    parsed.push({
      symbol,
      name: String(item.name ?? item.token_name ?? symbol),
      address: String(item.token_address ?? item.address ?? "native"),
      coingeckoId,
      amount,
      priceUsd,
      balanceUsd,
      logoUrl:
        typeof item.image_url === "string"
          ? item.image_url
          : typeof item.logo_url === "string"
            ? item.logo_url
            : null,
    });
  }

  return parsed;
}

export function getDemoRawHoldings(): RawWalletHolding[] {
  return [
    {
      symbol: "SOL",
      name: "Solana",
      address: "native",
      coingeckoId: "solana",
      amount: 14.5,
      priceUsd: 0,
      balanceUsd: 0,
      logoUrl: null,
    },
    {
      symbol: "USDC",
      name: "USD Coin",
      address: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
      coingeckoId: "usd-coin",
      amount: 650,
      priceUsd: 1,
      balanceUsd: 650,
      logoUrl: null,
    },
    {
      symbol: "BONK",
      name: "Bonk",
      address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
      coingeckoId: "bonk",
      amount: 18_000_000,
      priceUsd: 0,
      balanceUsd: 0,
      logoUrl: null,
    },
    {
      symbol: "JUP",
      name: "Jupiter",
      address: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
      coingeckoId: "jupiter-exchange-solana",
      amount: 420,
      priceUsd: 0,
      balanceUsd: 0,
      logoUrl: null,
    },
  ];
}

export async function enrichHoldingsWithMarketData(
  db: Database,
  rawHoldings: RawWalletHolding[],
  apiKey: string
): Promise<EnrichedHolding[]> {
  if (rawHoldings.length === 0) return [];

  const symbols = [...new Set(rawHoldings.map((h) => h.symbol))];
  const cachedRows = await db
    .select()
    .from(tokenMarketCache)
    .where(inArray(tokenMarketCache.symbol, symbols));

  const cacheMap = new Map(cachedRows.map((row) => [row.symbol, row]));
  const now = Date.now();

  const staleOrMissing = rawHoldings.filter((h) => {
    if (!h.coingeckoId) return false;
    const cached = cacheMap.get(h.symbol);
    return !cached || now - cached.updatedAt.getTime() > CACHE_TTL_MS;
  });

  if (staleOrMissing.length > 0) {
    const cgIds = [
      ...new Set(staleOrMissing.map((h) => h.coingeckoId!).filter(Boolean)),
    ];

    const markets = await cgFetch<
      Array<{
        id: string;
        symbol: string;
        image?: string;
        current_price: number;
        ath: number;
        price_change_percentage_7d_in_currency?: number | null;
      }>
    >(
      `/coins/markets?vs_currency=usd&ids=${encodeURIComponent(cgIds.join(","))}&price_change_percentage=7d`,
      apiKey
    );

    const marketById = new Map(markets.map((m) => [m.id, m]));
    const date1yAgo = getDateOneYearAgo();

    // Only fetch 1-year history if we don't already have it cached in Neon
    const historyFetches = staleOrMissing.map(async (h) => {
      const existing = cacheMap.get(h.symbol);
      const isStable = STABLECOIN_SYMBOLS.has(h.symbol);
      if (isStable) return { symbol: h.symbol, price1yAgo: 1 };
      if (existing && existing.price1yAgo > 0) {
        return { symbol: h.symbol, price1yAgo: existing.price1yAgo };
      }

      try {
        const hist = await cgFetch<{
          market_data?: { current_price?: { usd?: number } };
        }>(
          `/coins/${encodeURIComponent(h.coingeckoId!)}/history?date=${date1yAgo}&localization=false`,
          apiKey
        );
        return {
          symbol: h.symbol,
          price1yAgo: hist.market_data?.current_price?.usd ?? 0,
        };
      } catch {
        return { symbol: h.symbol, price1yAgo: 0 };
      }
    });

    const historyResults = await Promise.all(historyFetches);
    const historyBySymbol = new Map(
      historyResults.map((r) => [r.symbol, r.price1yAgo])
    );

    for (const h of staleOrMissing) {
      const m = marketById.get(h.coingeckoId!);
      if (!m) continue;

      const isStablecoin = STABLECOIN_SYMBOLS.has(h.symbol);
      const currentPrice = m.current_price || h.priceUsd;
      const athPrice = isStablecoin ? 1 : Math.max(m.ath || currentPrice, currentPrice);
      const change7dPct = isStablecoin
        ? 0
        : (m.price_change_percentage_7d_in_currency ?? 0);
      const price1yAgo = historyBySymbol.get(h.symbol) ?? 0;

      const record = {
        symbol: h.symbol,
        coingeckoId: h.coingeckoId!,
        currentPrice,
        athPrice,
        change7dPct,
        price1yAgo,
        isStablecoin,
        updatedAt: new Date(),
      };

      await db
        .insert(tokenMarketCache)
        .values(record)
        .onConflictDoUpdate({
          target: tokenMarketCache.symbol,
          set: {
            currentPrice: record.currentPrice,
            athPrice: record.athPrice,
            change7dPct: record.change7dPct,
            price1yAgo: record.price1yAgo,
            isStablecoin: record.isStablecoin,
            updatedAt: record.updatedAt,
          },
        });

      cacheMap.set(h.symbol, record);
    }
  }

  return rawHoldings
    .map((h): EnrichedHolding => {
      const cached = cacheMap.get(h.symbol);
      const isStablecoin = cached?.isStablecoin ?? STABLECOIN_SYMBOLS.has(h.symbol);
      const currentPrice = cached?.currentPrice || h.priceUsd;
      const balanceUsd = h.amount * currentPrice;

      return {
        symbol: h.symbol,
        name: h.name,
        address: h.address,
        coingeckoId: h.coingeckoId,
        amount: h.amount,
        currentPrice,
        balanceUsd,
        athPrice: cached?.athPrice ?? (isStablecoin ? 1 : currentPrice * 1.5),
        change7dPct: cached?.change7dPct ?? 0,
        price1yAgo: cached && cached.price1yAgo > 0 ? cached.price1yAgo : null,
        isStablecoin,
        logoUrl: h.logoUrl,
        conviction: h.symbol === "SOL" ? "high" : h.symbol === "BONK" ? "low" : "medium",
      };
    })
    .filter((h) => h.balanceUsd >= 1)
    .sort((a, b) => b.balanceUsd - a.balanceUsd);
}
