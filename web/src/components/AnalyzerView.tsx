import { useState, FormEvent } from "react";
import {
  Activity,
  Sparkles,
  Trash2,
  Database,
  Zap,
  Globe,
  FlaskConical,
  AlertTriangle,
} from "lucide-react";
import { AnalysisResult, DomainCode, analysisKey } from "../types";
import { moodNetCI } from "../api/mappers";
import { DOMAINS, COMMENT_PRESETS } from "../data";
import { useI18n } from "../i18n";
import LiveClassifyPanel from "./LiveClassifyPanel";
import BriefSummaryBlock from "./BriefSummaryBlock";
import ShareMenu from "./ShareMenu";

interface AnalyzerViewProps {
  history: AnalysisResult[];
  activeAnalysis: AnalysisResult | null;
  onSelectAnalysis: (item: AnalysisResult) => void;
  onAddAnalysis: (item: AnalysisResult) => void;
  onDeleteAnalysis: (id: string) => void;
}

export default function AnalyzerView({
  history,
  activeAnalysis,
  onSelectAnalysis,
  onAddAnalysis,
  onDeleteAnalysis,
}: AnalyzerViewProps) {
  const { t } = useI18n();

  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [domain, setDomain] = useState<DomainCode>("unassigned");
  const [sourceTier, setSourceTier] = useState<"official" | "semi_official" | "independent">("independent");
  const [rawComments, setRawComments] = useState("");

  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeQuoteTab, setActiveQuoteTab] = useState<string>("SUP");

  const [compareIdA, setCompareIdA] = useState<string>("");
  const [compareIdB, setCompareIdB] = useState<string>("");
  const [showCompareMode, setShowCompareMode] = useState(false);

  const loadingStepCount = 6;

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !rawComments.trim()) {
      setErrorMsg(t("analyzer.demo.err.fields"));
      return;
    }

    setErrorMsg(null);
    setLoading(true);
    setLoadingStep(0);

    const interval = setInterval(() => {
      setLoadingStep((prev) => Math.min(prev + 1, loadingStepCount - 1));
    }, 600);

    await new Promise((r) => setTimeout(r, loadingStepCount * 600));
    clearInterval(interval);

    const lines = rawComments
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const sampleSize = Math.max(lines.length, 1);

    const distribution: Record<string, number> = {
      SUP: 0.24, AGA: 0.07, NEU: 0.12, THIN: 0.38,
      OFF: 0.07, SUS: 0.10, AGN: 0.02,
    };
    const categories: AnalysisResult["categories"] = {};
    for (const [code, frac] of Object.entries(distribution)) {
      const count = Math.round(frac * sampleSize);
      categories[code] = { count, percentage: Math.round(frac * 100), label: t(`cat.${code}.short`) };
    }

    const opinionPoolSize =
      (categories.SUP?.count ?? 0) + (categories.AGA?.count ?? 0) + (categories.NEU?.count ?? 0);
    const moodNet =
      ((categories.SUP?.count ?? 0) - (categories.AGA?.count ?? 0)) /
      Math.max(opinionPoolSize, 1);
    const inorganicRatio =
      ((categories.SUS?.count ?? 0) + (categories.AGN?.count ?? 0)) / sampleSize;
    const signalNoiseRatio = opinionPoolSize / sampleSize;

    const quotes: Record<string, string[]> = {};
    const stanceOrder = ["SUP", "AGA", "NEU", "THIN", "OFF", "SUS", "AGN"];
    for (const code of stanceOrder) quotes[code] = [];
    const exemplarPick = lines.slice(0, 14);
    for (let i = 0; i < exemplarPick.length; i++) {
      const code = stanceOrder[i % stanceOrder.length];
      quotes[code].push(exemplarPick[i]);
    }

    const item: AnalysisResult = {
      id: `case-sim-${Date.now()}`,
      title,
      source: source || t("analyzer.demo.mock_source"),
      domain,
      sourceTier,
      sampleSize,
      moodNet,
      moodCI: moodNetCI(
        categories.SUP?.percentage ?? 0,
        categories.AGA?.percentage ?? 0,
        categories.NEU?.percentage ?? 0,
        sampleSize,
      ),
      opinionPoolSize,
      signalNoiseRatio,
      inorganicRatio,
      categories,
      quotes,
      analyzedAt: new Date().toLocaleString(undefined, {
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit",
      }),
    };

    onAddAnalysis(item);
    setTitle("");
    setSource("");
    setRawComments("");
    setLoading(false);
  };

  const loadPresetIntoInputs = (idx: number) => {
    const p = COMMENT_PRESETS[idx];
    setTitle(p.title);
    setSource(p.source);
    setDomain(p.domain as DomainCode);
    setSourceTier(p.sourceTier as "official" | "semi_official" | "independent");
    setRawComments(p.comments);
    setErrorMsg(null);
  };

  const getMoodLevelMeta = (score: number) => {
    if (score >= 0.6)  return { key: "analyzer.mood.level.0", color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20" };
    if (score >= 0.1)  return { key: "analyzer.mood.level.1", color: "text-teal-400",    bg: "bg-teal-500/10",    border: "border-teal-500/20" };
    if (score >= -0.1) return { key: "analyzer.mood.level.2", color: "text-zinc-400",    bg: "bg-zinc-800/40",    border: "border-zinc-700/30" };
    if (score >= -0.6) return { key: "analyzer.mood.level.3", color: "text-amber-400",   bg: "bg-amber-500/10",   border: "border-amber-500/20" };
    return                    { key: "analyzer.mood.level.4", color: "text-rose-400",    bg: "bg-rose-500/10",    border: "border-rose-500/20" };
  };

  const categoryOrder = ["SUP", "AGA", "NEU", "THIN", "OFF", "SUS", "AGN"];
  const categoryColor: Record<string, { color: string; hover: string }> = {
    SUP:  { color: "bg-emerald-500",   hover: "hover:bg-emerald-400" },
    AGA:  { color: "bg-rose-500",      hover: "hover:bg-rose-400" },
    NEU:  { color: "bg-zinc-400",      hover: "hover:bg-zinc-300" },
    THIN: { color: "bg-yellow-600/60", hover: "hover:bg-yellow-500/50" },
    OFF:  { color: "bg-blue-600/50",   hover: "hover:bg-blue-500/55" },
    SUS:  { color: "bg-purple-700",    hover: "hover:bg-purple-600" },
    AGN:  { color: "bg-indigo-650",    hover: "hover:bg-indigo-500" },
  };

  const selectedCompareRunA = history.find(h => analysisKey(h) === compareIdA);
  const selectedCompareRunB = history.find(h => analysisKey(h) === compareIdB);

  return (
    <div className="space-y-10 py-6" id="analyzer-container">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

        {/* LEFT COLUMN */}
        <div className="lg:col-span-5 space-y-6">

          <LiveClassifyPanel onClassified={onAddAnalysis} />

          {/* Demo Form Card */}
          <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-6 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-amber-500/40 via-amber-500/20 to-transparent" />

            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-amber-400" />
                <h2 className="text-sm font-mono text-zinc-200 tracking-wider uppercase font-bold">{t("analyzer.demo.title")}</h2>
              </div>
              <span className="text-[10px] font-mono text-amber-400/70 border border-amber-500/30 px-1.5 py-0.5 rounded bg-amber-500/5 uppercase tracking-widest">{t("analyzer.demo.tag")}</span>
            </div>

            <div className="bg-zinc-900/40 border border-zinc-850 p-3 rounded-lg space-y-2 mb-5">
              <span className="text-[10px] font-mono text-zinc-500 tracking-wider block uppercase">{t("analyzer.demo.presets")}</span>
              <div className="flex flex-wrap gap-2">
                {[0, 1, 2].map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => loadPresetIntoInputs(idx)}
                    className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-[10px] font-mono text-zinc-300 hover:text-white rounded transition-all cursor-pointer"
                  >
                    {t(`analyzer.demo.preset.${idx}`)}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleAnalyze} className="space-y-4 font-sans text-xs">
              <div className="space-y-1">
                <label className="text-zinc-400 font-medium block">{t("analyzer.demo.title.label")}</label>
                <input
                  type="text"
                  required
                  placeholder={t("analyzer.demo.title.ph")}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-2 text-white font-sans text-xs focus:outline-none focus:border-emerald-500/50 transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium block">{t("analyzer.demo.source.label")}</label>
                  <input
                    type="text"
                    placeholder={t("analyzer.demo.source.ph")}
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-2 text-white focus:outline-none focus:border-emerald-500/50 transition-colors"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium block">{t("analyzer.demo.tier.label")}</label>
                  <select
                    value={sourceTier}
                    onChange={(e) => setSourceTier(e.target.value as "official" | "semi_official" | "independent")}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded pl-2.5 pr-8 py-2 text-white focus:outline-none focus:border-emerald-500/50 transition-colors"
                  >
                    <option value="official">{t("analyzer.demo.tier.official")}</option>
                    <option value="semi_official">{t("analyzer.demo.tier.semi_official")}</option>
                    <option value="independent">{t("analyzer.demo.tier.independent")}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-zinc-400 font-medium block">{t("analyzer.demo.domain.label")}</label>
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value as DomainCode)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded pl-2.5 pr-8 py-2 text-white focus:outline-none focus:border-emerald-500/50 transition-colors"
                >
                  {DOMAINS.map((dom) => (
                    <option key={dom.code} value={dom.code}>
                      [{dom.code}] {t(`domain.${dom.code}.label`)} ({t(`domain.${dom.code}.short`).split(",")[0]})
                    </option>
                  ))}
                  <option value="unassigned">{t("analyzer.demo.domain.gen")}</option>
                </select>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-zinc-400 font-medium">{t("analyzer.demo.comments.label")}</label>
                  <span className="text-[10px] font-mono text-zinc-500">{t("analyzer.demo.comments.hint")}</span>
                </div>
                <textarea
                  required
                  rows={6}
                  value={rawComments}
                  onChange={(e) => setRawComments(e.target.value)}
                  placeholder={t("analyzer.demo.comments.ph")}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-500/50 transition-colors"
                />
              </div>

              <div className="border border-amber-900/30 bg-amber-950/10 p-3 rounded-lg flex items-start gap-2 text-[10.5px] font-mono text-amber-200/80 leading-relaxed">
                <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-[1px]" />
                <span>{t("analyzer.demo.note")}</span>
              </div>

              {errorMsg && (
                <div className="p-3 bg-rose-950/40 text-rose-400 rounded border border-rose-800/40 text-[11px] leading-relaxed font-mono">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 font-semibold rounded transition-all duration-200 flex items-center justify-center gap-2 text-xs cursor-pointer"
              >
                <Zap className="h-4 w-4" />
                <span>{t("analyzer.demo.submit")}</span>
              </button>
            </form>
          </div>

          {/* History / Case Repository list */}
          <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-5 space-y-3">
            <h3 className="text-xs font-mono text-zinc-400 tracking-wider uppercase font-bold flex items-center gap-2">
              <Database className="h-4 w-4 text-emerald-400" />
              {t("analyzer.archive.title")} ({history.length})
            </h3>

            <div className="divide-y divide-zinc-900 max-h-[280px] overflow-y-auto pr-1 space-y-1">
              {history.map((item) => {
                const itemKey = analysisKey(item);
                const isActive = !!activeAnalysis && analysisKey(activeAnalysis) === itemKey;
                const isReal = item.id.startsWith("case-real");
                const isPre = !item.id.startsWith("case-real") && !item.id.startsWith("case-sim");
                return (
                  <div
                    key={itemKey}
                    className={`p-3 rounded-lg text-xs flex items-center justify-between cursor-pointer group transition-all duration-150 ${
                      isActive
                        ? "bg-zinc-800/60 border border-zinc-700/60"
                        : "hover:bg-zinc-900/50 border border-transparent"
                    }`}
                    onClick={() => onSelectAnalysis(item)}
                  >
                    <div className="space-y-1 max-w-[85%]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[9px] font-mono text-emerald-400 uppercase tracking-widest bg-emerald-500/10 px-1 py-[1px] rounded leading-none">
                          {item.domain}
                        </span>
                        {isReal && (
                          <span className="text-[8px] font-mono text-purple-400 uppercase tracking-widest bg-purple-500/10 px-1 py-[1px] rounded leading-none">
                            {t("analyzer.archive.real")}
                          </span>
                        )}
                        {isPre && (
                          <span className="text-[8px] font-mono text-blue-400 uppercase tracking-widest bg-blue-500/10 px-1 py-[1px] rounded leading-none font-bold">
                            {t("analyzer.archive.pilot")}
                          </span>
                        )}
                        {item.mode && (
                          <span className="text-[8px] font-mono text-sky-300 uppercase tracking-widest bg-sky-500/10 border border-sky-500/20 px-1 py-[1px] rounded leading-none">
                            {t(`classify.mode.${item.mode}.name`)}
                          </span>
                        )}
                      </div>
                      <h4 className="font-semibold text-zinc-200 truncate group-hover:text-emerald-400 transition-colors">
                        {item.title}
                      </h4>
                      <p className="text-[10px] text-zinc-500 truncate">{item.source || t("analyzer.archive.anonymous")}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`font-mono font-bold ${item.moodNet < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                        {item.moodNet < 0 ? "" : "+"}{item.moodNet.toFixed(2)}
                      </span>
                      {history.length > 3 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteAnalysis(itemKey);
                          }}
                          className="text-zinc-600 hover:text-rose-400 p-1 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* LOADING SCREEN */}
        {loading && (
          <div className="lg:col-span-7 bg-zinc-950 border border-zinc-900 p-8 sm:p-12 rounded-xl text-center flex flex-col items-center justify-center space-y-6 h-[600px] relative">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl" />

            <Activity className="h-16 w-16 text-emerald-400 animate-pulse" />

            <div className="space-y-2">
              <h3 className="font-sans font-bold text-white text-lg">{t("analyzer.loading.title")}</h3>
              <p className="text-xs font-mono text-emerald-400 max-w-md mx-auto h-8 tracking-wider uppercase">
                {t(`analyzer.loading.step.${loadingStep}`)}
              </p>
            </div>

            <div className="w-64 h-1 bg-zinc-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${((loadingStep + 1) / loadingStepCount) * 100}%` }}
              />
            </div>

            <span className="text-[10px] text-zinc-500 font-mono tracking-widest uppercase">
              {t("analyzer.loading.footer")}
            </span>
          </div>
        )}

        {/* RIGHT COLUMN: Dashboard / Analysis Details */}
        {!loading && activeAnalysis && (
          <div className="lg:col-span-7 space-y-6" id="dashboard-verdict">

            {/* Verdict Meta Header */}
            <div className="bg-zinc-950 border border-zinc-900 p-6 rounded-xl space-y-3 relative">
              <div className="absolute top-0 right-0 p-4 shrink-0 flex items-center gap-3">
                <span className="font-mono text-[10px] text-zinc-500 hidden sm:inline">{activeAnalysis.analyzedAt}</span>
                <ShareMenu
                  align="right"
                  url={/^[A-Za-z0-9_-]{11}$/.test(activeAnalysis.id)
                    ? `${window.location.origin}/v/${activeAnalysis.id}${activeAnalysis.mode ? `?mode=${activeAnalysis.mode}` : ""}`
                    : undefined}
                  text={`PJQ — «${activeAnalysis.title}»: ${t("share.mood")} ${activeAnalysis.moodNet >= 0 ? "+" : ""}${activeAnalysis.moodNet.toFixed(2)}, ${activeAnalysis.sampleSize} ${t("analyzer.verdict.sample.unit")}`}
                />
              </div>

              <div className="space-y-1 max-w-[80%]">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-mono text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded bg-emerald-500/10 uppercase tracking-widest">
                    {t("analyzer.verdict.domain")} {activeAnalysis.domain}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400 border border-zinc-800 px-2 py-0.5 rounded bg-zinc-900/40 uppercase">
                    {t("analyzer.verdict.source")} {activeAnalysis.sourceTier}
                  </span>
                  <BriefSummaryBlock
                    externalId={activeAnalysis.id}
                    key={activeAnalysis.id}
                    controversy={
                      2 * Math.min(
                        activeAnalysis.categories.SUP?.percentage ?? 0,
                        activeAnalysis.categories.AGA?.percentage ?? 0,
                      ) / 100
                    }
                  />
                </div>

                <h2 className="text-lg sm:text-xl font-sans font-extrabold text-white tracking-tight leading-tight">
                  {activeAnalysis.title}
                </h2>

                <p className="text-xs text-zinc-400 font-sans">
                  {t("common.author")} <span className="text-zinc-200 font-medium">{activeAnalysis.source}</span>
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-zinc-900 font-mono text-[10px] text-zinc-400">
                <div>
                  <span className="text-zinc-500 block">{t("analyzer.verdict.sample")}</span>
                  <span className="text-zinc-200 font-bold">{activeAnalysis.sampleSize} {t("analyzer.verdict.sample.unit")}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">{t("analyzer.verdict.pool")}</span>
                  <span className="text-emerald-400 font-bold">{activeAnalysis.opinionPoolSize} {t("analyzer.verdict.pool.unit")}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">{t("analyzer.verdict.snr")}</span>
                  <span className="text-zinc-200 font-semibold">{Math.round(activeAnalysis.signalNoiseRatio * 100)}% {t("analyzer.verdict.snr.unit")}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">{t("analyzer.verdict.bots")}</span>
                  <span className={`font-semibold ${activeAnalysis.inorganicRatio > 0.15 ? "text-amber-400" : "text-zinc-400"}`}>
                    {Math.round(activeAnalysis.inorganicRatio * 100)}% {t("analyzer.verdict.bots.unit")}
                  </span>
                </div>
              </div>
            </div>

            {/* Low-signal warning — когда шум (THIN+OFF+SUS+AGN) забивает пул мнений,
                opinion-метрики опираются на тонкую базу. Порог: >50% шума. */}
            {(1 - activeAnalysis.signalNoiseRatio) > 0.5 && (
              <div className="bg-amber-950/30 border border-amber-900/40 rounded-xl p-3 flex items-start gap-2 text-[11px] font-mono text-amber-300 leading-relaxed">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-[1px]" />
                <span>
                  <span className="font-bold uppercase tracking-wider">{t("analyzer.lowsignal.title")}</span>{" "}
                  {Math.round((1 - activeAnalysis.signalNoiseRatio) * 100)}% {t("analyzer.lowsignal.body")}
                </span>
              </div>
            )}

            {/* Seismograph Index */}
            <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-5 text-center flex flex-col items-center justify-center space-y-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">{t("analyzer.mood.title")}</span>
                  <div className="flex items-baseline justify-center gap-1">
                    <span className={`text-4xl sm:text-5xl font-mono font-black ${activeAnalysis.moodNet < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                      {activeAnalysis.moodNet < 0 ? "" : "+"}{activeAnalysis.moodNet.toFixed(2)}
                    </span>
                    {(activeAnalysis.moodCI ?? 0) > 0 && (
                      <span
                        className="text-sm font-mono text-zinc-500"
                        title={t("analyzer.mood.ci.hint")}
                      >
                        ±{(activeAnalysis.moodCI ?? 0).toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>

                <div className={`px-2.5 py-1 text-[10px] font-mono rounded font-bold uppercase tracking-wider ${getMoodLevelMeta(activeAnalysis.moodNet).bg} ${getMoodLevelMeta(activeAnalysis.moodNet).color} border ${getMoodLevelMeta(activeAnalysis.moodNet).border}`}>
                  {t(getMoodLevelMeta(activeAnalysis.moodNet).key)}
                </div>

                <p className="text-[10px] text-zinc-500 font-sans max-w-[180px] leading-relaxed">
                  {t("analyzer.mood.subtitle")}
                </p>
              </div>

              <div className="md:col-span-7 space-y-4">
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">{t("analyzer.mood.scale")}</span>

                <div className="relative pt-4 pb-2">
                  <div className="h-2 w-full bg-zinc-900 rounded-full border border-zinc-800 flex overflow-hidden">
                    <div className="w-1/2 h-full bg-gradient-to-r from-rose-500/40 via-amber-500/20 to-transparent" />
                    <div className="w-1/2 h-full bg-gradient-to-r from-transparent via-teal-500/20 to-emerald-500/40" />
                  </div>

                  <div
                    className="absolute top-1.5 h-6 w-[2px] bg-white shadow-xl shadow-white/80 flex items-center justify-center transition-all duration-500"
                    style={{ left: `${((activeAnalysis.moodNet + 1) / 2) * 100}%` }}
                  >
                    <div className="absolute -top-1 w-2 h-2 rounded-full bg-white ring-4 ring-emerald-500/20" />
                    <span className="absolute -bottom-5 text-[8.5px] font-mono font-bold bg-zinc-800 text-white px-1 rounded transform -translate-x-1/2 border border-zinc-700">
                      {activeAnalysis.moodNet.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex justify-between text-[8px] font-mono text-zinc-600 mt-2">
                    <span>{t("analyzer.mood.t.reject")}</span>
                    <span className="hidden min-[420px]:inline">{t("analyzer.mood.t.critic")}</span>
                    <span>{t("analyzer.mood.t.calm")}</span>
                    <span className="hidden min-[420px]:inline">{t("analyzer.mood.t.agree")}</span>
                    <span>{t("analyzer.mood.t.approve")}</span>
                  </div>
                </div>

                <div className="bg-zinc-900/30 p-2.5 rounded-lg border border-zinc-900/50">
                  <span className="text-[8px] font-mono text-zinc-600 tracking-wider block uppercase mb-1">{t("analyzer.mood.pulse")}</span>
                  <svg className="w-full h-12 stroke-emerald-500/40 fill-none" viewBox="0 0 400 60">
                    <path
                      d={`M 0 30 Q 30 30 40 ${30 + activeAnalysis.moodNet * 15} T 80 30 T 120 30 T 160 ${30 - activeAnalysis.moodNet * 22} T 200 30 T 240 30 T 280 ${30 + activeAnalysis.moodNet * 28} T 320 30 T 360 30 T 400 30`}
                      strokeWidth="1.5"
                    />
                    <line x1="0" y1="30" x2="400" y2="30" stroke="#1f2937" strokeLinecap="round" strokeDasharray="3 3" />
                  </svg>
                </div>
              </div>
            </div>

            {/* 7-Category Stacked Bar */}
            <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">{t("analyzer.spectrum.title")}</span>
                <span className="text-[9px] font-mono text-zinc-500 italic block">{t("analyzer.spectrum.hint")}</span>
              </div>

              <div className="h-5 w-full rounded-full overflow-hidden flex border border-zinc-900 shadow-inner">
                {categoryOrder.map((code) => {
                  const val = activeAnalysis.categories[code];
                  if (!val || val.count === 0) return null;
                  return (
                    <div
                      key={code}
                      role="button"
                      onClick={() => setActiveQuoteTab(code)}
                      className={`h-full ${categoryColor[code].color} ${categoryColor[code].hover} cursor-pointer transition-all duration-150 relative group`}
                      style={{ width: `${val.percentage}%` }}
                      title={`${t(`cat.${code}.short`)}: ${val.count} (${val.percentage}%)`}
                    >
                      {val.percentage > 6 && (
                        <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono font-extrabold text-zinc-950 truncate select-none">
                          {code}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {categoryOrder.map((code) => {
                  const val = activeAnalysis.categories[code];
                  const inOpinion = ["SUP", "AGA", "NEU"].includes(code);
                  if (!val) return null;
                  return (
                    <div
                      key={code}
                      onClick={() => setActiveQuoteTab(code)}
                      className={`p-2.5 rounded border text-left cursor-pointer transition-all ${
                        activeQuoteTab === code
                          ? "bg-zinc-800 border-zinc-650"
                          : "bg-zinc-900/40 border-zinc-900 hover:border-zinc-800"
                      }`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[10px] font-mono text-zinc-300 font-bold flex items-center gap-1">
                          <span className={`w-2 h-2 rounded ${categoryColor[code].color}`} />
                          {code}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-500">
                          {inOpinion ? t("analyzer.spectrum.pool") : t("analyzer.spectrum.noise")}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-white font-sans">{val.percentage}%</div>
                      <div className="text-[8.5px] text-zinc-500 font-medium truncate">{t(`cat.${code}.short`)}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Opinion Pool Donut + Quality gauges */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">

              <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-5 space-y-4">
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">{t("analyzer.pool.title")}</span>

                <div className="flex items-center gap-6 justify-center py-2">
                  <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                      <circle cx="18" cy="18" r="15.915" fill="none" stroke="#18181b" strokeWidth="3" />
                      {(() => {
                        const supVal = activeAnalysis.categories.SUP?.count || 0;
                        const agaVal = activeAnalysis.categories.AGA?.count || 0;
                        const neuVal = activeAnalysis.categories.NEU?.count || 0;
                        const total = supVal + agaVal + neuVal || 1;
                        const supPct = (supVal / total) * 100;
                        const agaPct = (agaVal / total) * 100;
                        const neuPct = (neuVal / total) * 100;
                        return (
                          <>
                            <circle cx="18" cy="18" r="15.915" fill="none" stroke="#10b981" strokeWidth="4"
                              strokeDasharray={`${supPct} ${100 - supPct}`} strokeDashoffset={0} />
                            <circle cx="18" cy="18" r="15.915" fill="none" stroke="#f43f5e" strokeWidth="4"
                              strokeDasharray={`${agaPct} ${100 - agaPct}`} strokeDashoffset={-supPct} />
                            <circle cx="18" cy="18" r="15.915" fill="none" stroke="#a1a1aa" strokeWidth="4"
                              strokeDasharray={`${neuPct} ${100 - neuPct}`} strokeDashoffset={-(supPct + agaPct)} />
                          </>
                        );
                      })()}
                    </svg>

                    <div className="absolute flex flex-col items-center">
                      <span className="text-xs font-mono font-bold text-white">{activeAnalysis.opinionPoolSize}</span>
                      <span className="text-[7.5px] font-mono text-zinc-500 uppercase">{t("analyzer.pool.gauge.label")}</span>
                    </div>
                  </div>

                  <div className="space-y-2 font-mono text-[9px] text-zinc-400 w-full">
                    {["SUP", "AGA", "NEU"].map((code) => {
                      const count = activeAnalysis.categories[code]?.count || 0;
                      const ratio = activeAnalysis.opinionPoolSize > 0
                        ? Math.round((count / activeAnalysis.opinionPoolSize) * 100)
                        : 0;
                      return (
                        <div key={code} className="flex justify-between items-center">
                          <span className="flex items-center gap-1.5 font-semibold text-zinc-300">
                            <span className={`w-1.5 h-1.5 rounded ${categoryColor[code].color}`} />
                            {code}
                          </span>
                          <span>{count} {t("analyzer.pool.unit")} ({ratio}%)</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <p className="text-[10px] text-zinc-500 font-sans leading-relaxed">
                  {t("analyzer.pool.body")}
                </p>
              </div>

              <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-5 space-y-3">
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">{t("analyzer.quality.title")}</span>

                <div className="space-y-4 pt-1 text-[10px]">
                  <div className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span className="font-semibold text-zinc-300">{t("analyzer.quality.signal")}</span>
                      <span className="font-mono text-emerald-400 font-bold">{Math.round(activeAnalysis.signalNoiseRatio * 100)}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: `${activeAnalysis.signalNoiseRatio * 100}%` }} />
                    </div>
                    <p className="text-[8.5px] text-zinc-500 font-sans">{t("analyzer.quality.signal.note")}</p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span className="font-semibold text-zinc-300">{t("analyzer.quality.noise")}</span>
                      <span className={`font-mono font-bold ${activeAnalysis.inorganicRatio > 0.15 ? "text-amber-400" : "text-zinc-500"}`}>{Math.round(activeAnalysis.inorganicRatio * 100)}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden">
                      <div className={`h-full ${activeAnalysis.inorganicRatio > 0.15 ? "bg-amber-500" : "bg-zinc-500"}`} style={{ width: `${activeAnalysis.inorganicRatio * 100}%` }} />
                    </div>
                    <p className="text-[8.5px] text-zinc-500 font-sans">{t("analyzer.quality.noise.note")}</p>
                  </div>
                </div>
              </div>

            </div>

            {/* Illustrative Quotes Section */}
            <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-900 pb-2 flex-wrap gap-2">
                <h3 className="text-xs font-mono text-zinc-400 uppercase tracking-wider font-bold">
                  {t("analyzer.quotes.title")} [{activeQuoteTab}]
                </h3>
                <div className="flex flex-wrap gap-1">
                  {categoryOrder.map((code) => {
                    const count = activeAnalysis.categories[code]?.count || 0;
                    if (count === 0) return null;
                    return (
                      <button
                        key={code}
                        onClick={() => setActiveQuoteTab(code)}
                        className={`px-2 py-0.5 text-[10px] font-mono rounded cursor-pointer transition-all ${
                          activeQuoteTab === code
                            ? "bg-zinc-800 text-white border border-zinc-700"
                            : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900"
                        }`}
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                {activeAnalysis.quotes[activeQuoteTab] && activeAnalysis.quotes[activeQuoteTab].length > 0 ? (
                  activeAnalysis.quotes[activeQuoteTab].map((q, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 bg-zinc-900/30 border border-zinc-850 rounded-lg text-xs leading-relaxed font-sans text-zinc-300 relative"
                    >
                      <div className="absolute top-2 right-3 font-mono text-[9px] text-emerald-500/34 lowercase select-none">
                        {t("analyzer.quotes.sample")} 0{idx + 1}
                      </div>
                      <span className="text-emerald-500 mr-2">“</span>
                      {q}
                      <span className="text-emerald-500 ml-1">”</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-zinc-500 font-mono italic">{t("analyzer.quotes.empty")}</p>
                )}
              </div>
            </div>

            {/* COMPARE WIDGET DRAWER */}
            <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-5 space-y-4">
              <div
                className="flex items-center justify-between cursor-pointer"
                onClick={() => setShowCompareMode(!showCompareMode)}
              >
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-emerald-400" />
                  <h3 className="text-xs font-mono text-zinc-400 uppercase tracking-wider font-bold">
                    {t("analyzer.compare.title")}
                  </h3>
                </div>
                <span className="text-xs font-mono text-zinc-500 hover:text-white transition-colors">
                  {showCompareMode ? t("analyzer.compare.collapse") : t("analyzer.compare.expand")}
                </span>
              </div>

              {showCompareMode && (
                <div className="space-y-4 pt-2 border-t border-zinc-900">
                  <p className="text-[11px] text-zinc-500 font-sans leading-relaxed">
                    {t("analyzer.compare.body")}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-zinc-500 uppercase block">{t("analyzer.compare.case.a")}</label>
                      <select
                        value={compareIdA}
                        onChange={(e) => setCompareIdA(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none"
                      >
                        <option value="">{t("analyzer.compare.pick.a")}</option>
                        {history.map(h => (
                          <option key={analysisKey(h)} value={analysisKey(h)}>
                            {h.title.substring(0, 44)}{h.mode ? ` · ${h.mode}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-zinc-500 uppercase block">{t("analyzer.compare.case.b")}</label>
                      <select
                        value={compareIdB}
                        onChange={(e) => setCompareIdB(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none"
                      >
                        <option value="">{t("analyzer.compare.pick.b")}</option>
                        {history.map(h => (
                          <option key={analysisKey(h)} value={analysisKey(h)}>
                            {h.title.substring(0, 44)}{h.mode ? ` · ${h.mode}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {selectedCompareRunA && selectedCompareRunB && (
                    <div className="border border-zinc-900 bg-zinc-900/10 rounded-lg p-3 text-xs space-y-3 font-mono">
                      <div className="grid grid-cols-3 border-b border-zinc-900 pb-2 text-[10px] text-zinc-500 font-bold uppercase">
                        <div>{t("analyzer.compare.col.metric")}</div>
                        <div className="text-emerald-400 font-semibold truncate">{t("analyzer.compare.col.a")} {selectedCompareRunA.domain}</div>
                        <div className="text-teal-400 font-semibold truncate">{t("analyzer.compare.col.b")} {selectedCompareRunB.domain}</div>
                      </div>

                      <div className="grid grid-cols-3 py-1 text-zinc-400">
                        <div className="text-zinc-500 font-sans">{t("analyzer.compare.row.topic")}</div>
                        <div>{selectedCompareRunA.domain}</div>
                        <div>{selectedCompareRunB.domain}</div>
                      </div>

                      <div className="grid grid-cols-3 py-1">
                        <div className="text-zinc-500 font-sans">{t("analyzer.compare.row.mood")}</div>
                        <div className={`font-bold ${selectedCompareRunA.moodNet < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                          {selectedCompareRunA.moodNet < 0 ? "" : "+"}{selectedCompareRunA.moodNet.toFixed(2)}
                        </div>
                        <div className={`font-bold ${selectedCompareRunB.moodNet < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                          {selectedCompareRunB.moodNet < 0 ? "" : "+"}{selectedCompareRunB.moodNet.toFixed(2)}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 py-1 text-zinc-400">
                        <div className="text-zinc-500 font-sans">{t("analyzer.compare.row.sample")}</div>
                        <div>{selectedCompareRunA.sampleSize} {t("analyzer.compare.row.sample.unit")}</div>
                        <div>{selectedCompareRunB.sampleSize} {t("analyzer.compare.row.sample.unit")}</div>
                      </div>

                      <div className="grid grid-cols-3 py-1 text-zinc-400">
                        <div className="text-zinc-500 font-sans">{t("analyzer.compare.row.signal")}</div>
                        <div>{Math.round(selectedCompareRunA.signalNoiseRatio * 100)}%</div>
                        <div>{Math.round(selectedCompareRunB.signalNoiseRatio * 100)}%</div>
                      </div>

                      <div className="grid grid-cols-3 py-1">
                        <div className="text-zinc-500 font-sans">{t("analyzer.compare.row.spam")}</div>
                        <div className={selectedCompareRunA.inorganicRatio > 0.15 ? "text-amber-400" : "text-zinc-400"}>
                          {Math.round(selectedCompareRunA.inorganicRatio * 100)}%
                        </div>
                        <div className={selectedCompareRunB.inorganicRatio > 0.15 ? "text-amber-400" : "text-zinc-400"}>
                          {Math.round(selectedCompareRunB.inorganicRatio * 100)}%
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
