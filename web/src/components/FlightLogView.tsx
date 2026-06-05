import { useEffect, useState } from "react";
import { Rocket, CircleCheck, Loader, Radar, Telescope } from "lucide-react";
import { useI18n, Lang } from "../i18n";
import { getGlobalStats } from "../api/client";
import { BackendGlobalStats } from "../api/types";
import { FLIGHT_ITEMS, FLIGHT_STAGES, FlightStage, FlightItem } from "../roadmap-data/roadmap";

// Визуальная конфигурация стадии: иконка секции + акцентные классы. Держим
// палитру в духе сайта (emerald = живое/готово, amber = в работе, sky = план,
// zinc = горизонт), чтобы читалось «температурой» сверху вниз.
const STAGE_UI: Record<FlightStage, {
  icon: typeof CircleCheck;
  dot: string; chip: string; cardBorder: string; iconColor: string;
}> = {
  shipped:  { icon: CircleCheck, dot: "bg-emerald-400", chip: "text-emerald-300 border-emerald-500/30 bg-emerald-500/10", cardBorder: "hover:border-emerald-500/40", iconColor: "text-emerald-400" },
  inflight: { icon: Loader,      dot: "bg-amber-400",   chip: "text-amber-300 border-amber-500/30 bg-amber-500/10",     cardBorder: "hover:border-amber-500/40",   iconColor: "text-amber-400" },
  radar:    { icon: Radar,       dot: "bg-sky-400",     chip: "text-sky-300 border-sky-500/30 bg-sky-500/10",           cardBorder: "hover:border-sky-500/40",     iconColor: "text-sky-400" },
  horizon:  { icon: Telescope,   dot: "bg-zinc-400",    chip: "text-zinc-300 border-zinc-600/40 bg-zinc-700/20",        cardBorder: "hover:border-zinc-600",       iconColor: "text-zinc-400" },
};

export default function FlightLogView() {
  const { t, lang } = useI18n();
  const [stats, setStats] = useState<BackendGlobalStats | null>(null);

  useEffect(() => {
    let cancelled = false;
    getGlobalStats()
      .then((s) => { if (!cancelled) setStats(s); })
      .catch(() => { /* счётчик просто не покажется */ });
    return () => { cancelled = true; };
  }, []);

  const fmt = (n: number | null | undefined) =>
    n == null ? "—" : new Intl.NumberFormat(lang).format(n);

  return (
    <div className="py-10 sm:py-14">

      {/* Hero */}
      <div className="flex flex-col items-center text-center max-w-3xl mx-auto">
        <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[10px] font-mono uppercase tracking-[0.25em] text-emerald-300">
          <Rocket className="h-3.5 w-3.5" />
          {t("flightlog.badge")}
        </div>
        <h1 className="mt-5 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-zinc-100">
          {t("flightlog.title")}
        </h1>
        <p className="mt-4 text-sm sm:text-base text-zinc-400 leading-relaxed max-w-2xl">
          {t("flightlog.subtitle")}
        </p>

        {/* Живые метрики из /stats */}
        <div className="mt-8 grid grid-cols-3 gap-3 sm:gap-4 w-full max-w-xl">
          <HeroStat value={fmt(stats?.total_verdicts)} label={t("flightlog.stat.verdicts")} />
          <HeroStat value={fmt(stats?.total_videos)} label={t("flightlog.stat.videos")} />
          <HeroStat
            value={stats?.total_domains != null ? `${stats.total_domains}/11` : "—"}
            label={t("flightlog.stat.domains")}
          />
        </div>
      </div>

      {/* Секции по стадиям */}
      <div className="mt-14 sm:mt-20 space-y-14">
        {FLIGHT_STAGES.map((stage) => {
          const items = FLIGHT_ITEMS.filter((it) => it.stage === stage);
          if (items.length === 0) return null;
          return <StageSection key={stage} stage={stage} items={items} t={t} lang={lang} />;
        })}
      </div>

      {/* Подвал страницы — честная нота */}
      <p className="mt-16 text-center text-xs font-mono text-zinc-600 max-w-xl mx-auto leading-relaxed">
        {t("flightlog.disclaimer")}
      </p>
    </div>
  );
}

function HeroStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-zinc-900 bg-zinc-950/60 px-3 py-4 flex flex-col items-center">
      <span className="text-2xl sm:text-3xl font-bold text-emerald-400 tabular-nums">{value}</span>
      <span className="mt-1 text-[10px] font-mono uppercase tracking-widest text-zinc-500 text-center">{label}</span>
    </div>
  );
}

interface StageSectionProps {
  stage: FlightStage;
  items: FlightItem[];
  t: (k: string) => string;
  lang: Lang;
}

function StageSection({ stage, items, t, lang }: StageSectionProps) {
  const ui = STAGE_UI[stage];
  const SectionIcon = ui.icon;
  return (
    <section>
      {/* Заголовок стадии */}
      <div className="flex items-center gap-3 mb-6">
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/60 ${ui.iconColor}`}>
          <SectionIcon className="h-4.5 w-4.5" />
        </div>
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-lg font-bold tracking-tight text-zinc-100">{t(`flightlog.stage.${stage}`)}</h2>
          <span className="text-[11px] font-mono text-zinc-600">{items.length}</span>
        </div>
        <div className="flex-1 h-px bg-gradient-to-r from-zinc-800 to-transparent ml-2" />
      </div>

      {/* Карточки */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <article
              key={item.id}
              className={`group relative rounded-xl border border-zinc-900 bg-zinc-950/60 p-5 transition-colors ${ui.cardBorder}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800 ${ui.iconColor}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-2">
                  {item.phase && (
                    <span className="text-[10px] font-mono text-zinc-500 border border-zinc-800 rounded px-1.5 py-[1px]">{item.phase}</span>
                  )}
                  <span className={`flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider border rounded-full px-2 py-[2px] ${ui.chip}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${ui.dot}`} />
                    {t(`flightlog.stage.short.${stage}`)}
                  </span>
                </div>
              </div>

              <h3 className="mt-4 text-base font-semibold text-zinc-100 leading-snug">{item.title[lang] ?? item.title.en}</h3>
              <p className="mt-2 text-sm text-zinc-400 leading-relaxed">{item.desc[lang] ?? item.desc.en}</p>

              {item.note && (
                <p className="mt-3 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                  ◆ {item.note[lang] ?? item.note.en}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
