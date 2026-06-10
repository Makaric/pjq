import { useEffect, useState } from "react";
import { Gift, KeyRound, Star, Heart, ArrowRight, ExternalLink, Send } from "lucide-react";
import { useI18n } from "../i18n";
import { navigate, pathForTab } from "../router";
import { getBackers } from "../api/client";
import type { BackendBackers } from "../api/types";

// Ссылка на сообщество (Telegram — выбор VoidNomad). Пустая строка = блок
// сообщества не рендерится (не шипим мёртвую ссылку).
const TELEGRAM_URL = "https://t.me/pjqlife";

// Founding Backers (Фаза 2). Публичная стена ранних сторонников + перки + CTA.
// НЕ «инвесторы» (юр. рамка): PJQ-токен = utility-кредит, награда = бонус-токены
// и ранний доступ. Стена — только opt-in (бэкер сам включает показ и ник).
export default function FoundingBackers() {
  const { t } = useI18n();
  const [data, setData] = useState<BackendBackers | null>(null);

  useEffect(() => {
    let alive = true;
    getBackers()
      .then((d) => alive && setData(d))
      .catch(() => alive && setData({ count: 0, shown: [] }));
    return () => {
      alive = false;
    };
  }, []);

  const count = data?.count ?? 0;
  const shown = data?.shown ?? [];

  const perks = [
    { Icon: Gift, key: "bonus" },
    { Icon: KeyRound, key: "early" },
    { Icon: Star, key: "wall" },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 space-y-8">
      <div className="space-y-2 text-center">
        <span className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-400 font-semibold tracking-wider uppercase">
          <Heart className="h-3.5 w-3.5" />
          {t("backers.tag")}
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold font-sans text-white">
          {t("backers.title")}
        </h2>
        <p className="text-sm text-zinc-400 font-sans max-w-2xl mx-auto leading-relaxed">
          {t("backers.subtitle")}
        </p>
      </div>

      {/* Перки */}
      <div className="grid sm:grid-cols-3 gap-3 max-w-4xl mx-auto">
        {perks.map(({ Icon, key }) => (
          <div
            key={key}
            className="bg-zinc-900/40 border border-zinc-900 rounded-lg p-4 space-y-1.5"
          >
            <Icon className="h-5 w-5 text-emerald-400" />
            <h3 className="text-sm font-bold font-sans text-white">
              {t(`backers.perk.${key}.title`)}
            </h3>
            <p className="text-xs text-zinc-400 font-sans leading-relaxed">
              {t(`backers.perk.${key}.body`)}
            </p>
          </div>
        ))}
      </div>

      {/* Стена сторонников */}
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-mono text-zinc-400 uppercase tracking-wider">
            {t("backers.wall.title")}
          </h3>
          <span className="font-mono text-xs text-emerald-400">
            {count > 0
              ? t("backers.wall.count").replace("{n}", String(count))
              : t("backers.wall.empty_count")}
          </span>
        </div>

        {shown.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {shown.map((b, i) =>
              b.link ? (
                <a
                  key={`${b.name}-${i}`}
                  href={b.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 hover:border-emerald-800/60 rounded-full px-3 py-1.5 text-xs font-sans text-zinc-300 hover:text-emerald-300 transition-colors"
                >
                  {b.name}
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              ) : (
                <span
                  key={`${b.name}-${i}`}
                  className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-full px-3 py-1.5 text-xs font-sans text-zinc-300"
                >
                  {b.name}
                </span>
              ),
            )}
          </div>
        ) : (
          <p className="text-xs text-zinc-500 font-mono italic border border-dashed border-zinc-800 rounded-lg p-5 text-center">
            {t("backers.wall.empty")}
          </p>
        )}
      </div>

      {/* CTA */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <button
          onClick={() => navigate(pathForTab("cabinet"))}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold font-sans text-sm rounded-lg transition-colors cursor-pointer"
        >
          {t("backers.cta.become")}
          <ArrowRight className="h-4 w-4" />
        </button>
        {TELEGRAM_URL && (
          <a
            href={TELEGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-zinc-300 hover:text-white font-sans text-sm rounded-lg transition-colors"
          >
            <Send className="h-4 w-4" />
            {t("backers.cta.community")}
          </a>
        )}
      </div>

      <p className="text-[11px] text-zinc-600 font-mono text-center max-w-2xl mx-auto leading-relaxed">
        {t("backers.disclaimer")}
      </p>
    </section>
  );
}
