import type { EnrichedHolding, PortfolioEvaluation } from "../shared/types";

export interface PortfolioResponse {
  snapshotId: string | null;
  walletAddress: string;
  isDemo: boolean;
  totalUsd: number;
  holdings: EnrichedHolding[];
}

export interface ProductPreset {
  id: string;
  name: string;
  priceUsd: number;
  category: string;
}

export interface ProductExtractResponse {
  fallbackRequired: boolean;
  name?: string | null;
  priceUsd?: number;
  image?: string | null;
  reason?: string;
}

export interface EvaluateResponse {
  evaluationId: string | null;
  createdAt: string | null;
  productName: string;
  aiExplanation: string;
  evaluation: PortfolioEvaluation;
}

export interface HindsightResponse {
  symbol: string;
  productName: string;
  originalPriceUsd: number;
  currentPrice: number;
  price1yAgo: number;
  tokensWouldHaveSpent: number;
  effectiveCostToday: number;
  multiple: number;
  deltaUsd: number;
  verdict: string;
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const fetchPortfolio = (payload: { walletAddress?: string; demo?: boolean }) =>
  apiJson<PortfolioResponse>("/api/portfolio", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const fetchPresets = () =>
  apiJson<{ presets: ProductPreset[] }>("/api/product/presets");

export const extractProductFromUrl = (url: string) =>
  apiJson<ProductExtractResponse>("/api/product", {
    method: "POST",
    body: JSON.stringify({ url }),
  });

export const runEvaluation = (payload: {
  walletAddress: string;
  productName: string;
  productUrl?: string | null;
  priceUsd: number;
  holdings: EnrichedHolding[];
}) =>
  apiJson<EvaluateResponse>("/api/evaluate", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const runHindsight = (payload: {
  symbol: string;
  productName: string;
  priceUsd: number;
}) =>
  apiJson<HindsightResponse>("/api/hindsight", {
    method: "POST",
    body: JSON.stringify(payload),
  });
