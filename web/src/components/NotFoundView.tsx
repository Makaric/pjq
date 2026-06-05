import { SatelliteDish, ArrowLeft } from "lucide-react";
import { useI18n } from "../i18n";

// Soft-404: рендерится, когда путь не сматчился ни в один маршрут (router.isKnownPath).
// noindex проставляет Seo.tsx по тому же признаку — поисковик не индексирует битый URL
// как дубль лендинга. Тон — терминальный, под общий «синоптический» вайб PJQ.
export default function NotFoundView({ onHome }: { onHome: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center py-24 px-4">
      <SatelliteDish className="h-12 w-12 text-emerald-400/80" />
      <p className="mt-6 text-xs font-mono tracking-[0.3em] text-emerald-400/70 uppercase">
        {t("notfound.code")}
      </p>
      <h1 className="mt-3 text-3xl sm:text-4xl font-semibold text-zinc-100">
        {t("notfound.title")}
      </h1>
      <p className="mt-4 max-w-md text-sm text-zinc-400 leading-relaxed">
        {t("notfound.desc")}
      </p>
      <button
        onClick={onHome}
        className="mt-8 inline-flex items-center gap-2 rounded-md border border-zinc-700 bg-zinc-900/60 px-5 py-2.5 text-sm font-mono text-zinc-200 transition-colors hover:border-emerald-500/60 hover:text-emerald-300"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("notfound.home")}
      </button>
    </div>
  );
}
