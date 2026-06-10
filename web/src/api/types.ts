// PJQ backend API contracts. Имена полей — snake_case как приходит из FastAPI
// (storage.py отдаёт sqlite Row → dict как есть). Маппинг в UI-типы делается
// в mappers.ts, чтобы остальная часть фронта осталась camelCase'ной.

// Mirror schema/verdicts.sql CHECK: source_tier IN ('official','semi_official','independent','unassigned')
export type BackendSourceTier = "official" | "semi_official" | "independent" | "unassigned";

export interface BackendUser {
  user_id: number;
  handle: string;
  plan: string;
  credits: number;
  api_key_id: number;
  // Founding Backers (Фаза 2)
  is_backer: boolean;
  backer_since: string | null;
  early_access: boolean;
  backer_show: boolean;
  backer_display_name: string | null;
  backer_link: string | null;
}

export interface BackendBackerEntry {
  name: string;
  link: string | null;
  since: string;
}

export interface BackendBackers {
  count: number;
  shown: BackendBackerEntry[];
}

export interface BackerOptInBody {
  show: boolean;
  display_name: string | null;
  link: string | null;
}

export interface BackendPlan {
  code: string;
  display_name: string;
  price_usd: number;
  credits_monthly: number;
  description: string;
  display_order: number;
}

export interface BackendRail {
  code: string;          // e.g. "USDT_SOL"
  asset: string;         // "USDT"
  network: string;       // "SOL" | "ETH"
  wallet_address: string;
  enabled: boolean;
  [k: string]: unknown;
}

export interface BackendVideoListRow {
  video_id_internal: number;
  external_id: string;
  url: string;
  title: string;
  channel_name: string;
  domain: string;
  source_tier: BackendSourceTier;
  classified_at: string;
  verdict_id: number | null;
  snapshot_at: string | null;
  n_sampled: number | null;
  mood_net: number | null;
  support_pct: number | null;
  pct_sup: number | null;
  pct_aga: number | null;
  pct_neu: number | null;
  pct_thin: number | null;
  pct_off: number | null;
  pct_sus: number | null;
  pct_agn: number | null;
}

export interface BackendMatrixCell {
  domain: string;
  source_tier: BackendSourceTier;
  n_videos: number;
  avg_mood_net: number | null;
  avg_support_pct: number | null;
  avg_parasite_pct: number | null;
  latest_snapshot: string | null;
}

export interface BackendVerdictBlock {
  id: number;
  video_id: number;
  snapshot_at: string;
  n_sampled: number;
  pct_sup?: number | null;
  pct_aga?: number | null;
  pct_neu?: number | null;
  pct_off?: number | null;
  pct_thin?: number | null;
  pct_sus?: number | null;
  pct_agn?: number | null;
  mood_net?: number | null;
  support_pct?: number | null;
  controversy?: number | null;   // индекс поляризации 0..1 (2*min(sup,aga)/100)
  mode?: string | null;          // режим замера снимка (scout/standard/deep)
  [k: string]: unknown;
}

export interface BackendExemplar {
  stance: string;        // "SUP" | "AGA" | ...
  quote: string;
  [k: string]: unknown;
}

export interface BackendDashboard {
  video: {
    id: number;
    external_id: string;
    url: string;
    title: string;
    channel_name: string;
    domain: string;
    source_tier: BackendSourceTier;
    first_seen: string;
  };
  verdict: BackendVerdictBlock | null;
  exemplars: BackendExemplar[];
  history: {
    n_snapshots: number;
    first_at: string | null;
    latest_at: string | null;
  };
}

// /featured возвращает плоский ряд: meta видео + последний вердикт + mood +
// exemplars + featured_score (для отладки/документации, фронт может его
// игнорить). Контракт см. docs/FEATURED.md.
export interface BackendFeaturedItem {
  verdict_id: number;
  video_internal_id: number;
  snapshot_at: string;
  n_sampled: number | null;
  external_id: string;
  url: string;
  title: string;
  channel_name: string;
  domain: string;
  source_tier: BackendSourceTier;
  pct_sup: number | null;
  pct_aga: number | null;
  pct_neu: number | null;
  pct_thin: number | null;
  pct_off: number | null;
  pct_sus: number | null;
  pct_agn: number | null;
  mood_net: number | null;
  support_pct: number | null;
  featured_score: number;
  exemplars: BackendExemplar[];
}

// Ф8 — оригинальное описание автора, on-the-fly с YouTube API v3.
export interface BackendAuthorDescription {
  video_id: string;
  title: string;
  channel: string;
  description: string;     // raw author text, без обработки
  published_at: string;
  tags: string[];
}

