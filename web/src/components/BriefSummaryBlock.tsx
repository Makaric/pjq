import { useCallback, useEffect, useRef, useState } from "react";
import { Clock, Eye, FileText, Loader2, Tag, Users, X } from "lucide-react";
import { getVideoAuthorDescription, getVideoSummary } from "../api/client";
import { ApiError, BackendAuthorDescription, BackendVideoSummary } from "../api/types";
import { useI18n } from "../i18n";

interface Props {
  externalId: string;
  controversy?: number | null;   // 0..1, для датчика поляризации (из вердикта)
}

type ViewStatus = "idle" | "loading" | "pending" | "ok" | "error" | "not_found";

const POLL_INTERVAL_MS = 5000;

// Структурная карточка (Ф-card) — JSON в video_summaries.content. Старые/ollama
// записи это markdown, тогда parseCard вернёт null и рисуем renderBullets.
interface VideoCard {
  brief: string;
  key_topics: string[];
  author_take: string;
  positions: { who: string; stance: string }[];
  tone: string;
  target_audience: string;
  why_controversial: string;
  _meta?: {
    duration?: string;
    view_count?: number;
    like_count?: number;
    category_id?: string;
    thumbnail?: string;
    published_at?: string;
  };
}

const YT_CATEGORIES: Record<string, string> = {
  "1": "Film & Animation", "2": "Autos", "10": "Music", "15": "Pets",
  "17": "Sports", "18": "Short Movies", "19": "Travel", "20": "Gaming",
  "21": "Videoblogging", "22": "People & Blogs", "23": "Comedy",
  "24": "Entertainment", "25": "News & Politics", "26": "How-to & Style",
  "27": "Education", "28": "Science & Tech", "29": "Nonprofits",
};

function parseCard(content: string): VideoCard | null {
  try {
    const o = JSON.parse(content);
    if (o && typeof o === "object" && typeof o.brief === "string" && Array.isArray(o.key_topics)) {
      return {
        brief: o.brief ?? "",
        key_topics: Array.isArray(o.key_topics) ? o.key_topics : [],
        author_take: o.author_take ?? "",
        positions: Array.isArray(o.positions) ? o.positions : [],
        tone: o.tone ?? "",
        target_audience: o.target_audience ?? "",
        why_controversial: o.why_controversial ?? "",
        _meta: o._meta ?? undefined,
      };
    }
  } catch {
    /* not JSON → legacy markdown */
  }
  return null;
}

