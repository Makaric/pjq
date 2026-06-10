import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Database, FlaskConical, Loader2, Radio, RefreshCw, Sparkles, Target, Zap } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n";
import {
  cancelClassifyJob,
  classifyVideo,
  getCachedVerdict,
  getMyActiveClassifies,
  getVideoDashboard,
} from "../api/client";
import { mapDashboard } from "../api/mappers";
import { ApiError, BackendActiveClassify, BackendClassifyJob, ClassifyMode } from "../api/types";
import { AnalysisResult } from "../types";
import { useClassifyJobStatus } from "../hooks/useClassifyJobStatus";
import ClassifyProgress from "./ClassifyProgress";

interface Props {
  onClassified: (item: AnalysisResult) => void;
}

type State =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "tracking" }
  | { kind: "ok"; msg: string }
  | { kind: "cached"; snapshotAt: string | null; mode: ClassifyMode | null; verdictId: number | null }
  | { kind: "uncached"; mode: ClassifyMode }
  | { kind: "disabled"; msg: string }
  | { kind: "error"; msg: string };

function extractDetail(e: ApiError): string {
  if (typeof e.detail === "object" && e.detail && "detail" in e.detail) {
    const d = (e.detail as { detail: unknown }).detail;
    if (typeof d === "string") return d;
  }
  if (typeof e.detail === "string") return e.detail;
  return e.message;
}

// 429 от limiter'а несёт detail.detail.status: 'rejected_quota' (мало кредитов)
// или 'rejected_daily_quota' (упёрся в дневной лимит free). Сообщения разные.
function rejectionStatus(e: ApiError): string | null {
  const d = e.detail;
  if (d && typeof d === "object" && "detail" in d) {
    const inner = (d as { detail: unknown }).detail;
    if (inner && typeof inner === "object" && "status" in inner) {
      return String((inner as { status: unknown }).status);
    }
  }
  return null;
}

const ACTIVE_POLL_INTERVAL_MS = 30_000;
const jobStorageKey = (userId: number | undefined) =>
  userId ? `pjq.classify.job.${userId}` : null;

// Режимы замера — порядок = порядок в меню (дёшево -> дорого). Параметры
// (размер выборки / QA / стоимость) — на бэке (src/pjq/modes.py); тут только UI.
const MODE_META: { code: ClassifyMode; Icon: typeof Zap }[] = [
  { code: "scout", Icon: Zap },
  { code: "standard", Icon: Target },
  { code: "deep", Icon: FlaskConical },
];

