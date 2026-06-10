import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  User,
  Coins,
  Copy,
  Key,
  Cpu,
  Check,
  AlertTriangle,
  History,
  Lock,
  LogIn,
  HelpCircle,
  X,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n";
import { getUsage } from "../api/client";
import { BackendUsage } from "../api/types";
import IntentsPanel from "./IntentsPanel";
import BackerOptInPanel from "./BackerOptInPanel";
// SolanaProvider тянет за собой @solana/wallet-adapter — оборачиваем им только
// IntentsPanel (единственный потребитель wallet-контекста). Раньше провайдер
// висел в корне (main.tsx) и весь @solana-стек грузился на лендинге; теперь он
// часть ленивого чанка Кабинета.
import SolanaProvider from "../wallet/SolanaProvider";

export default function CabinetView() {
  const { user, apiKey, status, refresh } = useAuth();
  const { t } = useI18n();
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [usage, setUsage] = useState<BackendUsage | null>(null);
  const [loading, setLoading] = useState(false);
  const [showTokenInfo, setShowTokenInfo] = useState(false);

  const fetchUsage = useCallback(async () => {
    if (!apiKey) return;
    setLoading(true);
    try {
      const u = await getUsage(apiKey).catch(() => null);
      setUsage(u);
    } finally {
      setLoading(false);
    }
  }, [apiKey]);

  useEffect(() => {
    if (status !== "authenticated" || !apiKey) {
      setUsage(null);
      return;
    }
    void fetchUsage();
  }, [apiKey, status, fetchUsage]);

  // При успешном зачислении intent — обновляем баланс /me и статистику
  const handleIntentMatched = useCallback(() => {
    void refresh();
    void fetchUsage();
  }, [refresh, fetchUsage]);

  const triggerCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 1500);
  };

  // Гость — заглушка с CTA на login
  if (status !== "authenticated" || !user) {
    return (
      <div className="py-16 flex flex-col items-center justify-center text-center gap-4">
        <Lock className="h-10 w-10 text-zinc-700" />
        <h3 className="text-sm font-mono uppercase tracking-wider text-zinc-300">
          {t("cabinet.locked.title")}
        </h3>
        <p className="text-xs text-zinc-500 max-w-md leading-relaxed">
          {t("cabinet.locked.body")}
        </p>
        <div className="text-[10px] font-mono text-zinc-600 inline-flex items-center gap-1.5 mt-2">
          <LogIn className="h-3 w-3" />
          {t("auth.login")}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 py-6" id="cabinet-container">
      {/* 1. Account header summary */}
      <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-emerald-500/40 via-transparent to-transparent" />

        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-emerald-400">
            <User className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-sans font-bold text-white">{user.handle}</span>
              <span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded uppercase font-bold tracking-wider">
                {t("cabinet.plan")} {user.plan}
              </span>
            </div>
            <p className="text-xs text-zinc-500 font-mono mt-0.5">
              {t("cabinet.uid")} {user.user_id} · {t("cabinet.api_key_id")} {user.api_key_id}
            </p>
          </div>
        </div>

        {/* Current Balance Gauge */}
        <div className="flex items-center gap-3 bg-zinc-900/60 border border-zinc-850 p-4 rounded-lg font-mono text-center w-full md:w-auto md:min-w-[200px]">
          <Coins className="h-8 w-8 text-emerald-400 shrink-0" />
          <div className="text-left">
            <span className="text-[9px] text-zinc-500 uppercase tracking-widest block leading-none">{t("cabinet.balance.label")}</span>
            <span className="text-2xl font-black text-white block mt-1 tracking-tight">{user.credits} PJQ</span>
            <span className="text-[8px] text-zinc-500 block">{t("cabinet.balance.unit")}</span>
          </div>
          <button
            type="button"
            onClick={() => setShowTokenInfo(true)}
            title={t("cabinet.tokens.info.btn")}
            className="ml-1 text-zinc-500 hover:text-emerald-400 transition-colors cursor-pointer shrink-0 self-start"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showTokenInfo && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setShowTokenInfo(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl shadow-emerald-500/10 relative"
          >
            <button
              onClick={() => setShowTokenInfo(false)}
              aria-label={t("auth.modal.close")}
              className="absolute top-3 right-3 text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="px-6 pt-6 pb-4 border-b border-zinc-900 flex items-center gap-2">
              <Coins className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-mono font-bold tracking-wider uppercase text-zinc-100">{t("cabinet.tokens.info.title")}</h2>
            </div>
            <div className="px-6 py-5 text-xs text-zinc-300 leading-relaxed whitespace-pre-line">
              {t("cabinet.tokens.info.body")}
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* Founding Backer opt-in (Фаза 2) — только для бэкеров */}
      {user.is_backer && apiKey && (
        <BackerOptInPanel apiKey={apiKey} user={user} onSaved={refresh} />
      )}

      {/* Grid: Left payment & logs, Right API & MCP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

        {/* Left load crypto panel */}
        <div className="lg:col-span-7 space-y-6">
          <SolanaProvider>
            <IntentsPanel onMatched={handleIntentMatched} />
          </SolanaProvider>

          {/* Subscription — план + лимиты с барами */}
          <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-5 space-y-4">
            <h3 className="text-xs font-mono text-zinc-400 tracking-wider uppercase font-bold flex items-center gap-2">
              <Coins className="h-4 w-4 text-emerald-400" />
              {t("cabinet.sub.title")}
            </h3>

            <div className="flex items-baseline justify-between">
              <span className="text-sm font-bold text-white uppercase tracking-wide">{user.plan}</span>
              <span className="text-xs font-mono text-zinc-400">
                {usage && usage.plan_price_usd
                  ? `$${usage.plan_price_usd}${t("cabinet.sub.per_month")}`
                  : t("cabinet.sub.free")}
              </span>
            </div>

            {usage && (usage.daily_quota || (usage.monthly_quota ?? 0) > 0) ? (
              <div className="space-y-3">
                {usage.daily_quota ? (
                  <SubBar label={t("cabinet.sub.daily")} used={usage.used_24h ?? 0}
                          quota={usage.daily_quota} hint={t("cabinet.sub.today")} />
                ) : null}
                {(usage.monthly_quota ?? 0) > 0 ? (
                  <SubBar label={t("cabinet.sub.monthly")} used={usage.used_30d ?? 0}
                          quota={usage.monthly_quota as number} hint={t("cabinet.sub.in_30d")} />
                ) : null}
              </div>
            ) : (
              <p className="text-[11px] font-mono text-zinc-500 italic">{t("cabinet.sub.unlimited")}</p>
            )}

            {/* Read-квота (API как продукт): reads_per_day есть всегда — 100/5000/20000
                в сутки на ключ. Показываем отдельным баром, не зависит от credit-лимитов. */}
            {usage && (usage.reads_per_day ?? 0) > 0 ? (
              <SubBar label={t("cabinet.sub.reads")} used={usage.reads_used_24h ?? 0}
                      quota={usage.reads_per_day as number} hint={t("cabinet.sub.today")} />
            ) : null}
          </div>

          {/* Usage stats */}
          <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-5 space-y-4">
            <h3 className="text-xs font-mono text-zinc-400 tracking-wider uppercase font-bold flex items-center gap-2">
              <History className="h-4 w-4 text-emerald-400" />
              {t("cabinet.usage.title")}
            </h3>

            {usage ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
                <UsageCell label={t("cabinet.stat.analyses")} value={usage.total_charged ?? 0} tone="emerald" />
                <UsageCell label={t("cabinet.stat.videos")}   value={usage.distinct_videos ?? 0} tone="zinc" />
                <UsageCell label={t("cabinet.stat.in_30d")}   value={usage.used_30d ?? 0} tone="zinc" />
                <UsageCell label={t("cabinet.stat.today")}    value={usage.used_24h ?? 0} tone="emerald" />
              </div>
            ) : (
              <div className="text-zinc-500 text-[11px] italic font-mono">
                {loading ? t("cabinet.usage.loading") : t("cabinet.usage.empty")}
              </div>
            )}
          </div>
        </div>

        {/* Right API and MCP panels */}
        <div className="lg:col-span-5 space-y-6">

          {/* API Key info */}
          <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-6 space-y-4">
            <h3 className="text-xs font-mono text-zinc-300 font-bold uppercase tracking-wider flex items-center gap-2">
              <Key className="h-4 w-4 text-emerald-400" />
              {t("cabinet.key.title")}
            </h3>

            <p className="text-xs text-zinc-400 leading-relaxed font-sans">
              {t("cabinet.key.body")}
            </p>

            <div className="p-3 bg-zinc-900/40 border border-zinc-900 rounded-lg space-y-2.5">
              <div className="flex justify-between items-center text-[10px] text-zinc-500 font-mono">
                <span>{t("cabinet.key.label")}{user.api_key_id})</span>
                <span className="text-emerald-400 font-bold font-sans">{t("cabinet.plan")} {user.plan}</span>
              </div>
              <div className="flex items-center justify-between gap-2 bg-zinc-950 p-2 border border-zinc-850 rounded">
                <span className="text-zinc-350 truncate font-mono text-[10.5px] pr-4">
                  {apiKey ? `${apiKey.slice(0, 8)}••••••••••••••••${apiKey.slice(-4)}` : "—"}
                </span>
                <button
                  onClick={() => apiKey && triggerCopy(apiKey, "pkey")}
                  disabled={!apiKey}
                  className="p-1 text-zinc-400 hover:text-white transition-colors cursor-pointer disabled:opacity-30"
                >
                  {copiedText === "pkey"
                    ? <Check className="h-3.5 w-3.5 text-emerald-400" />
                    : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
              <div className="text-[10px] font-mono text-zinc-500 flex items-start gap-1.5 pt-1">
                <AlertTriangle className="h-3 w-3 text-amber-500 shrink-0 mt-[1px]" />
                <span>{t("cabinet.key.warn")}</span>
              </div>
            </div>
          </div>

          {/* MCP config */}
          <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-6 space-y-4">
            <h3 className="text-xs font-mono text-zinc-300 font-bold uppercase tracking-wider flex items-center gap-2">
              <Cpu className="h-4 w-4 text-emerald-400" />
              {t("cabinet.mcp.title")}
            </h3>

            <p className="text-xs text-zinc-400 leading-relaxed font-sans">
              {t("cabinet.mcp.body")}
            </p>

            <div className="space-y-3 font-mono text-[10px]">
              <span className="text-zinc-500 block uppercase font-bold text-[9px]">
                {t("cabinet.mcp.config")}
              </span>

              <div className="bg-zinc-950 p-3 rounded-lg border border-zinc-900 relative">
                <button
                  onClick={() => apiKey && triggerCopy(buildMcpConfig(apiKey), "mcp")}
                  disabled={!apiKey}
                  className="absolute top-2 right-2 p-1 text-zinc-600 hover:text-zinc-300 cursor-pointer disabled:opacity-30"
                  title={t("common.copy")}
                >
                  {copiedText === "mcp"
                    ? <Check className="h-3 w-3 text-emerald-400" />
                    : <Copy className="h-3 w-3" />}
                </button>
                <pre className="text-zinc-400 overflow-x-auto text-[9.5px]">
{apiKey ? buildMcpConfig(maskKey(apiKey)) : t("cabinet.mcp.signin")}
                </pre>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}

