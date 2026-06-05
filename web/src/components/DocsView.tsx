import { useEffect, useState, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { BookOpen, ChevronRight, ChevronLeft, Menu as MenuIcon } from "lucide-react";
import { useI18n } from "../i18n";
import { DOC_SECTIONS, DEFAULT_DOC_SLUG } from "../docs-data/manifest";
import { navigate } from "../router";

function slugFromPath(): string {
  // Чистый путь /docs/<slug>. Без слага -> дефолтный раздел.
  const m = window.location.pathname.match(/^\/docs\/([a-z0-9-]+)/i);
  if (!m) return DEFAULT_DOC_SLUG;
  return DOC_SECTIONS.some((s) => s.slug === m[1]) ? m[1] : DEFAULT_DOC_SLUG;
}

function slugFromMarkdownHref(href: string): string | null {
  // Внутренние ссылки в .md формата "02-verdict-anatomy.md" → slug "verdict-anatomy"
  const m = href.match(/^(?:\.\/)?\d+-([a-z0-9-]+)\.md$/i);
  if (!m) return null;
  const candidate = m[1];
  return DOC_SECTIONS.some((s) => s.slug === candidate) ? candidate : null;
}

function stripFrontmatter(md: string): string {
  return md.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, "");
}

export default function DocsView() {
  const { t, lang } = useI18n();
  const [activeSlug, setActiveSlug] = useState<string>(slugFromPath());
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Sync с путём при mount и popstate. Голый /docs нормализуем в /docs/<default>,
  // чтобы canonical всегда нёс слаг (без дубль-контента /docs vs /docs/overview).
  useEffect(() => {
    const sync = () => setActiveSlug(slugFromPath());
    sync();
    if (!/^\/docs\/[a-z0-9-]+/i.test(window.location.pathname)) {
      window.history.replaceState({}, "", `/docs/${DEFAULT_DOC_SLUG}`);
      window.dispatchEvent(new PopStateEvent("popstate")); // обновить Seo canonical
    }
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const selectSlug = (slug: string) => {
    navigate(`/docs/${slug}`);   // чистый путь: вкладка + слаг переживают F5
    setActiveSlug(slug);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const activeSection = useMemo(
    () => DOC_SECTIONS.find((s) => s.slug === activeSlug) ?? DOC_SECTIONS[0],
    [activeSlug],
  );

  const markdownBody = useMemo(
    () => stripFrontmatter(activeSection.body[lang] ?? activeSection.body.en),
    [activeSection, lang],
  );

  return (
    <section className="py-6 sm:py-10">
      <div className="flex flex-col lg:flex-row gap-6 lg:gap-10">

        {/* Mobile: button to open sidebar */}
        <div className="lg:hidden flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:text-emerald-400 hover:border-emerald-500/40 transition-colors cursor-pointer text-sm font-mono"
          >
            <MenuIcon className="h-4 w-4" />
            {t("docs.sidebar.toggle")}
          </button>
          <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
            {t(activeSection.titleKey)}
          </span>
        </div>

        {/* Sidebar — desktop sticky, mobile overlay */}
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
                <BookOpen className="h-4 w-4 text-emerald-400" />
                <h3 className="font-mono text-[11px] uppercase tracking-widest text-zinc-400">
                  {t("docs.sidebar.title")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden flex items-center justify-center h-8 w-8 rounded-md border border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:text-emerald-400 cursor-pointer"
                aria-label={t("docs.sidebar.close")}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex flex-col gap-1">
              {DOC_SECTIONS.map((section, idx) => {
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
                    <span className={`font-mono text-[10px] ${isActive ? "text-emerald-400" : "text-zinc-600"}`}>
                      {String(idx).padStart(2, "0")}
                    </span>
                    <span className="flex-1">{t(section.titleKey)}</span>
                    {isActive && <ChevronRight className="h-3 w-3 text-emerald-400" />}
                  </button>
                );
              })}
            </nav>

            <div className="mt-6 pt-6 border-t border-zinc-900">
              <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-600 mb-2">
                {t("docs.sidebar.lang_hint")}
              </p>
              <p className="text-xs text-zinc-500 leading-relaxed">
                {t("docs.sidebar.lang_body")}
              </p>
            </div>
          </div>
        </aside>

        {/* Content */}
        <main className="flex-1 min-w-0">
          {lang !== "en" && lang !== "ru" && (
            <div className="max-w-3xl mb-6 rounded-lg border border-zinc-800 bg-zinc-900/40 px-4 py-2.5 text-xs text-zinc-400">
              {t("docs.translation_note")}
            </div>
          )}
          <article className="docs-article max-w-3xl">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                a: ({ href, children, ...rest }) => {
                  const intern = href ? slugFromMarkdownHref(href) : null;
                  if (intern) {
                    return (
                      <button
                        type="button"
                        onClick={() => selectSlug(intern)}
                        className="text-emerald-300 hover:text-emerald-200 underline underline-offset-2 decoration-emerald-500/40 hover:decoration-emerald-400 cursor-pointer"
                      >
                        {children}
                      </button>
                    );
                  }
                  return (
                    <a
                      {...rest}
                      href={href}
                      target={href?.startsWith("http") ? "_blank" : undefined}
                      rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
                      className="text-emerald-300 hover:text-emerald-200 underline underline-offset-2 decoration-emerald-500/40 hover:decoration-emerald-400"
                    >
                      {children}
                    </a>
                  );
                },
              }}
            >
              {markdownBody}
            </ReactMarkdown>
          </article>

          {/* Prev/Next nav */}
          <DocsPrevNext activeSlug={activeSlug} onSelect={selectSlug} />
        </main>

      </div>
    </section>
  );
}

interface PrevNextProps {
  activeSlug: string;
  onSelect: (slug: string) => void;
}

function DocsPrevNext({ activeSlug, onSelect }: PrevNextProps) {
  const { t } = useI18n();
  const idx = DOC_SECTIONS.findIndex((s) => s.slug === activeSlug);
  const prev = idx > 0 ? DOC_SECTIONS[idx - 1] : null;
  const next = idx >= 0 && idx < DOC_SECTIONS.length - 1 ? DOC_SECTIONS[idx + 1] : null;

  if (!prev && !next) return null;

  return (
    <nav className="max-w-3xl mt-12 pt-6 border-t border-zinc-900 flex flex-col sm:flex-row gap-3 sm:gap-4 justify-between">
      {prev ? (
        <button
          type="button"
          onClick={() => onSelect(prev.slug)}
          className="group flex-1 flex items-center gap-3 px-4 py-3 rounded-md border border-zinc-800 bg-zinc-900/40 hover:border-emerald-500/40 hover:bg-zinc-900/80 transition-colors cursor-pointer text-left"
        >
          <ChevronLeft className="h-4 w-4 text-zinc-500 group-hover:text-emerald-400 shrink-0" />
          <div className="flex flex-col">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-600">{t("docs.nav.prev")}</span>
            <span className="text-sm text-zinc-200 group-hover:text-white">{t(prev.titleKey)}</span>
          </div>
        </button>
      ) : (
        <span className="flex-1" />
      )}

      {next && (
        <button
          type="button"
          onClick={() => onSelect(next.slug)}
          className="group flex-1 flex items-center gap-3 px-4 py-3 rounded-md border border-zinc-800 bg-zinc-900/40 hover:border-emerald-500/40 hover:bg-zinc-900/80 transition-colors cursor-pointer text-right justify-end"
        >
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-600">{t("docs.nav.next")}</span>
            <span className="text-sm text-zinc-200 group-hover:text-white">{t(next.titleKey)}</span>
          </div>
          <ChevronRight className="h-4 w-4 text-zinc-500 group-hover:text-emerald-400 shrink-0" />
        </button>
      )}
    </nav>
  );
}
