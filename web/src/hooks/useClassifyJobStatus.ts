// Ф9 — polling-хук для async classify job. Опрашивает GET /classify/status/{id}
// каждые POLL_MS пока статус не terminal (done/failed/cancelled). Сам себя
// останавливает на terminal и при размонтировании. 404 (job исчез/чужой) тоже
// останавливает — нет смысла долбить.
import { useEffect, useRef, useState } from "react";

import { getClassifyStatus } from "../api/client";
import { ApiError, BackendClassifyJob, ClassifyJobStatus } from "../api/types";

const POLL_MS = 2500;
const TERMINAL: ClassifyJobStatus[] = ["done", "failed", "cancelled"];

function isTerminal(status: ClassifyJobStatus | undefined): boolean {
  return !!status && TERMINAL.includes(status);
}

interface JobStatusResult {
  job: BackendClassifyJob | null;
  statusError: string | null;
}

/**
 * @param apiKey  Bearer ключ (null → хук idle)
 * @param jobId   id job для отслеживания (null → хук idle, job сбрасывается)
 * @param seed    первичный job из POST /classify — мгновенный first paint,
 *                до того как придёт первый poll
 */
export function useClassifyJobStatus(
  apiKey: string | null | undefined,
  jobId: number | null,
  seed?: BackendClassifyJob | null,
): JobStatusResult {
  const [job, setJob] = useState<BackendClassifyJob | null>(seed ?? null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const seedRef = useRef(seed);
  seedRef.current = seed;

  useEffect(() => {
    if (!apiKey || jobId == null) {
      setJob(null);
      setStatusError(null);
      return;
    }

    // Мгновенно показать seed (если он про этот job), пока не пришёл первый poll.
    if (seedRef.current && seedRef.current.job_id === jobId) {
      setJob(seedRef.current);
      if (isTerminal(seedRef.current.status)) return; // seed уже done — не поллим
    }

    let cancelled = false;
    let handle: number | undefined;

    const poll = async () => {
      try {
        const next = await getClassifyStatus(apiKey, jobId);
        if (cancelled) return;
        setJob(next);
        setStatusError(null);
        if (!isTerminal(next.status)) {
          handle = window.setTimeout(poll, POLL_MS);
        }
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) {
          // job исчез или не наш — прекращаем, не ретраим.
          setStatusError("not_found");
          return;
        }
        // Транзиентная ошибка сети — ретрай с увеличенным интервалом.
        setStatusError(e instanceof ApiError ? String(e.status) : "network");
        handle = window.setTimeout(poll, POLL_MS * 2);
      }
    };

    poll();
    return () => {
      cancelled = true;
      if (handle) clearTimeout(handle);
    };
  }, [apiKey, jobId]);

  return { job, statusError };
}