interface UsageCellProps {
  label: string;
  value: number;
  tone: "emerald" | "amber" | "rose" | "zinc";
  suffix?: string;
}
function UsageCell({ label, value, tone, suffix }: UsageCellProps) {
  const toneClass = {
    emerald: "text-emerald-400 border-emerald-900/40",
    amber: "text-amber-400 border-amber-900/40",
    rose: "text-rose-400 border-rose-900/40",
    zinc: "text-zinc-300 border-zinc-800",
  }[tone];
  return (
    <div className={`bg-zinc-900/40 border ${toneClass} rounded-lg p-3 text-center`}>
      <div className="text-[9px] uppercase tracking-widest text-zinc-500">{label}</div>
      <div className={`text-xl font-black mt-1 ${toneClass.split(" ")[0]}`}>
        {value}{suffix ? <span className="text-[10px] ml-1">{suffix}</span> : null}
      </div>
    </div>
  );
}

interface SubBarProps {
  label: string;
  used: number;
  quota: number;
  hint: string;
}
function SubBar({ label, used, quota, hint }: SubBarProps) {
  const pct = quota > 0 ? Math.min(100, Math.round((used / quota) * 100)) : 0;
  const full = used >= quota;
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-baseline text-[10px] font-mono">
        <span className="text-zinc-400 uppercase tracking-wider">{label}</span>
        <span className={full ? "text-amber-400" : "text-zinc-300"}>
          {used} / {quota} <span className="text-zinc-600">{hint}</span>
        </span>
      </div>
      <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden border border-zinc-850">
        <div
          className={`h-full transition-all duration-500 ${full ? "bg-amber-500" : "bg-emerald-500"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// Видимый сниппет маскирует ключ (стримы/демо/скриншеры); кнопка copy кладёт
// в буфер конфиг с ПОЛНЫМ ключом — маска только на экране.
function maskKey(k: string): string {
  return k.length > 12 ? `${k.slice(0, 8)}••••${k.slice(-4)}` : k;
}

function buildMcpConfig(apiKey: string): string {
  // mcp-remote — стандартный stdio→HTTP мост (есть в npm, ставится npx'ом).
  // Заголовок через env (Authorization:${PJQ_AUTH}) — документированный
  // обход бага mcp-remote с пробелами в args на Windows.
  return `{
  "mcpServers": {
    "pjq": {
      "command": "npx",
      "args": [
        "-y", "mcp-remote",
        "https://pjq.life/mcp/",
        "--header", "Authorization:\${PJQ_AUTH}"
      ],
      "env": { "PJQ_AUTH": "Bearer ${apiKey}" }
    }
  }
}`;
}