// Ф8 — Brief Summary через ollama Qwen на VPS. Public endpoint, без auth.
export interface BackendVideoSummary {
  id: number;
  model: string;                                    // 'qwen2.5:1.5b-instruct-q4_K_M' / future
  source: "transcript" | "metadata" | "metadata_comments";
  content: string;                                  // markdown bullets (empty при pending)
  lang: string | null;                              // BCP-47 (ru/en/...)
  status: "ok" | "pending" | "error";
  error_note: string | null;                        // непустой при status='error'
  generated_at: string;                             // ISO-8601
  tokens_in: number | null;
  tokens_out: number | null;
  generation_s: number | null;
}

export interface BackendGlobalStats {
  total_verdicts: number;
  total_videos: number;
  total_domains: number;
  avg_n_sampled: number | null;
  latest_at: string | null;
}

export interface BackendUsage {
  ok: number;
  rejected: number;
  error: number;
  total_charged: number;
  // Ф-cabinet: метрики подписки/использования
  used_24h?: number;
  used_30d?: number;
  daily_quota?: number | null;     // null = у плана нет дневного кэпа
  monthly_quota?: number | null;   // 0/null = custom (без месячного лимита)
  plan_price_usd?: number | null;
  distinct_videos?: number;
  // API-как-продукт (10.06): дневная read-квота на ключ (rolling 24h).
  reads_used_24h?: number;
  reads_per_day?: number;
  [k: string]: unknown;
}

// /me/classifies/active — in-flight classify (charge прошёл, save_verdict ещё не).
// Cut-off 30 минут на бэке; если pipeline crash'нулся, запись отвалится сама.
export interface BackendActiveClassify {
  usage_log_id: number;
  called_at: string;
  notes: string | null;
}

export interface SignupResponse {
  user_id: number;
  handle: string;
  plan: string;
  credits: number;
  api_key: string;
  key_prefix: string;
  note: string;
}

// POST /classify/sync (legacy, CLI/MCP) — синхронный ответ с готовым вердиктом.
export interface BackendClassifyResponse {
  verdict_id: number;
  video: {
    external_id: string;
    url?: string;
    title?: string;
    [k: string]: unknown;
  };
  stats: Record<string, unknown>;
  hard_counts: Record<string, unknown>;
  mood_percent: Record<string, unknown>;
  flags: Record<string, unknown>;
  timings: Record<string, unknown>;
  qa?: Record<string, unknown>;
}

// Ф9 (28.05) — async classify. POST /classify и GET /classify/status/{id}
// возвращают этот shape (_shape_job_response в api.py). UI опрашивает статус
// каждые 2-3s пока не terminal (done/failed/cancelled).
export type ClassifyJobStatus = "queued" | "running" | "done" | "failed" | "cancelled";

// Режим замера (см. backend src/pjq/modes.py): размер выборки + QA + стоимость.
export type ClassifyMode = "scout" | "standard" | "deep";

export interface BackendClassifyJob {
  job_id: number | null;            // null = отдан сохранённый снимок (cached), без job
  status: ClassifyJobStatus;
  cached?: boolean;                 // true = сохранённый вердикт (не прогоняли заново)
  mode?: ClassifyMode | null;       // режим замера, echo бэка
  position: number;                 // 1-based позиция в очереди (0 если не queued)
  progress_stage: string | null;    // extract | classify | parasite | save
  progress_pct: number;             // 0..100
  verdict_id: number | null;        // непустой при status='done'
  url: string;
  video_external_id: string | null;
  snapshot_at?: string | null;      // время сохранённого снимка (только cached)
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  error_note: string | null;        // непустой при status='failed'
  eta_seconds: number | null;       // оценка ожидания для queued
  existing: boolean;                // true = дедуп, этот job уже был в очереди
}

// create_intent отдаёт `intent_id`, list/get отдают `id` (row.*). Принимаем оба,
// нормализация в UI: `intent.intent_id ?? intent.id`.
export interface BackendIntent {
  id?: number;
  intent_id?: number;
  user_id?: number;
  rail_code: string;
  base_amount: string;
  unique_amount: string;
  credits_to_add: number;
  rate_usd_per_credit?: string;
  status: "pending" | "matched" | "expired";
  created_at?: string;
  expires_at: string;
  matched_at?: string | null;
  tx_hash?: string | null;
  wallet_address: string;
  asset: string;
  network: string;
}

// Ответ /intents/{id}/pay-solana (слой-2 wallet-connect).
export interface SolanaPayResult {
  intent_id: number;
  status: string;
  credits_granted?: number;
  already_processed?: boolean;
  tx_signature?: string;
}

export class ApiError extends Error {
  status: number;
  detail: unknown;
  constructor(message: string, status: number, detail: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}