export default function LiveClassifyPanel({ onClassified }: Props) {
  const { apiKey, status, user, refresh } = useAuth();
  const { t } = useI18n();
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<ClassifyMode>("standard");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [active, setActive] = useState<BackendActiveClassify[]>([]);

  // Async job tracking (Ф9).
  const [jobId, setJobId] = useState<number | null>(null);
  const [seedJob, setSeedJob] = useState<BackendClassifyJob | null>(null);
  const [existing, setExisting] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const { job } = useClassifyJobStatus(apiKey, jobId, seedJob);

  // Гварды: terminal обрабатываем один раз; и помним был ли job «живым» в этой
  // сессии (submit / наблюдали queued|running) — чтобы при resume уже-готового
  // job из localStorage не переиспать историю на каждый reload.
  const handledTerminalRef = useRef<number | null>(null);
  const sawActiveRef = useRef<number | null>(null);
  const liveSubmitRef = useRef<number | null>(null);
  // job, поднятый из localStorage (resume). localStorage чистится ТОЛЬКО после
  // доставки результата (clearJob), поэтому наличие там id = «ещё не доставлен».
  // Такой job на terminal надо доставить, даже если мы не застали его живым в
  // этом монтировании (завершился, пока юзер был на другой вкладке).
  const resumedRef = useRef<number | null>(null);

  const storeJobId = useCallback(
    (id: number | null) => {
      const key = jobStorageKey(user?.user_id);
      if (!key) return;
      try {
        if (id == null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, String(id));
      } catch {
        /* приватный режим — resume просто не сработает */
      }
    },
    [user?.user_id],
  );

  const clearJob = useCallback(() => {
    setJobId(null);
    setSeedJob(null);
    setExisting(false);
    setCancelling(false);
    storeJobId(null);
    sawActiveRef.current = null;
    resumedRef.current = null;
  }, [storeJobId]);

  // Resume: при монтировании/логине подхватываем job_id из прошлой сессии.
  useEffect(() => {
    if (status !== "authenticated" || !apiKey) return;
    const key = jobStorageKey(user?.user_id);
    if (!key) return;
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(key);
    } catch {
      stored = null;
    }
    if (stored) {
      const id = Number(stored);
      if (Number.isFinite(id) && id > 0) {
        resumedRef.current = id;
        setJobId(id);
        setState({ kind: "tracking" });
      }
    }
    // только при смене юзера/ключа
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey, status, user?.user_id]);

  // Реакция на смену статуса job.
  useEffect(() => {
    if (!job) return;
    const id = job.job_id;

    if (job.status === "queued" || job.status === "running") {
      sawActiveRef.current = id;
      if (state.kind !== "tracking") setState({ kind: "tracking" });
      return;
    }

    // terminal — обрабатываем единожды.
    if (handledTerminalRef.current === id) return;
    handledTerminalRef.current = id;

    const wasLive =
      liveSubmitRef.current === id ||
      sawActiveRef.current === id ||
      resumedRef.current === id;

    if (job.status === "done") {
      if (wasLive && job.video_external_id && apiKey) {
        // Подтянуть готовый вердикт ИМЕННО этого режима (deep не подменится
        // последним standard) и отдать в историю/дашборд.
        getVideoDashboard(apiKey, job.video_external_id, job.mode ?? undefined)
          .then((dash) => {
            onClassified(mapDashboard(dash));
            setState({ kind: "ok", msg: `${t("classify.ok")}${job.verdict_id ?? "?"}` });
          })
          .catch(() => {
            setState({ kind: "ok", msg: `${t("classify.ok")}${job.verdict_id ?? "?"}` });
          })
          .finally(() => {
            refresh(); // обновить баланс кредитов
            clearJob();
          });
      } else {
        // Stale resume уже-готового job — тихо подчищаем, без переиспания истории.
        clearJob();
        if (state.kind === "tracking") setState({ kind: "idle" });
      }
      return;
    }

    if (job.status === "failed") {
      if (wasLive) {
        const note = job.error_note ? ` · ${job.error_note}` : "";
        setState({ kind: "error", msg: `${t("classify.progress.failed.note")}${note}` });
      } else {
        setState({ kind: "idle" });
      }
      refresh(); // credit возвращён бэком — обновить баланс
      clearJob();
      return;
    }

    // cancelled — тихо в idle.
    clearJob();
    setState({ kind: "idle" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);

  // Polling in-flight classify (другие вкладки/устройства). Показываем только
  // когда сами сейчас не трекаем job — иначе дублирует ClassifyProgress.
  useEffect(() => {
    if (status !== "authenticated" || !apiKey) {
      setActive([]);
      return;
    }
    let cancelled = false;
    const fetchActive = () => {
      getMyActiveClassifies(apiKey)
        .then((rows) => { if (!cancelled) setActive(rows); })
        .catch(() => { /* тихо: endpoint optional */ });
    };
    fetchActive();
    const handle = window.setInterval(fetchActive, ACTIVE_POLL_INTERVAL_MS);
    return () => { cancelled = true; clearInterval(handle); };
  }, [apiKey, status]);

  // Peek: при смене URL/режима (вне активной задачи) спросить бэк, есть ли
  // сохранённый снимок видео в этом режиме. Плашка сразу отражает, замерян ли
  // выбранный режим, без повторной вставки ссылки и нажатия Запуск. 0 кредитов,
  // без прогона. Дебаунс 450ms на ввод URL.
  useEffect(() => {
    if (status !== "authenticated" || !apiKey) return;
    if (jobId != null) return; // активная задача — не вмешиваемся
    const u = url.trim();
    if (!u) {
      setState((prev) =>
        prev.kind === "cached" || prev.kind === "uncached" ? { kind: "idle" } : prev,
      );
      return;
    }
    let cancelled = false;
    const handle = window.setTimeout(() => {
      getCachedVerdict(apiKey, u, mode)
        .then((r) => {
          if (cancelled) return;
          setState((prev) => {
            if (prev.kind === "submitting" || prev.kind === "tracking") return prev;
            return r.cached
              ? { kind: "cached", snapshotAt: r.snapshot_at ?? null,
                  mode: (r.mode ?? mode), verdictId: r.verdict_id }
              : { kind: "uncached", mode };
          });
        })
        .catch(() => { /* peek тихий — не мешаем UX */ });
    }, 450);
    return () => { cancelled = true; clearTimeout(handle); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, mode, apiKey, status, jobId]);

  // Запоминаем последний URL — нужен для кнопки «свежий замер» (форма url чистит).
  const lastUrlRef = useRef<string>("");

  const runClassify = async (targetUrl: string, forceRefresh: boolean) => {
    if (!apiKey || status !== "authenticated") return;
    const u = targetUrl.trim();
    if (!u) return;
    lastUrlRef.current = u;
    setState({ kind: "submitting" });
    try {
      const resp = await classifyVideo(apiKey, u, mode, forceRefresh);

      // Отдан сохранённый снимок: не трекаем job, грузим вердикт сразу, показываем
      // плашку с возрастом+режимом и кнопкой свежего замера. Кредит не списан.
      if (resp.cached) {
        handledTerminalRef.current = null;
        if (resp.video_external_id) {
          getVideoDashboard(apiKey, resp.video_external_id, resp.mode ?? undefined)
            .then((dash) => onClassified(mapDashboard(dash)))
            .catch(() => { /* плашку показываем в любом случае */ });
        }
        setState({
          kind: "cached",
          snapshotAt: resp.snapshot_at ?? null,
          mode: resp.mode ?? mode,
          verdictId: resp.verdict_id,
        });
        return;
      }

      handledTerminalRef.current = null;
      sawActiveRef.current = resp.job_id;
      liveSubmitRef.current = resp.job_id;
      setSeedJob(resp);
      setExisting(resp.existing);
      setJobId(resp.job_id);
      storeJobId(resp.job_id);
      setState({ kind: "tracking" });
    } catch (ex) {
      if (ex instanceof ApiError) {
        if (ex.status === 503) { setState({ kind: "disabled", msg: extractDetail(ex) }); return; }
        if (ex.status === 403 && extractDetail(ex).includes("welcome_scout_only")) {
          setState({ kind: "error", msg: t("classify.err.welcome_scout") }); return;
        }
        if (ex.status === 401 || ex.status === 403) { setState({ kind: "error", msg: t("classify.err.401") }); return; }
        if (ex.status === 429) {
          const r = rejectionStatus(ex);
          setState({
            kind: "error",
            msg: r === "rejected_daily_quota" ? t("classify.err.daily") : t("classify.err.429"),
          });
          return;
        }
        setState({ kind: "error", msg: extractDetail(ex) });
        return;
      }
      setState({ kind: "error", msg: t("classify.err.network") });
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void runClassify(url, false);
  };

  const onShowSnapshot = () => {
    void runClassify(url || lastUrlRef.current, false);
  };

  const onRefreshSnapshot = () => {
    void runClassify(url || lastUrlRef.current, true);
  };

  const onCancel = async () => {
    if (!apiKey || jobId == null) return;
    setCancelling(true);
    try {
      await cancelClassifyJob(apiKey, jobId);
      refresh(); // credit возвращён
      clearJob();
      setState({ kind: "idle" });
    } catch (ex) {
      // 409 — уже running, отменить нельзя. Просто продолжаем трекать.
      setCancelling(false);
      if (ex instanceof ApiError && ex.status === 409) {
        setState({ kind: "tracking" });
      }
    }
  };

  const isGuest = status !== "authenticated" || !apiKey;
  const isBusy = state.kind === "submitting" || state.kind === "tracking";
  const isDisabled503 = state.kind === "disabled";

  return (
    <div className="bg-zinc-950 border border-emerald-900/30 rounded-xl p-5 space-y-4 relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-emerald-500/60 via-emerald-500/20 to-transparent" />

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-emerald-400 animate-pulse" />
          <h2 className="text-sm font-mono text-zinc-100 tracking-wider uppercase font-bold">
            {t("classify.title")}
          </h2>
        </div>
        <span className="text-[10px] font-mono text-emerald-400/70 border border-emerald-500/20 px-2 py-0.5 rounded bg-emerald-500/5">
          {isGuest ? t("classify.requires_auth") : `${user?.credits ?? 0} cr · ${t("classify.balance_hint")}`}
        </span>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <div className="space-y-1">
          <label className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider block">
            {t("classify.url.label")}
          </label>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={isGuest || isBusy || isDisabled503}
            placeholder={t("classify.url.ph")}
            className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-500/50 disabled:opacity-50"
          />
        </div>

        <div className="space-y-2">
          <label className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider block">
            {t("classify.mode.label")}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {MODE_META.map(({ code, Icon }) => {
              const selected = mode === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setMode(code)}
                  disabled={isGuest || isBusy || isDisabled503}
                  aria-pressed={selected}
                  className={`relative text-left rounded border p-3 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    selected
                      ? "border-emerald-500/60 bg-emerald-500/10"
                      : "border-zinc-800 bg-zinc-900/40 hover:border-zinc-700"
                  }`}
                >
                  {code === "standard" && (
                    <span className="absolute top-1.5 right-1.5 text-[8px] font-mono uppercase tracking-wider text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-1 py-0.5 rounded leading-none">
                      {t("classify.mode.recommended")}
                    </span>
                  )}
                  <div className="flex items-center gap-1.5 mb-1">
                    <Icon className={`h-3.5 w-3.5 ${selected ? "text-emerald-400" : "text-zinc-500"}`} />
                    <span className={`text-[11px] font-mono font-bold uppercase tracking-wider ${selected ? "text-emerald-200" : "text-zinc-300"}`}>
                      {t(`classify.mode.${code}.name`)}
                    </span>
                  </div>
                  <p className="text-[10px] font-mono text-zinc-500 leading-snug">
                    {t(`classify.mode.${code}.desc`)}
                  </p>
                  <p className="text-[10px] font-mono text-emerald-400/70 mt-1">
                    {t(`classify.mode.${code}.meta`)}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isGuest || isBusy || isDisabled503 || !url.trim()}
              className="px-4 py-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 rounded font-mono text-[11px] uppercase tracking-wider transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isBusy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {state.kind === "submitting" ? t("classify.pipeline") : t("classify.progress.running")}
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  {t("classify.run")}
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Async progress (queued/running/failed) */}
      {state.kind === "tracking" && job && (
        <ClassifyProgress job={job} existing={existing} onCancel={onCancel} cancelling={cancelling} />
      )}

      {/* Сразу после submit, пока не пришёл первый статус */}
      {state.kind === "submitting" && (
        <div className="p-3 bg-emerald-950/30 border border-emerald-900/40 rounded text-[11px] font-mono text-emerald-300 leading-relaxed flex items-center gap-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {t("classify.queueing")}
        </div>
      )}

      {isGuest && (
        <div className="p-3 bg-zinc-900/40 border border-zinc-800 rounded text-[11px] font-mono text-zinc-400 leading-relaxed flex items-start gap-2">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-[1px]" />
          <span>{t("classify.guest.note")}</span>
        </div>
      )}

      {state.kind === "ok" && (
        <div className="p-3 bg-emerald-950/40 border border-emerald-900/50 rounded text-[11px] font-mono text-emerald-300">
          {state.msg}
        </div>
      )}

      {state.kind === "cached" && (
        <div className="p-3 bg-sky-950/30 border border-sky-900/40 rounded text-[11px] font-mono text-sky-200 leading-relaxed space-y-2">
          <div className="flex items-center gap-2 font-bold text-sky-300">
            <Database className="h-3.5 w-3.5 shrink-0" />
            <span className="uppercase tracking-wider">{t("classify.cached.title")}</span>
            {state.verdictId != null && (
              <span className="text-sky-400/60">· verdict #{state.verdictId}</span>
            )}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-sky-300/80">
            {state.snapshotAt && (
              <span>{t("classify.cached.snapshot")} {state.snapshotAt.replace("T", " ").slice(0, 16)} UTC</span>
            )}
            {state.mode && (
              <span>{t("classify.cached.mode")}: {t(`classify.mode.${state.mode}.name`)}</span>
            )}
          </div>
          <p className="text-sky-200/60">{t("classify.cached.note")}</p>
          <div className="flex items-center gap-2 pt-0.5 flex-wrap">
            <button
              type="button"
              onClick={onShowSnapshot}
              disabled={isBusy || isDisabled503 || !(url || lastUrlRef.current)}
              className="px-3 py-1.5 bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 border border-sky-500/50 rounded font-mono text-[10px] uppercase tracking-wider transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <Database className="h-3 w-3" />
              {t("classify.cached.show")}
            </button>
            <button
              type="button"
              onClick={onRefreshSnapshot}
              disabled={isBusy || isDisabled503 || !(url || lastUrlRef.current)}
              className="px-3 py-1.5 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 border border-sky-500/40 rounded font-mono text-[10px] uppercase tracking-wider transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <RefreshCw className="h-3 w-3" />
              {t("classify.cached.refresh")}
            </button>
            <span className="text-sky-400/50 text-[10px]">{t("classify.cached.refresh_hint")}</span>
          </div>
        </div>
      )}

      {state.kind === "uncached" && (
        <div className="p-3 bg-zinc-900/40 border border-zinc-800 rounded text-[11px] font-mono text-zinc-300 leading-relaxed space-y-1">
          <div className="flex items-center gap-2 font-bold text-zinc-200">
            <Target className="h-3.5 w-3.5 shrink-0 text-emerald-400/70" />
            <span className="uppercase tracking-wider">{t("classify.uncached.title")}</span>
            <span className="text-zinc-400">· {t(`classify.mode.${state.mode}.name`)}</span>
          </div>
          <p className="text-zinc-400">{t("classify.uncached.body")}</p>
        </div>
      )}

      {state.kind === "disabled" && (
        <div className="p-3 bg-amber-950/30 border border-amber-900/40 rounded text-[11px] font-mono text-amber-300 leading-relaxed space-y-1">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-[1px]" />
            <span className="font-bold">{t("classify.disabled.title")}</span>
          </div>
          <p className="text-amber-200/80 ml-5">{t("classify.disabled.body")}</p>
          <p className="text-amber-200/60 ml-5 text-[10px]">
            {t("classify.disabled.backend")} {state.msg}
          </p>
        </div>
      )}

      {state.kind === "error" && (
        <div className="p-3 bg-rose-950/30 border border-rose-900/40 rounded text-[11px] font-mono text-rose-300 leading-relaxed flex items-start gap-2">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-[1px]" />
          <span>{state.msg}</span>
        </div>
      )}

      {/* In-flight из других вкладок/устройств — только когда сами не трекаем. */}
      {state.kind !== "tracking" && active.length > 0 && (
        <div className="p-3 bg-emerald-950/20 border border-emerald-900/40 rounded text-[11px] font-mono text-emerald-300 leading-relaxed space-y-1.5">
          <div className="flex items-center gap-2 font-bold">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{t("classify.active.title")} · {active.length}</span>
          </div>
          <p className="text-emerald-200/70">{t("classify.active.body")}</p>
          <ul className="space-y-0.5 text-[10px] text-emerald-400/80 font-mono">
            {active.map((a) => (
              <li key={a.usage_log_id}>
                · {t("classify.active.id")}#{a.usage_log_id} · {t("classify.active.started")} {a.called_at.replace("T", " ").slice(0, 16)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
