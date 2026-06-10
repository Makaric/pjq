import { Terminal, BookOpen, Compass, Scale, ChevronRight, Github } from "lucide-react";
import type { ElementType } from "react";
import { useI18n } from "../i18n";
import { navigate, pathForTab } from "../router";

// Бренд-логотип X (lucide не несёт его: тамошний `X` — это крестик-закрыть,
// `Twitter` — устаревший бёрд). Совместим по сигнатуре с lucide-иконками
// (принимает className, красится через currentColor).
function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

// Бренд-логотип Telegram (плоский «самолётик»-глиф без круга — в стиль X/GitHub).
function TelegramLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
    </svg>
  );
}

// Соцсети/внешние ссылки в подвале. Добавление новой сети = одна строка тут
// (label + href + иконка). Рендерится рядом иконок в брендовой колонке.
const SOCIALS: { label: string; href: string; Icon: ElementType<{ className?: string }> }[] = [
  { label: "GitHub", href: "https://github.com/Makaric/pjq", Icon: Github },
  { label: "X", href: "https://x.com/pjqlife", Icon: XLogo },
  { label: "Telegram", href: "https://t.me/pjqlife", Icon: TelegramLogo },
];

export default function Footer() {
  const { t } = useI18n();

  const go = (tab: string) => () => {
    navigate(pathForTab(tab));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const productLinks = [
    { id: "analyzer",  label: t("footer.product.seismograph") },
    { id: "matrix",    label: t("footer.product.matrix") },
    { id: "rubric",    label: t("footer.product.rubric") },
    { id: "flightlog", label: t("footer.product.flightlog") },
    { id: "cabinet",   label: t("footer.product.cabinet") },
  ];

  const docsLinks = [
    { id: "docs",     label: t("footer.docs.user_guide"),  hash: "" },
    { id: "docs",     label: t("footer.docs.faq"),         hash: "faq" },
    { id: "docs",     label: t("footer.docs.api"),         hash: "api-mcp" },
    { id: "rubric",   label: t("footer.docs.categories"),  hash: "" },
  ];

  const legalLinks = [
    { id: "contact", label: t("footer.legal.contact"),    hash: ""           },
    { id: "legal",   label: t("footer.legal.privacy"),    hash: "privacy"    },
    { id: "legal",   label: t("footer.legal.terms"),      hash: "terms"      },
    { id: "legal",   label: t("footer.legal.disclaimer"), hash: "disclaimer" },
    { id: "legal",   label: t("footer.legal.cookies"),    hash: "cookies"    },
  ];

  // docs/legal: hash тут — это слаг раздела (faq, privacy...). Пустой -> корень
  // вкладки (нормализуется вью в дефолтный слаг). Остальное -> /<tab>/<slug>.
  const goWithHash = (tab: string, hash: string) => () => {
    navigate(hash ? `/${tab}/${hash}` : pathForTab(tab));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="border-t border-zinc-900 bg-zinc-950/95 mt-auto">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12">

          {/* Brand column */}
          <div className="flex flex-col gap-4 sm:col-span-2 lg:col-span-1">
            <button
              type="button"
              onClick={go("landing")}
              className="flex items-center gap-2.5 group w-fit cursor-pointer"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100 group-hover:border-zinc-700 transition-colors">
                <Terminal className="h-5 w-5 text-emerald-400 group-hover:rotate-12 transition-transform" />
              </div>
              <div className="flex flex-col items-start">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-sans text-xl font-bold tracking-tight text-white">PJQ</span>
                  <span className="text-[10px] font-mono text-emerald-400 border border-emerald-500/30 px-1 py-[1px] rounded bg-emerald-500/10 tracking-widest leading-none">v1.2</span>
                </div>
                <span className="text-[9px] font-mono tracking-widest text-zinc-500 uppercase leading-none">Public Judgment Quotient</span>
              </div>
            </button>
            <p className="text-xs leading-relaxed text-zinc-500 max-w-xs">
              {t("footer.brand.tagline")}
            </p>
            <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-600">
              {t("footer.brand.privacy_note")}
            </p>
            {SOCIALS.length > 0 && (
              <div className="flex items-center gap-2 pt-1">
                {SOCIALS.map(({ label, href, Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    title={label}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-emerald-300 hover:border-zinc-700 transition-colors"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Product column */}
          <FooterColumn
            icon={<Compass className="h-3.5 w-3.5 text-zinc-500" />}
            title={t("footer.col.product")}
            items={productLinks}
            onClick={(id) => go(id)()}
          />

          {/* Documentation column */}
          <FooterColumn
            icon={<BookOpen className="h-3.5 w-3.5 text-zinc-500" />}
            title={t("footer.col.docs")}
            items={docsLinks}
            onClick={(id, hash) => goWithHash(id, hash ?? "")()}
          />

          {/* Legal column */}
          <FooterColumn
            icon={<Scale className="h-3.5 w-3.5 text-zinc-500" />}
            title={t("footer.col.legal")}
            items={legalLinks}
            onClick={(id, hash) => goWithHash(id, hash ?? "")()}
          />

        </div>

        {/* Bottom strip */}
        <div className="mt-12 pt-6 border-t border-zinc-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[10px] font-mono text-zinc-600">
          <span>{t("footer.copyright")}</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-zinc-500 select-all">{t("footer.node")}</span>
            <span className="text-zinc-500 border border-zinc-800 px-1.5 rounded bg-zinc-900/40">{t("footer.secured")}</span>
            <span className="text-emerald-500/70 border border-emerald-500/20 px-1.5 rounded bg-emerald-500/5">build {import.meta.env.MODE}</span>
          </div>
        </div>

      </div>
    </footer>
  );
}

interface FooterColumnProps {
  icon: React.ReactNode;
  title: string;
  items: { id: string; label: string; hash?: string }[];
  onClick: (id: string, hash?: string) => void;
}

function FooterColumn({ icon, title, items, onClick }: FooterColumnProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        {icon}
        <h4 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">{title}</h4>
      </div>
      <ul className="flex flex-col gap-1.5">
        {items.map((item, idx) => (
          <li key={`${item.id}-${item.hash ?? ""}-${idx}`}>
            <button
              type="button"
              onClick={() => onClick(item.id, item.hash)}
              className="group flex items-center gap-1 text-sm text-zinc-400 hover:text-emerald-300 transition-colors cursor-pointer text-left"
            >
              <ChevronRight className="h-3 w-3 text-zinc-700 group-hover:text-emerald-500 transition-colors" />
              <span>{item.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
