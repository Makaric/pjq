import {
  Activity,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { useI18n } from "../i18n";
import { AnalysisResult } from "../types";
import { BackendGlobalStats } from "../api/types";

interface LandingViewProps {
  onStart: () => void;
  featured: AnalysisResult[];
  stats: BackendGlobalStats | null;
  onSelectFeatured: (item: AnalysisResult) => void;
}

export default function LandingView({
  onStart,
  featured,
  stats,
  onSelectFeatured,
}: LandingViewProps) {
  const { t } = useI18n();

  const categoriesLeft = [
    { code: "SUP", bg: "bg-emerald-950/40 text-emerald-400 border-emerald-800/60" },
    { code: "AGA", bg: "bg-red-950/40 text-red-400 border-red-800/60" },
    { code: "NEU", bg: "bg-zinc-800/50 text-zinc-300 border-zinc-750" },
  ];

  const categoriesRight = [
    { code: "THIN", bg: "bg-amber-950/30 text-amber-500 border-amber-800/40" },
    { code: "OFF",  bg: "bg-blue-950/30 text-blue-400 border-blue-800/30" },
    { code: "SUS",  bg: "bg-indigo-950/40 text-rose-300 border-indigo-900/40" },
    { code: "AGN",  bg: "bg-purple-950/40 text-purple-400 border-purple-900/40" },
  ];

  const fmtNumber = (n: number | null | undefined): string => {
    if (n === null || n === undefined) return t("landing.stats.placeholder");
    if (n >= 1000) return n.toLocaleString();
    return String(n);
  };

  const heroStats = [
    { metric: fmtNumber(stats?.total_videos),    labelKey: "landing.stats.videos.label",   subKey: "landing.stats.videos.subtitle" },
    { metric: fmtNumber(stats?.total_verdicts),  labelKey: "landing.stats.verdicts.label", subKey: "landing.stats.verdicts.subtitle" },
    { metric: stats?.total_domains != null ? `${stats.total_domains}/11` : t("landing.stats.placeholder"),
                                                  labelKey: "landing.stats.domains.label",  subKey: "landing.stats.domains.subtitle" },
    { metric: fmtNumber(stats?.avg_n_sampled),   labelKey: "landing.stats.avg.label",      subKey: "landing.stats.avg.subtitle" },
  ];
  const statsEmpty = stats != null && stats.total_verdicts === 0;

  const tableRows = ["r1", "r2", "r3", "r4", "r5", "r6"];

  const featuredSlice = featured.slice(0, 3);

  return (
    <div className="space-y-16 py-10" id="landing-container">
      {/* 1. Hero Section — outer wrapper выровнен с нижними секциями
          (max-w-7xl), inner-content уже (max-w-4xl) для читаемости. */}
      <section className="relative max-w-7xl mx-auto px-4">
        <div className="text-center max-w-4xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-zinc-800 bg-zinc-900/60 text-[11px] font-mono text-emerald-400">
            <Sparkles className="h-3.5 w-3.5 animate-spin text-emerald-400" />
            <span>{t("landing.hero.tag")}</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-sans font-bold tracking-tight text-white leading-[1.1]">
            {t("landing.hero.title.line1")} <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-200">
              {t("landing.hero.title.line2")}
            </span>
          </h1>

          <p className="text-base sm:text-lg text-zinc-400 font-sans leading-relaxed max-w-2xl mx-auto">
            {t("landing.hero.subtitle")}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            {/* sm:w-72 (288px) обеим — gap-center совпадает с центром zazor'а
                stat-карточек ниже. Без фиксированной ширины разные тексты
                кнопок давали разную ширину и смещали центр gap'а на ~17px. */}
            <button
              id="hero-start-analyzer-btn"
              onClick={onStart}
              className="w-full sm:w-72 px-6 py-3.5 border border-transparent bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-sans font-semibold rounded-lg text-sm transition-all duration-200 shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{t("landing.hero.cta.primary")}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <a
              href="#problem-section"
              className="w-full sm:w-72 px-6 py-3.5 border border-zinc-850 hover:border-zinc-700 bg-zinc-900/50 hover:bg-zinc-900/80 text-zinc-300 rounded-lg text-sm font-sans transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{t("landing.hero.cta.secondary")}</span>
            </a>
          </div>
        </div>

        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -z-10 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
      </section>

      {/* Hero Stats — live из /api/v1/stats */}
      <section className="space-y-2 px-4 max-w-7xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {heroStats.map((stat, i) => (
            <div key={i} className="bg-zinc-900/40 border border-zinc-850 p-5 rounded-lg text-center font-mono">
              <div className="text-2xl font-bold text-white tracking-tight">{stat.metric}</div>
              <div className="text-xs text-emerald-400 mt-1 font-semibold">{t(stat.labelKey)}</div>
              <div className="text-[10px] text-zinc-500 mt-0.5">{t(stat.subKey)}</div>
            </div>
          ))}
        </div>
        {statsEmpty && (
          <p className="text-[10px] text-zinc-600 font-mono text-center pt-1 italic">
            {t("landing.stats.empty.note")}
          </p>
        )}
      </section>

      {/* 2. Problem & Difference Section */}
      <section id="problem-section" className="max-w-7xl mx-auto px-4 space-y-8 scroll-mt-20">
        <div className="border border-zinc-900 bg-zinc-950/40 p-1 rounded-xl">
          <div className="bg-zinc-950 border border-zinc-850/60 p-6 sm:p-8 rounded-lg space-y-6">
            <div className="space-y-2">
              <span className="text-xs font-mono text-emerald-400 font-semibold tracking-wider block uppercase">{t("landing.problem.tag")}</span>
              <h2 className="text-2xl sm:text-3xl font-sans font-bold text-white tracking-tight">
                {t("landing.problem.title")}
              </h2>
            </div>

            <p className="text-sm sm:text-base text-zinc-400 leading-relaxed font-sans max-w-4xl">
              {t("landing.problem.body")}
            </p>

            <div className="overflow-x-auto border border-zinc-850 rounded-lg">
              <table className="w-full text-left font-sans text-xs sm:text-sm text-zinc-400 border-collapse">
                <thead className="bg-zinc-900/50 border-b border-zinc-850 text-[10px] font-mono text-zinc-500 tracking-wider">
                  <tr>
                    <th className="p-3.5 w-2/5">{t("landing.problem.table.col.criterion")}</th>
                    <th className="p-3.5 text-emerald-400 font-bold bg-emerald-950/10">{t("landing.problem.table.col.pjq")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900 bg-zinc-950 font-sans">
                  {tableRows.map((row) => (
                    <tr key={row}>
                      <td className="p-3.5 font-semibold text-zinc-300">{t(`landing.problem.table.${row}.q`)}</td>
                      <td className="p-3.5 bg-emerald-950/10 text-emerald-300 font-semibold">{t(`landing.problem.table.${row}.c`)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* 3. The 7 Categories Section */}
      <section className="max-w-7xl mx-auto px-4 space-y-8">
        <div className="text-center space-y-2">
          <span className="text-xs font-mono text-emerald-400 font-semibold tracking-wider uppercase block">{t("landing.cats.tag")}</span>
          <h2 className="text-2xl sm:text-3xl font-sans font-bold text-white tracking-tight">
            {t("landing.cats.title")}
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto font-sans leading-relaxed">
            {t("landing.cats.body")}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          <div className="bg-zinc-950/60 p-6 rounded-xl border border-zinc-850 space-y-4">
            <h3 className="text-sm font-mono text-emerald-400 tracking-wider font-semibold uppercase flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              {t("landing.cats.opinion.title")}
            </h3>
            <p className="text-xs text-zinc-500 leading-relaxed font-sans mb-2">
              {t("landing.cats.opinion.body")}
            </p>
            <div className="space-y-3">
              {categoriesLeft.map((cat) => (
                <div key={cat.code} className="p-4 bg-zinc-900/30 border border-zinc-900 rounded-lg flex items-start gap-3">
                  <span className={`text-[10px] font-mono font-bold px-2 py-1 rounded border ${cat.bg}`}>
                    {cat.code}
                  </span>
                  <div className="space-y-1">
                    <h4 className="text-xs font-semibold text-zinc-100 font-sans">{t(`cat.${cat.code}.short`)}</h4>
                    <p className="text-xs text-zinc-400 font-sans leading-relaxed">{t(`cat.${cat.code}.desc.short`)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-zinc-950/60 p-6 rounded-xl border border-zinc-850 space-y-4">
            <h3 className="text-sm font-mono text-amber-500 tracking-wider font-semibold uppercase flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-500" />
              {t("landing.cats.noise.title")}
            </h3>
            <p className="text-xs text-zinc-500 leading-relaxed font-sans mb-2">
              {t("landing.cats.noise.body")}
            </p>
            <div className="space-y-3">
              {categoriesRight.map((cat) => (
                <div key={cat.code} className="p-4 bg-zinc-900/30 border border-zinc-900 rounded-lg flex items-start gap-3">
                  <span className={`text-[10px] font-mono font-bold px-2 py-1 rounded border ${cat.bg}`}>
                    {cat.code}
                  </span>
                  <div className="space-y-1">
                    <h4 className="text-xs font-semibold text-zinc-100 font-sans">{t(`cat.${cat.code}.short`)}</h4>
                    <p className="text-xs text-zinc-400 font-sans leading-relaxed">{t(`cat.${cat.code}.desc.short`)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Practical Pilots — auto-curated featured */}
      <section className="max-w-7xl mx-auto px-4 space-y-8">
        <div className="text-center space-y-2">
          <span className="text-xs font-mono text-emerald-400 font-semibold tracking-wider uppercase block">{t("landing.cases.tag")}</span>
          <h2 className="text-2xl sm:text-3xl font-sans font-bold text-white tracking-tight">
            {t("landing.cases.title")}
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 max-w-3xl mx-auto font-sans">
            {t("landing.cases.body")}
          </p>
        </div>

        {featuredSlice.length === 0 ? (
          <div className="border border-dashed border-zinc-850 rounded-lg p-10 text-center text-xs font-mono text-zinc-500 italic">
            {t("landing.cases.empty")}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {featuredSlice.map((item, i) => (
              <div
                key={item.id}
                className="bg-zinc-950 border border-zinc-850 hover:border-zinc-700 p-5 rounded-lg space-y-4 flex flex-col justify-between group transition-all"
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <span className="text-[10px] font-mono text-zinc-500 tracking-wider">
                      {t("landing.cases.case_study")} • 0{i + 1}
                    </span>
                    <span className="text-[10px] font-sans font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded">
                      {t("landing.cases.featured_badge")}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold font-sans text-white group-hover:text-emerald-400 transition-colors line-clamp-2">
                    {item.title}
                  </h3>

                  <p className="text-xs text-zinc-400 font-sans leading-relaxed truncate">
                    {item.source}
                  </p>

                  <div className="bg-zinc-900/40 p-3 rounded font-mono text-[11px] text-zinc-300 space-y-1 border border-zinc-900">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">{t("landing.cases.domain")}</span>
                      <span className="text-zinc-300 font-semibold">{item.domain}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">{t("landing.cases.mood")}</span>
                      <span className={`font-bold ${item.moodNet < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                        {item.moodNet < 0 ? "" : "+"}{item.moodNet.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">{t("landing.cases.profile")}</span>
                      <span className="text-zinc-400">
                        n={item.sampleSize} · SUP={item.categories.SUP?.percentage ?? 0}% · AGA={item.categories.AGA?.percentage ?? 0}%
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => onSelectFeatured(item)}
                  className="w-full mt-4 py-2 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-xs font-mono text-zinc-300 group-hover:text-white rounded transition-colors cursor-pointer"
                >
                  {t("landing.cases.explore")} →
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Founding Backers убраны с лендинга (выглядело попрошайнически) — суть
          перенесена в доки Кабинета (docs-data/.../05-cabinet.md). Механика
          (opt-in в Кабинете + бэкенд) остаётся. FoundingBackers.tsx сохранён. */}

      {/* 6. Seismograph conceptual footer quote */}
      <section className="border-t border-zinc-900 pt-10 text-center max-w-2xl mx-auto px-4 space-y-4">
        <Activity className="h-8 w-8 text-emerald-500 mx-auto animate-pulse" />
        <p className="text-xs sm:text-sm font-mono text-zinc-500 italic leading-relaxed">
          {t("landing.outro")}
        </p>
      </section>

      {/* 7. SEO: «Что такое PJQ» + FAQ — видимый поисковый текст (анализ
          комментариев YouTube / настроение аудитории) + FAQPage rich snippet. */}
      <section className="max-w-3xl mx-auto px-4 pt-12 border-t border-zinc-900 space-y-6">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-100">{t("landing.faq.heading")}</h2>
        <p className="text-sm text-zinc-400 leading-relaxed">{t("landing.faq.intro")}</p>
        <div className="space-y-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-1.5">
              <h3 className="text-sm font-semibold text-zinc-200">{t(`landing.faq.q${i}`)}</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">{t(`landing.faq.a${i}`)}</p>
            </div>
          ))}
        </div>
        {/* FAQPage JSON-LD инжектится СТАТИЧЕСКИ в <head> лендинга билд-плагином
            (vite-prerender.ts) — надёжнее для rich-сниппета, чем клиентский body. */}
      </section>
    </div>
  );
}