function fmtDuration(iso?: string): string | null {
  if (!iso) return null;
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return null;
  const h = Number(m[1] || 0), mn = Number(m[2] || 0), s = Number(m[3] || 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(mn)}:${pad(s)}` : `${mn}:${pad(s)}`;
}

function fmtViews(n?: number): string | null {
  if (!n || n <= 0) return null;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}

export default function BriefSummaryBlock({ externalId, controversy }: Props) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [summary, setSummary] = useState<BackendVideoSummary | null>(null);
  const [author, setAuthor] = useState<BackendAuthorDescription | null>(null);
  const [authorError, setAuthorError] = useState<boolean>(false);
  const [status, setStatus] = useState<ViewStatus>("idle");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current !== null) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const fetchSummary = useCallback(async () => {
    try {
      const data = await getVideoSummary(externalId);
      setSummary(data);
      if (data.status === "pending") setStatus("pending");
      else if (data.status === "ok") setStatus("ok");
      else setStatus("error");
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setStatus("not_found");
      else setStatus("error");
    }
  }, [externalId]);

  const fetchAuthor = useCallback(async () => {
    try {
      const data = await getVideoAuthorDescription(externalId);
      setAuthor(data);
      setAuthorError(false);
    } catch {
      setAuthor(null);
      setAuthorError(true);
    }
  }, [externalId]);

  const handleOpen = useCallback(async () => {
    setIsOpen(true);
    setStatus("loading");
    setSummary(null);
    setAuthor(null);
    setAuthorError(false);
    await Promise.all([fetchAuthor(), fetchSummary()]);
  }, [fetchAuthor, fetchSummary]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    stopPolling();
  }, [stopPolling]);

  useEffect(() => {
    if (status === "pending" && isOpen) {
      stopPolling();
      pollRef.current = setInterval(fetchSummary, POLL_INTERVAL_MS);
    } else {
      stopPolling();
    }
    return stopPolling;
  }, [status, isOpen, fetchSummary, stopPolling]);

  useEffect(() => {
    setSummary(null);
    setAuthor(null);
    setAuthorError(false);
    setStatus(isOpen ? "loading" : "idle");
    stopPolling();
    if (isOpen) void Promise.all([fetchAuthor(), fetchSummary()]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, handleClose]);

  const card = status === "ok" && summary ? parseCard(summary.content) : null;

  return (
    <>
      <button
        onClick={handleOpen}
        className="inline-flex items-center gap-1.5 text-[10px] font-mono text-zinc-300 border border-zinc-700 px-2 py-0.5 rounded bg-zinc-900/40 uppercase tracking-widest hover:border-emerald-500/50 hover:text-emerald-400 hover:bg-emerald-500/5 transition"
      >
        <FileText size={11} strokeWidth={2} />
        {t("analyzer.summary.button")}
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={handleClose}
        >
          <div
            className="bg-zinc-950 border border-zinc-800 rounded-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-5 gap-3">
              <h3 className="text-lg font-bold text-white tracking-tight">
                {t("analyzer.summary.title")}
              </h3>
              <button
                onClick={handleClose}
                aria-label="close"
                className="text-zinc-500 hover:text-white transition"
              >
                <X size={20} strokeWidth={1.5} />
              </button>
            </div>

            {/* SECTION 1 — оригинальное описание автора */}
            <div className="mb-6">
              <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2">
                {t("analyzer.summary.author.heading")}
              </div>
              {author ? (
                <div className="text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">
                  {author.description.trim() || (
                    <span className="text-zinc-600 italic">
                      {t("analyzer.summary.author.empty")}
                    </span>
                  )}
                </div>
              ) : authorError ? (
                <div className="text-zinc-600 text-sm italic">
                  {t("analyzer.summary.author.failed")}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-zinc-500 text-sm">
                  <Loader2 size={14} className="animate-spin" />
                  <span>{t("analyzer.summary.loading")}</span>
                </div>
              )}
            </div>

            <div className="border-t border-zinc-900 -mx-6 mb-5" />

            {/* SECTION 2 — PJQ карточка */}
            <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-3">
              {t("analyzer.summary.pjq.heading")}
            </div>

            {(status === "loading" || status === "pending") && (
              <div className="flex items-center gap-3 text-zinc-400 text-sm py-2">
                <Loader2 size={18} className="animate-spin" />
                <span>
                  {status === "pending"
                    ? t("analyzer.summary.pending")
                    : t("analyzer.summary.loading")}
                </span>
              </div>
            )}

            {status === "ok" && summary && card && (
              <CardView card={card} controversy={controversy} t={t} />
            )}

            {status === "ok" && summary && !card && (
              <div className="text-sm text-zinc-200 leading-relaxed">
                {renderBullets(summary.content)}
              </div>
            )}

            {status === "error" && (
              <div className="text-red-400 text-sm space-y-2">
                <div>{t("analyzer.summary.error")}</div>
                {summary?.error_note && (
                  <div className="text-xs text-zinc-500 font-mono">{summary.error_note}</div>
                )}
              </div>
            )}

            {status === "not_found" && (
              <div className="text-zinc-500 text-sm py-2">
                {t("analyzer.summary.not_found")}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function CardView({
  card,
  controversy,
  t,
}: {
  card: VideoCard;
  controversy?: number | null;
  t: (k: string) => string;
}) {
  const meta = card._meta;
  const dur = fmtDuration(meta?.duration);
  const views = fmtViews(meta?.view_count);
  const cat = meta?.category_id ? (YT_CATEGORIES[meta.category_id] || `#${meta.category_id}`) : null;
  const hasControversy = controversy != null && controversy >= 0;
  const cPct = hasControversy ? Math.round((controversy as number) * 100) : 0;
  const cColor = cPct > 50 ? "#f43f5e" : cPct > 25 ? "#f59e0b" : "#71717a";

  return (
    <div className="space-y-5">
      {/* Мета-чипы */}
      {(dur || views || cat) && (
        <div className="flex flex-wrap gap-2 font-mono text-[10px]">
          {dur && (
            <span className="inline-flex items-center gap-1 text-zinc-400 bg-zinc-900/50 border border-zinc-800 px-2 py-0.5 rounded">
              <Clock size={11} /> {dur}
            </span>
          )}
          {views && (
            <span className="inline-flex items-center gap-1 text-zinc-400 bg-zinc-900/50 border border-zinc-800 px-2 py-0.5 rounded">
              <Eye size={11} /> {views}
            </span>
          )}
          {cat && (
            <span className="inline-flex items-center gap-1 text-zinc-400 bg-zinc-900/50 border border-zinc-800 px-2 py-0.5 rounded">
              <Tag size={11} /> {cat}
            </span>
          )}
        </div>
      )}

      {/* Brief */}
      {card.brief && (
        <p className="text-sm text-zinc-200 leading-relaxed">{card.brief}</p>
      )}

      {/* Ключевые темы */}
      {card.key_topics.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
            {t("analyzer.card.topics")}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {card.key_topics.map((topic, i) => (
              <span
                key={i}
                className="text-[11px] font-mono text-emerald-300/90 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"
              >
                {topic}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Угол автора */}
      {card.author_take && (
        <div className="space-y-1">
          <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
            {t("analyzer.card.author_take")}
          </div>
          <p className="text-sm text-zinc-300 leading-relaxed">{card.author_take}</p>
        </div>
      )}

      {/* Позиции участников (интервью/дебаты) */}
      {card.positions.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
            <Users size={11} /> {t("analyzer.card.positions")}
          </div>
          <div className="space-y-2">
            {card.positions.map((p, i) => (
              <div
                key={i}
                className="bg-zinc-900/40 border border-zinc-800/60 rounded-lg px-3 py-2"
              >
                {p.who && (
                  <div className="text-[11px] font-mono font-bold text-zinc-200 mb-0.5">
                    {p.who}
                  </div>
                )}
                {p.stance && (
                  <div className="text-[12px] text-zinc-400 leading-snug">{p.stance}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Тон + аудитория */}
      {(card.tone || card.target_audience) && (
        <div className="grid grid-cols-2 gap-3">
          {card.tone && (
            <div className="space-y-0.5">
              <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                {t("analyzer.card.tone")}
              </div>
              <div className="text-sm text-zinc-300">{card.tone}</div>
            </div>
          )}
          {card.target_audience && (
            <div className="space-y-0.5">
              <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                {t("analyzer.card.audience")}
              </div>
              <div className="text-sm text-zinc-300">{card.target_audience}</div>
            </div>
          )}
        </div>
      )}

      {/* Почему спорно + датчик поляризации */}
      {(card.why_controversial || hasControversy) && (
        <div className="space-y-2 bg-zinc-900/30 border border-zinc-800/50 rounded-lg p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
              {t("analyzer.card.why")}
            </span>
            {hasControversy && (
              <span className="font-mono text-[10px] tabular-nums" style={{ color: cColor }}>
                {t("analyzer.card.polarization")} {cPct}%
              </span>
            )}
          </div>
          {hasControversy && (
            <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden border border-zinc-800/60">
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${cPct}%`, backgroundColor: cColor }}
              />
            </div>
          )}
          {card.why_controversial && (
            <p className="text-[12px] text-zinc-400 leading-relaxed">{card.why_controversial}</p>
          )}
        </div>
      )}
    </div>
  );
}

function renderBullets(markdown: string) {
  // Legacy markdown (старые/ollama summary): строки "- ..." → bullets.
  const lines = markdown.split("\n");
  const out: React.ReactNode[] = [];
  let bulletBuf: string[] = [];

  const flushBullets = (key: string) => {
    if (bulletBuf.length === 0) return;
    out.push(
      <ul key={`ul-${key}`} className="space-y-1.5 list-none">
        {bulletBuf.map((b, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="text-emerald-500/60 select-none">•</span>
            <span>{b}</span>
          </li>
        ))}
      </ul>,
    );
    bulletBuf = [];
  };

  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) {
      flushBullets(`f${i}`);
      return;
    }
    const m = line.match(/^[-*•]\s+(.+)$/);
    if (m) {
      bulletBuf.push(m[1]);
    } else {
      flushBullets(`f${i}`);
      out.push(
        <p key={`p-${i}`} className="mb-1">
          {line}
        </p>,
      );
    }
  });
  flushBullets("end");

  return <>{out}</>;
}
