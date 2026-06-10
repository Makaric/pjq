// Тонкий fetch-wrapper над PJQ FastAPI. Base URL берётся из VITE_API_BASE
// (для прод-сборки на другом хосте) или пуст = same-origin (dev-proxy
// в vite.config.ts проксирует /api на http://127.0.0.1:8765).
//
// API-key передаётся опционально: публичные endpoints (/plans, /signup,
// /health) работают и без него. Остальное — Bearer.

import {
  ApiError,
  BackendActiveClassify,
  BackendClassifyJob,
  ClassifyMode,
  BackendClassifyResponse,
  BackendDashboard,
  BackendFeaturedItem,
  BackendGlobalStats,
  BackendIntent,
  BackendMatrixCell,
  BackendPlan,
  BackendRail,
  BackendUsage,
  BackendUser,
  BackendBackers,
  BackerOptInBody,
  BackendAuthorDescription,
  BackendVideoListRow,
  BackendVideoSummary,
  SignupResponse,
  SolanaPayResult,
} from "./types";

const RAW_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/+$/, "");
const API_BASE = `${RAW_BASE}/api/v1`;

interface FetchOptions {
  apiKey?: string | null;
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | undefined | null>;
}

async function call<T>(path: string, opts: FetchOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.apiKey) headers["Authorization"] = `Bearer ${opts.apiKey}`;
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";

  const qs = opts.query
    ? "?" +
      Object.entries(opts.query)
        .filter(([, v]) => v !== undefined && v !== null && v !== "")
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join("&")
    : "";

  const res = await fetch(`${API_BASE}${path}${qs}`, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  if (!res.ok) {
    let detail: unknown = null;
    try {
      detail = await res.json();
    } catch {
      detail = await res.text().catch(() => null);
    }
    throw new ApiError(
      `PJQ API ${res.status} ${res.statusText} (${path})`,
      res.status,
      detail,
    );
  }
  return (await res.json()) as T;
}

// ---------- Public (no auth) ----------

export const getPlans = () => call<BackendPlan[]>("/plans");
export const signup = (handle: string) =>
  call<SignupResponse>("/signup", { method: "POST", body: { handle } });
export const getFeatured = (limit = 3, maxAgeDays = 30) =>
  call<BackendFeaturedItem[]>("/featured", { query: { limit, max_age_days: maxAgeDays } });
export const getGlobalStats = () => call<BackendGlobalStats>("/stats");
// Founding Backers (Фаза 2) — публичная стена: счётчик + opt-in список.
export const getBackers = () => call<BackendBackers>("/backers");

// Дашборд «Тренды Аудитории» — наши данные по категориям YouTube во времени.
// Форма идентична фронтовому generateTrendData (TrendSeries) + stacked/videos_counted.
export interface BackendTrendTopVideo {
  title: string;
  channel: string;
  views: number;
  thumbnail: string;
  id?: string;
  deltaPerHour?: number;   // Δviews/час — присылается только в risingVideos
}
export interface BackendTrendPoint {
  bucket: string;
  bucket_ts?: string;   // ISO начала бакета (UTC) — фронт форматит подпись по локали
  values: Record<string, number>;
  topVideos: BackendTrendTopVideo[];
  risingVideos?: BackendTrendTopVideo[];   // «на подъёме» по Δviews/час
}
export interface BackendTrendSeries {
  period: string;
  metric: string;       // analyses | mood | controversy
  stacked: boolean;     // true = stacked area (счётчик), false = наложенные линии (среднее)
  categories: string[];
  points: BackendTrendPoint[];
  videos_counted: number;
}
export const getDashboardCategories = (period: string, metric: string, hours = 0, apiKey?: string) =>
  call<BackendTrendSeries>("/dashboard/categories", { apiKey, query: { period, metric, hours: hours || undefined } });

// Витрина — реальные тренды YouTube из накопленных снапшотов mostPopular.
// Та же TrendSeries-форма + snapshots (0 = холодный старт, фронт падает на синтетику).
export interface BackendYoutubeTrends {
  period: string;
  metric: string;     // views | likes | comments
  stacked: boolean;
  categories: string[];
  points: BackendTrendPoint[];
  snapshots: number;
}
export const getYoutubeTrends = (period: string, metric: string, hours = 0) =>
  call<BackendYoutubeTrends>("/dashboard/youtube-trends", { query: { period, metric, hours: hours || undefined } });

// Региональная Витрина (выбор корзины стран). Требует apiKey (гейт: баланс токенов).
export interface BackendRegionTrends extends BackendYoutubeTrends {
  regions: string[];
}
// Список доступных регионов (ISO-коды) для пикера. Имена — Intl.DisplayNames на фронте.
export const getAvailableRegions = () =>
  call<{ regions: string[] }>("/dashboard/regions");
export const getRegionTrends = (
  period: string, metric: string, regions: string[], apiKey: string, hours = 0,
) =>
  call<BackendRegionTrends>("/dashboard/region-trends", {
    apiKey, query: { period, metric, regions: regions.join(","), hours: hours || undefined },
  });
export const getVideoSummary = (externalId: string) =>
  call<BackendVideoSummary>(`/videos/${externalId}/summary`);
