// Ф9 — визуализация async classify job. Презентационный: получает job + cancel.
// Логика polling/done живёт в LiveClassifyPanel через useClassifyJobStatus.
import { CheckCircle2, Clock, Loader2, X, XCircle } from "lucide-react";

import { useI18n } from "../i18n";
import { BackendClassifyJob } from "../api/types";

interface Props {
  job: BackendClassifyJob;
  existing: boolean;
  onCancel: () => void;
  cancelling: boolean;
}

// Маркеры из pipeline.run_pipeline (worker.PROGRESS_MARKERS) → i18n-ключ.
const STAGE_KEY: Record<string, string> = {
  extract: "classify.progress.stage.extract",
  classify: "classify.progress.stage.classify",
  parasite: "classify.progress.stage.parasite",
  save: "classify.progress.stage.save",
};

function fmtEta(seconds: number | null): string | null {
  if (seconds == null || seconds <= 0) return null;
  if (seconds < 90) return `~${seconds}s`;
  return `~${Math.round(seconds / 60)}m`;
}

export default function ClassifyProgress({ job, existing, onCancel, cancelling }: Props) {
  const { t } = useI18n();

  const isQueued = job.status === "queued";
  const isRunning = job.status === "running";
  const isFailed = job.status === "failed";
  const pct = isQueued ? 0 : Math.max(0, Math.min(100, job.progress_pct));
  const eta = fmtEta(job.eta_seconds);

  const stageLabel = isQueued
    ? t("classify.progress.queued")
    : job.progress_stage && STAGE_KEY[job.progress_stage]
      ? t(STAGE_KEY[job.progress_stage])
      : t("classify.progress.running");

  const accent = isFailed
    ? { ring: "border-rose-900/40", bar: "bg-rose-500", text: "text-rose-300", glow: "from-rose-500/60" }
    : { ring: "border-emerald-900/40", bar: "bg-emerald-500", text: "text-emerald-300", glow: "from-emerald-500/60" };

  return (
    <div className={`bg-zinc-950 border ${accent.ring} rounded-xl p-4 space-y-3 relative overflow-hidden`}>
      <div className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${accent.glow} via-emerald-500/20 to-transparent`} />

      {/* Header line: статус-иконка + лейбл стадии + позиция/процент */}
      <div className="flex items-center justify-between gap-3">
        <div className={`flex items-center gap-2 ${accent.text} font-mono text-[11px] uppercase tracking-wider font-bold`}>
          {isFailed ? (
            <XCircle className="h-4 w-4" />
          ) : isQueued ? (
            <Clock className="h-4 w-4" />
          ) : (
            <Loader2 className="h-4 w-4 animate-spin" />
          )}
          <span>{stageLabel}</span>
        </div>

        <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
          {isQueued ? (
            <>
              {t("classify.progress.position")} {job.position}
              {eta ? ` · ${eta}` : ""}
            </>
          ) : isFailed ? null : (
            `${pct}%`
          )}
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden border border-zinc-850">
        {isQueued ? (
          // queued: бегущая полоска-индикатор (прогресса ещё нет)
          <div className="h-full w-1/3 bg-emerald-500/40 animate-pulse rounded-full" />
        ) : (
          <div
            className={`h-full ${accent.bar} transition-all duration-500 ease-out`}
            style={{ width: `${isFailed ? 100 : pct}%` }}
          />
        )}
      </div>

      {/* Дедуп: этот URL уже был в очереди */}
      {existing && (isQueued || isRunning) && (
        <p className="text-[10px] font-mono text-amber-300/80 leading-relaxed">
          {t("classify.progress.existing")}
        </p>
      )}

      {/* Ошибка job (credit уже возвращён бэком) */}
      {isFailed && (
        <p className="text-[10px] font-mono text-rose-300/80 leading-relaxed break-words">
          {t("classify.progress.failed.note")}
          {job.error_note ? <span className="text-rose-400/60"> · {job.error_note}</span> : null}
        </p>
      )}

      {/* Cancel — только для queued (running не отменить без kill worker'а) */}
      {isQueued && (
        <button
          type="button"
          onClick={onCancel}
          disabled={cancelling}
          className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {cancelling ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
          {cancelling ? t("classify.progress.cancelling") : t("classify.progress.cancel")}
        </button>
      )}

      {isRunning && (
        <p className="text-[10px] font-mono text-zinc-500 leading-relaxed flex items-center gap-1.5">
          <CheckCircle2 className="h-3 w-3 text-emerald-500/50" />
          {t("classify.progress.running.note")}
        </p>
      )}
    </div>
  );
}
