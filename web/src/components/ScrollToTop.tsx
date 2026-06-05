import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useI18n } from "../i18n";

// Плавающая кнопка «наверх». Только мобила (sm:hidden) — на десктопе скролл
// короткий и есть мышь/колесо. Полупрозрачная (backdrop-blur), всплывает после
// того как пользователь ушёл ниже первого экрана. Сидит глобально в App, поэтому
// работает на ВСЕХ вкладках без дублирования в каждой вьюхе.
export default function ScrollToTop() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll(); // на случай если страница уже проскроллена (resume/anchor)
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <button
      type="button"
      aria-label={t("scrolltop.aria")}
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className={`sm:hidden fixed bottom-5 right-4 z-40 flex h-11 w-11 items-center justify-center rounded-full
        border border-zinc-700/60 bg-zinc-900/50 text-emerald-400 backdrop-blur-md shadow-lg shadow-black/40
        transition-all duration-300 active:scale-90 hover:bg-zinc-800/70 ${
        visible ? "opacity-100 translate-y-0 pointer-events-auto" : "opacity-0 translate-y-3 pointer-events-none"
      }`}
    >
      <ArrowUp className="h-5 w-5" />
    </button>
  );
}
