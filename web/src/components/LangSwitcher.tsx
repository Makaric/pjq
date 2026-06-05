import { useState, useEffect, useRef } from "react";
import { ChevronDown, Check } from "lucide-react";
import { useI18n, LANGS } from "../i18n";

// Переключатель языка: одна кнопка с текущим кодом + выпадающий список 5 языков
// (автонимы). openUp — откидывать список ВВЕРХ (для нижнего бара мобильного меню,
// где вниз он ушёл бы за экран). Закрытие: клик-мимо + Escape.
export default function LangSwitcher({ openUp = false }: { openUp?: boolean }) {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = LANGS.find((l) => l.code === lang) ?? LANGS[0];

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t("lang.switcher.aria")}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900/40 px-2 py-1 font-mono text-[10px] tracking-widest uppercase text-zinc-300 hover:text-emerald-300 hover:border-emerald-500/40 transition-colors cursor-pointer"
      >
        {current.code}
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul
          role="listbox"
          className={`absolute right-0 z-[70] min-w-[150px] rounded-md border border-zinc-800 bg-zinc-950/97 backdrop-blur-md p-1 shadow-xl shadow-zinc-950/50 ${
            openUp ? "bottom-full mb-1" : "top-full mt-1"
          }`}
        >
          {LANGS.map(({ code, name }) => {
            const active = lang === code;
            return (
              <li key={code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => { setLang(code); setOpen(false); }}
                  className={`flex w-full items-center justify-between gap-3 rounded px-2.5 py-1.5 text-left text-sm transition-colors cursor-pointer ${
                    active ? "bg-emerald-500/15 text-emerald-300" : "text-zinc-300 hover:bg-zinc-900 hover:text-white"
                  }`}
                >
                  <span>{name}</span>
                  <span className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">{code}</span>
                    {active && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