// Шар-ссылка /v/<id>: публичный бандл вердикта (форма = /dashboard, но без auth).
export const getSharedDashboard = (externalId: string, mode?: ClassifyMode) =>
  call<BackendDashboard>(`/videos/${externalId}/share`, { query: { mode } });
export const getVideoAuthorDescription = (externalId: string) =>
  call<BackendAuthorDescription>(`/videos/${externalId}/author-description`);

// ---------- Authed ----------

export const getMe = (apiKey: string) => call<BackendUser>("/me", { apiKey });
// Founding Backer opt-in: настройка показа на публичной стене (только бэкерам).
export const optInBacker = (apiKey: string, body: BackerOptInBody) =>
  call<BackerOptInBody & { backer_show: boolean; backer_display_name: string | null }>(
    "/backers/optin",
    { apiKey, method: "POST", body },
  );
export const getMyVideos = (apiKey: string, limit = 100) =>
  call<BackendVideoListRow[]>("/me/videos", { apiKey, query: { limit } });
export const getMyActiveClassifies = (apiKey: string) =>
  call<BackendActiveClassify[]>("/me/classifies/active", { apiKey });
export const getRails = (apiKey: string) =>
  call<BackendRail[]>("/rails", { apiKey });
export const getMoodMatrix = (apiKey: string) =>
  call<BackendMatrixCell[]>("/mood/matrix", { apiKey });
export const getVideoDashboard = (apiKey: string, externalId: string, mode?: ClassifyMode) =>
  call<BackendDashboard>(`/videos/${externalId}/dashboard`, { apiKey, query: { mode } });
export const getUsage = (apiKey: string, since?: string) =>
  call<BackendUsage>("/usage", { apiKey, query: { since } });

// Ф9 — async: POST /classify ставит job в очередь и сразу возвращает {job_id,
// status, position, ...}. UI дальше polls /classify/status/{id}. Если по видео уже
// есть снимок того же режима — бэк отдаёт его сразу (cached=true, status=done),
// без job/charge. refresh=true форсит новый платный замер.
export const classifyVideo = (
  apiKey: string,
  url: string,
  mode: ClassifyMode = "standard",
  refresh = false,
) =>
  call<BackendClassifyJob>("/classify", { apiKey, method: "POST", body: { url, mode, refresh } });

export const getClassifyStatus = (apiKey: string, jobId: number) =>
  call<BackendClassifyJob>(`/classify/status/${jobId}`, { apiKey });

// Peek: есть ли сохранённый снимок видео в этом режиме (0 кредитов, без прогона).
// cached=true → BackendClassifyJob-подобный объект; иначе {cached:false}.
export const getCachedVerdict = (apiKey: string, url: string, mode: ClassifyMode) =>
  call<BackendClassifyJob>(
    `/classify/cached?url=${encodeURIComponent(url)}&mode=${mode}`,
    { apiKey },
  );

export const cancelClassifyJob = (apiKey: string, jobId: number) =>
  call<{ job_id: number; status: string }>(`/classify/${jobId}/cancel`, {
    apiKey,
    method: "POST",
  });

// Синхронный classify (CLI/MCP/dev). Долгая операция — большой timeout.
export const classifyVideoSync = (apiKey: string, url: string, qa = true) =>
  call<BackendClassifyResponse>("/classify/sync", { apiKey, method: "POST", body: { url, qa } });

// ---------- Payment intents ----------

// Клиент задаёт ТОЛЬКО число токенов — сумму (base_amount) считает сервер по
// своей ставке. Это server-authoritative: клиент не может выставить дешёвую
// сумму на много кредитов.
export const createIntent = (
  apiKey: string,
  rail_code: string,
  credits: number,
) =>
  call<BackendIntent>("/intents", {
    apiKey,
    method: "POST",
    body: { rail_code, credits },
  });

// Слой-2: мгновенная проверка Solana-платежа по хэшу + подпись владения кошельком.
export const payIntentSolana = (
  apiKey: string,
  intentId: number,
  tx_signature: string,
  from_address: string,
  signature: string,
) =>
  call<SolanaPayResult>(`/intents/${intentId}/pay-solana`, {
    apiKey,
    method: "POST",
    body: { tx_signature, from_address, signature },
  });

// EVM (ETH) wallet-connect: проверка tx по хэшу + EIP-191 подпись владения.
export const payIntentEvm = (
  apiKey: string,
  intentId: number,
  tx_hash: string,
  from_address: string,
  signature: string,
) =>
  call<SolanaPayResult>(`/intents/${intentId}/pay-evm`, {
    apiKey,
    method: "POST",
    body: { tx_hash, from_address, signature },
  });

export const listIntents = (
  apiKey: string,
  status?: "pending" | "matched" | "expired",
  limit = 50,
) =>
  call<BackendIntent[]>("/intents", { apiKey, query: { status, limit } });

export const getIntent = (apiKey: string, intent_id: number) =>
  call<BackendIntent>(`/intents/${intent_id}`, { apiKey });

export const cancelIntent = (apiKey: string, intent_id: number) =>
  call<{ intent_id: number; status: string }>(`/intents/${intent_id}/cancel`, {
    apiKey,
    method: "POST",
  });
