import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n";
import { cancelIntent, createIntent, getIntent, getRails, listIntents } from "../api/client";
import { ApiError, BackendIntent, BackendRail, SolanaPayResult } from "../api/types";
import SolanaPayButton from "../wallet/SolanaPayButton";
import EvmPayButton from "../wallet/EvmPayButton";

// $0.50/credit pay-as-you-go (см. docs/PRICING.md). Quick-picks — округлённые
// удобные суммы. Custom-input доступен для нестандартных размеров.
const TOPUP_RATE_USD_PER_CREDIT = 0.5;
const QUICK_PICKS_CREDITS = [10, 40, 100, 200];
const MIN_CREDITS = 10;
const MAX_CREDITS = 1000;

const POLL_INTERVAL_MS = 15_000;

// EVM-рельсы (один MetaMask-путь через EvmPayButton). BEP20 USDT 18 знаков —
// decimals разруливает сам EvmPayButton по rail_code.
const EVM_RAIL_CODES = new Set(["USDT_ETH", "USDT_BNB", "USDT_POLYGON"]);

function intentRealId(i: BackendIntent): number {
  return (i.intent_id ?? i.id ?? 0) as number;
}

function fmtCountdown(target: string, expiredLabel: string): string {
  const ms = new Date(target).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return expiredLabel;
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m.toString().padStart(2, "0")}m`;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

function isExpiredLocal(i: BackendIntent): boolean {
  const ms = new Date(i.expires_at).getTime() - Date.now();
  return Number.isFinite(ms) && ms <= 0;
}

interface Props {
  /** Колбэк когда любой intent перешёл в matched — наверху делается refresh /me. */
  onMatched: () => void;
}

export default function IntentsPanel({ onMatched }: Props) {
  const { apiKey, status } = useAuth();
  const { t } = useI18n();
  const [rails, setRails] = useState<BackendRail[]>([]);
  const [intents, setIntents] = useState<BackendIntent[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [pollTick, setPollTick] = useState(0);
  const [copied, setCopied] = useState<string | null>(null);
  const [createErr, setCreateErr] = useState<string | null>(null);
  const [justMatchedIds, setJustMatchedIds] = useState<number[]>([]);

  // form state
  const [chosenCredits, setChosenCredits] = useState<number>(QUICK_PICKS_CREDITS[1]);
  const [chosenRail, setChosenRail] = useState<string>("");

  // countdown tick — раз в секунду перерисовываем, чтобы цифры считались
  useEffect(() => {
    if (status !== "authenticated") return;
    const t = setInterval(() => setPollTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [status]);

  const fetchAll = useCallback(async (silent = false) => {
    if (!apiKey) return;
    if (!silent) setLoading(true);
    try {
      const [r, list] = await Promise.all([
        getRails(apiKey).catch(() => [] as BackendRail[]),
        listIntents(apiKey, undefined, 20).catch(() => [] as BackendIntent[]),
      ]);
      setRails(r);
      setIntents(list);
      if (!chosenRail && r.length > 0) {
        setChosenRail(r.find((x) => x.enabled)?.code ?? r[0].code);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [apiKey, chosenRail]);

  useEffect(() => {
    if (status !== "authenticated") {
      setRails([]); setIntents([]);
      return;
    }
    void fetchAll();
  }, [status, fetchAll]);

  // Авто-refresh списка (без спиннера): ловит новые/истёкшие/отменённые интенты
  // без ручного нажатия «обновить».
  useEffect(() => {
    if (status !== "authenticated" || !apiKey) return;
    const h = window.setInterval(() => void fetchAll(true), 20_000);
    return () => clearInterval(h);
  }, [status, apiKey, fetchAll]);

  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const handleCancel = useCallback(async (id: number) => {
    if (!apiKey) return;
    setCancellingId(id);
    try {
      await cancelIntent(apiKey, id);
      await fetchAll(true);
    } catch {
      /* 404/409 — просто перечитаем список */
      await fetchAll(true);
    } finally {
      setCancellingId(null);
    }
  }, [apiKey, fetchAll]);

  // Polling всех pending intents: при transition pending→matched дёргаем onMatched
  // и помечаем id для UI-эффекта "только что зачислено".
  const prevPendingRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    if (status !== "authenticated" || !apiKey) return;
    const pendingIds = intents
      .filter((i) => i.status === "pending" && !isExpiredLocal(i))
      .map(intentRealId)
      .filter((x) => x > 0);
    if (pendingIds.length === 0) {
      prevPendingRef.current = new Set();
      return;
    }
    prevPendingRef.current = new Set(pendingIds);

    let cancelled = false;
    const tick = async () => {
      const updates = await Promise.all(
        pendingIds.map((id) => getIntent(apiKey, id).catch(() => null)),
      );
      if (cancelled) return;
      const matchedNow: number[] = [];
      setIntents((prev) => {
        const byId = new Map(prev.map((i) => [intentRealId(i), i]));
        for (const upd of updates) {
          if (!upd) continue;
          const idR = intentRealId(upd);
          const prior = byId.get(idR);
          byId.set(idR, upd);
          if (prior?.status === "pending" && upd.status === "matched") {
            matchedNow.push(idR);
          }
        }
        return Array.from(byId.values()).sort((a, b) =>
          (b.created_at ?? "").localeCompare(a.created_at ?? ""),
        );
      });
      if (matchedNow.length > 0) {
        setJustMatchedIds((cur) => [...cur, ...matchedNow]);
        onMatched();
      }
    };

    const handle = window.setInterval(tick, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(handle);
    };
  }, [intents, apiKey, status, onMatched]);

  // Оплата кошельком прошла (бэк уже зачислил и пометил intent matched):
  // обновляем кредиты наверху и подтягиваем свежий статус интента в список.
  const handlePaid = useCallback(async (result: SolanaPayResult) => {
    onMatched();
    setJustMatchedIds((cur) => [...cur, result.intent_id]);
    if (!apiKey) return;
    const updated = await getIntent(apiKey, result.intent_id).catch(() => null);
    if (updated) {
      setIntents((prev) => prev.map((i) => (intentRealId(i) === result.intent_id ? updated : i)));
    }
  }, [apiKey, onMatched]);

  const submitCreate = async () => {
    if (!apiKey || !chosenRail) return;
    setCreateErr(null);
    setCreating(true);
    try {
      // Сумму считает сервер по своей ставке — шлём только число токенов.
      const created = await createIntent(apiKey, chosenRail, chosenCredits);
      setIntents((prev) => [created, ...prev]);
    } catch (ex) {
      if (ex instanceof ApiError) {
        const detail =
          typeof ex.detail === "object" && ex.detail && "detail" in ex.detail
            ? String((ex.detail as { detail: unknown }).detail)
            : ex.message;
        setCreateErr(detail);
      } else {
        setCreateErr(t("intents.err.create"));
      }
    } finally {
      setCreating(false);
    }
  };

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // ignore
    }
  };

  // Сначала pending (не expired), потом matched/expired
  const pending = useMemo(
    () => intents.filter((i) => i.status === "pending" && !isExpiredLocal(i)),
    [intents],
  );
  const recent = useMemo(
    () => intents.filter((i) => i.status === "matched" || isExpiredLocal(i)).slice(0, 5),
    [intents],
  );

  const totalUsd = (chosenCredits * TOPUP_RATE_USD_PER_CREDIT).toFixed(2);

  if (status !== "authenticated") return null;

  return (
    <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-mono text-zinc-300 font-bold uppercase tracking-wider flex items-center gap-2">
          <Coins className="h-4 w-4 text-emerald-400" />
          {t("intents.title")}
        </h3>
        <button
          type="button"
          onClick={() => fetchAll()}
          disabled={loading}
          className="p-1 text-zinc-500 hover:text-emerald-300 transition-colors cursor-pointer disabled:opacity-40"
          title={t("common.refresh")}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* CREATE FORM */}
      <div className="space-y-3 font-mono text-[11px]">
        <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">
          {t("intents.rate.hint")}
        </span>

        <div className="flex flex-wrap gap-2">
          {QUICK_PICKS_CREDITS.map((cr) => {
            const active = cr === chosenCredits;
            return (
              <button
                key={cr}
                type="button"
                onClick={() => setChosenCredits(cr)}
                className={`px-3 py-1.5 rounded border transition-all cursor-pointer text-[11px] ${
                  active
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                    : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200"
                }`}
              >
                <span className="font-bold">{cr} PJQ</span>
                <span className="opacity-60 ml-1">${(cr * TOPUP_RATE_USD_PER_CREDIT).toFixed(0)}</span>
              </button>
            );
          })}
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={MIN_CREDITS}
              max={MAX_CREDITS}
              value={chosenCredits}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) {
                  setChosenCredits(Math.max(MIN_CREDITS, Math.min(MAX_CREDITS, Math.round(v))));
                }
              }}
              className="w-20 bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200 text-[11px] focus:outline-none focus:border-emerald-500/50"
            />
            <span className="text-zinc-500 text-[10px]">PJQ</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] text-zinc-500 uppercase tracking-wider">{t("intents.network")}</span>
          {rails.length === 0 && (
            <span className="text-zinc-500 italic text-[10px]">{t("intents.network.empty")}</span>
          )}
          {rails.map((r) => {
            const active = r.code === chosenRail;
            return (
              <button
                key={r.code}
                type="button"
                disabled={!r.enabled}
                onClick={() => setChosenRail(r.code)}
                className={`px-2.5 py-1 rounded border transition-all cursor-pointer text-[10px] uppercase tracking-widest ${
                  active
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                    : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200"
                } ${!r.enabled ? "opacity-30 cursor-not-allowed" : ""}`}
              >
                {r.asset} · {r.network}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="text-zinc-400 text-[11px]">
            {t("intents.total")} <span className="text-emerald-300 font-bold">~${totalUsd}</span>
            <span className="text-zinc-600 ml-1">{t("intents.total.exact")}</span>
          </div>
          <button
            type="button"
            onClick={submitCreate}
            disabled={creating || !chosenRail || chosenCredits < MIN_CREDITS}
            className="px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 rounded font-mono text-[11px] uppercase tracking-wider transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
          >
            {creating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
            {t("intents.create")}
          </button>
        </div>

        {createErr && (
          <div className="p-2.5 bg-rose-950/30 border border-rose-900/40 rounded text-[11px] text-rose-300 flex items-start gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-[1px]" />
            <span>{createErr}</span>
          </div>
        )}
      </div>

      {/* PENDING INTENTS */}
      {pending.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-zinc-900">
          <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">
            {t("intents.pending.title")} ({pending.length})
          </span>
          {pending.map((i) => (
            <IntentCard
              key={intentRealId(i)}
              intent={i}
              copied={copied}
              onCopy={copy}
              onCancel={handleCancel}
              cancelling={cancellingId === intentRealId(i)}
              tick={pollTick}
              t={t}
              apiKey={apiKey ?? ""}
              onPaid={handlePaid}
            />
          ))}
        </div>
      )}

      {/* RECENT (matched/expired) */}
      {recent.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-zinc-900">
          <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">
            {t("intents.recent.title")}
          </span>
          {recent.map((i) => {
            const id = intentRealId(i);
            const isMatched = i.status === "matched";
            const justMatched = isMatched && justMatchedIds.includes(id);
            return (
              <div
                key={id}
                className={`flex items-center justify-between p-2 rounded border text-[11px] font-mono ${
                  isMatched
                    ? `bg-emerald-950/20 border-emerald-900/40 text-emerald-300 ${
                        justMatched ? "ring-1 ring-emerald-500/40" : ""
                      }`
                    : "bg-zinc-900/40 border-zinc-900 text-zinc-500"
                }`}
              >
                <span className="flex items-center gap-2">
                  {isMatched ? <CheckCircle2 className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                  <span>
                    {i.unique_amount} {i.asset} · {i.network} → +{i.credits_to_add} PJQ
                  </span>
                </span>
                <span className="text-[10px] opacity-70">
                  {isMatched ? t("intents.status.matched") : t("intents.status.expired")}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface CardProps {
  intent: BackendIntent;
  copied: string | null;
  onCopy: (text: string, label: string) => void;
  onCancel: (id: number) => void;
  cancelling: boolean;
  tick: number;
  t: (key: string) => string;
  apiKey: string;
  onPaid: (result: SolanaPayResult) => void;
}
function IntentCard({ intent, copied, onCopy, onCancel, cancelling, tick, t, apiKey, onPaid }: CardProps) {
  void tick;
  const id = intentRealId(intent);
  const expiredLabel = t("common.expired");
  const countdown = fmtCountdown(intent.expires_at, expiredLabel);
  const expired = countdown === expiredLabel;
  return (
    <div className={`p-3 rounded-lg border space-y-2 ${
      expired
        ? "bg-zinc-900/40 border-zinc-800 opacity-60"
        : "bg-zinc-900/40 border-emerald-900/30"
    }`}>
      <div className="flex items-center justify-between text-[10px] font-mono">
        <span className="text-zinc-500">
          intent #{id} · {intent.asset} · {intent.network}
        </span>
        <span className={`flex items-center gap-1 ${expired ? "text-zinc-500" : "text-amber-300"}`}>
          <Clock className="h-3 w-3" />
          {countdown}
        </span>
      </div>

      {!expired && (
        <div className="flex justify-center py-1">
          <div className="bg-white p-2 rounded-lg" title={t("intents.card.qr_hint")}>
            <QRCodeSVG value={intent.wallet_address} size={104} level="M" />
          </div>
        </div>
      )}

      <div className="space-y-1.5 font-mono text-[11px]">
        <div className="flex items-center justify-between gap-2 bg-zinc-950 p-2 border border-zinc-850 rounded">
          <div className="text-zinc-400 text-[10px]">{t("intents.card.send_exact")}</div>
          <div className="flex-1 text-right">
            <span className="text-emerald-300 font-bold text-[13px] select-all">
              {intent.unique_amount}
            </span>
            <span className="text-zinc-500 text-[10px] ml-1">{intent.asset}</span>
          </div>
          <button
            type="button"
            onClick={() => onCopy(intent.unique_amount, `amt-${id}`)}
            className="p-1 text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            {copied === `amt-${id}`
              ? <Check className="h-3.5 w-3.5 text-emerald-400" />
              : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 bg-zinc-950 p-2 border border-zinc-850 rounded">
          <div className="text-zinc-400 text-[10px]">{t("intents.card.to_addr")}</div>
          <span className="flex-1 text-right truncate text-zinc-200 text-[10.5px] select-all">
            {intent.wallet_address}
          </span>
          <button
            type="button"
            onClick={() => onCopy(intent.wallet_address, `addr-${id}`)}
            className="p-1 text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            {copied === `addr-${id}`
              ? <Check className="h-3.5 w-3.5 text-emerald-400" />
              : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="text-[10px] font-mono text-zinc-500 leading-relaxed flex items-start gap-1.5">
        <AlertTriangle className="h-3 w-3 text-amber-500 shrink-0 mt-[1px]" />
        <span>{t("intents.card.note").replace("{N}", String(intent.credits_to_add))}</span>
      </div>

      {!expired && intent.rail_code === "USDT_SOL" && apiKey && (
        <SolanaPayButton intent={intent} apiKey={apiKey} onPaid={onPaid} t={t} />
      )}

      {!expired && EVM_RAIL_CODES.has(intent.rail_code) && apiKey && (
        <EvmPayButton intent={intent} apiKey={apiKey} onPaid={onPaid} t={t} />
      )}

      {!expired && (
        <button
          type="button"
          onClick={() => onCancel(id)}
          disabled={cancelling}
          className="w-full flex items-center justify-center gap-1.5 text-[10px] font-mono text-zinc-500 hover:text-rose-400 border border-zinc-800 hover:border-rose-900/50 rounded py-1.5 transition-colors cursor-pointer disabled:opacity-50"
        >
          {cancelling ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
          {cancelling ? t("intents.cancelling") : t("intents.cancel")}
        </button>
      )}
    </div>
  );
}
