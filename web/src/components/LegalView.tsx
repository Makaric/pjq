import { useEffect, useState, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Scale, ChevronRight, ChevronLeft, Menu as MenuIcon } from "lucide-react";
import { useI18n } from "../i18n";
import { LEGAL_SECTIONS, DEFAULT_LEGAL_SLUG } from "../legal-data/manifest";
import { navigate } from "../router";

function slugFromPath(): string {
  // Чистый путь /legal/<slug>. Без слага -> дефолтный раздел.
  const m = window.location.pathname.match(/^\/legal\/([a-z-]+)/i);
  if (!m) return DEFAULT_LEGAL_SLUG;
  return LEGAL_SECTIONS.some((s) => s.slug === m[1]) ? m[1] : DEFAULT_LEGAL_SLUG;
}

function stripFrontmatter(md: string): string {
  return md.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, "");
}

export default function LegalView() {
  const { t, lang } = useI18n();
  const [activeSlug, setActiveSlug] = useState<string>(slugFromPath());
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Sync с путём при mount и popstate. Голый /legal нормализуем в /legal/<default>.
  useEffect(() => {
    const sync = () => setActiveSlug(slugFromPath());
    sync();
    if (!/^\/legal\/[a-z-]+/i.test(window.location.pathname)) {
      window.history.replaceState({}, "", `/legal/${DEFAULT_LEGAL_SLUG}`);
      window.dispatchEvent(new PopStateEvent("popstate")); // обновить Seo canonical
    }
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const selectSlug = (slug: string) => {
    navigate(`/legal/${slug}`);   // чистый путь: вкладка + слаг переживают F5
    setActiveSlug(slug);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const activeSection = useMemo(
    () => LEGAL_SECTIONS.find((s) => s.slug === activeSlug) ?? LEGAL_SECTIONS[0],
    [activeSlug],
  );

  const markdownBody = useMemo(
    () => stripFrontmatter(activeSection.body[lang] ?? activeSection.body.en),
    [activeSection, lang],
  );

  return (
    <section className="py-6 sm:py-10">
      <div className="flex flex-col lg:flex-row gap-6 lg:gap-10">

        <div className="lg:hidden flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:text-emerald-400 hover:border-emerald-500/40 transition-colors cursor-pointer text-sm font-mono"
          >
            <MenuIcon className="h-4 w-4" />
            {t("legal.sidebar.toggle")}
          </button>
          <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
            {t(activeSection.titleKey)}
          </span>
        </div>

        <aside
          className={`${
            sidebarOpen
              ? "fixed inset-0 z-[55] bg-zinc-950/97 backdrop-blur-md overflow-y-auto px-4 py-6"
              : "hidden"
          } lg:relative lg:block lg:inset-auto lg:z-auto lg:bg-transparent lg:backdrop-blur-none lg:px-0 lg:py-0 lg:w-64 lg:shrink-0`}
        >
          <div className="lg:sticky lg:top-32">
            <div className="flex items-center justify-between mb-4 lg:mb-6">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-emerald-400" />
                <h3 className="font-mono text-[11px] uppercase tracking-widest text-zinc-400">
                  {t("legal.sidebar.title")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden flex items-center justify-center h-8 w-8 rounded-md border border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:text-emerald-400 cursor-pointer"
                aria-label={t("legal.sidebar.close")}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex flex-col gap-1">
              {LEGAL_SECTIONS.map((section) => {
                const isActive = section.slug === activeSlug;
                return (
                  <button
                    key={section.slug}
                    type="button"
                    onClick={() => selectSlug(section.slug)}
                    className={`group flex items-center gap-2 text-left px-3 py-2 rounded-md text-sm transition-all cursor-pointer ${
                      isActive
                        ? "bg-emerald-500/10 text-emerald-200 border border-emerald-500/30"
                        : "text-zinc-400 hover:text-white hover:bg-zinc-900/50 border border-transparent"
                    }`}
                  >
                    <span className="flex-1">{t(section.titleKey)}</span>
                    {isActive && <ChevronRight className="h-3 w-3 text-emerald-400" />}
                  </button>
                );
              })}
            </nav>

            <div className="mt-6 pt-6 border-t border-zinc-900">
              <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-600 mb-2">
                {t("legal.sidebar.contact_hint")}
              </p>
              <p className="text-xs text-zinc-500 leading-relaxed">
                {t("legal.sidebar.contact_body")}
              </p>
            </div>
          </div>
        </aside>

        <main className="flex-1 min-w-0">
          {lang !== "en" && lang !== "ru" && (
            <div className="max-w-3xl mb-6 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-xs text-amber-300/80">
              {t("legal.translation_note")}
            </div>
          )}
          <article className="docs-article max-w-3xl">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                a: ({ href, children, ...rest }) => (
                  <a
                    {...rest}
                    href={href}
                    target={href?.startsWith("http") ? "_blank" : undefined}
                    rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
                    className="text-emerald-300 hover:text-emerald-200 underline underline-offset-2 decoration-emerald-500/40 hover:decoration-emerald-400"
                  >
                    {children}
                  </a>
                ),
              }}
            >
              {markdownBody}
            </ReactMarkdown>
          </article>
        </main>

      </div>
    </section>
  );
}
