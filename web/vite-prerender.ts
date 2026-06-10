// Build-time prerender плагин: после `vite build` пишет per-route статический HTML
// с правильным <head> (title/desc/canonical/og/twitter/robots/lang) в dist/.
//
// Зачем: мета у нас ставится КЛИЕНТОМ (src/seo/Seo.tsx). Googlebot JS отрендерит,
// но соцскрейперы (Telegram/X/FB) и first-pass-краулеры JS не гоняют — на любой
// под-странице видят сырой index.html с лендинговой карточкой. Этот шаг кладёт
// рядом с index.html отдельный *.html на каждый маршрут с его собственной метой.
// Тело страницы НЕ пререндерим — скрытому от JS клиенту нужен только <head>;
// React при загрузке отрисует контент и доуточнит мету как раньше.
//
// nginx: `try_files $uri $uri.html /index.html` отдаёт /analyzer → analyzer.html,
// /docs/faq → docs/faq.html, а реальные ассеты и неизвестные пути — как прежде.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { Plugin } from "vite";
import { getSeoEntry, SEO_META } from "./src/seo/meta";

const SITE_ORIGIN = "https://pjq.life";
// Пререндерим англоязычную мету (как дефолт index.html lang="en"); клиент по
// предпочтению юзера переключит язык и доуточнит title/desc на лету.
const LANG = "en" as const;

// Источник правды по заголовкам разделов — src/i18n/index.tsx (docs.section.* /
// legal.section.*). Зеркалим EN-лейблы здесь, чтобы шаг сборки не тянул в рантайм
// весь i18n + ?raw-markdown. Если лейбл разойдётся — клиент всё равно поправит.
const DOC_SLUG_TITLES: Record<string, string> = {
  overview: "What is PJQ",
  analyzer: "Seismograph",
  "verdict-anatomy": "Verdict anatomy",
  rubric: "7 stance categories",
  matrix: "Audience Trends",
  cabinet: "Cabinet",
  "api-mcp": "API & MCP",
  faq: "FAQ",
};
const LEGAL_SLUG_TITLES: Record<string, string> = {
  privacy: "Privacy Policy",
  terms: "Terms of Service",
  disclaimer: "Disclaimer",
  cookies: "Cookie Policy",
};
const DEFAULT_DOC_SLUG = "overview";
const DEFAULT_LEGAL_SLUG = "privacy";

// FAQ для FAQPage rich-сниппета на лендинге (canonical "/"). Зеркалим EN из
// i18n landing.faq.* — чтобы билд был самодостаточным (как DOC_SLUG_TITLES) и не
// тянул весь i18n. Видимый FAQ юзеру рендерит клиент из тех же ключей; разойдётся
// — поправим оба места. Держать в синхроне с src/i18n landing.faq.*.
const LANDING_FAQ_EN: { q: string; a: string }[] = [
  {
    q: "How do I analyze a YouTube video's comments?",
    a: "Paste the YouTube video URL into PJQ and start the analysis. PJQ samples the comments, classifies each one, and returns a verdict with the audience's net mood, a controversy score and example quotes.",
  },
  {
    q: "Can PJQ detect bots, spam and fake hype?",
    a: "Yes. PJQ separates substantive opinion from parasitic noise — bot farms, copy-paste spam and fan-hype are classified apart and excluded from the mood and support scores.",
  },
  {
    q: "Is it free to try?",
    a: "Yes — new accounts get a free first analysis. After that you top up with crypto and pay per analysis; the public Audience Trends dashboard is free to browse.",
  },
];

/** FAQPage JSON-LD как <script>. `<` экранируем в <, чтобы строка не
 *  закрыла тег раньше времени внутри HTML. */
function faqJsonLd(): string {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: LANDING_FAQ_EN.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return `<script type="application/ld+json">${json}</script>`;
}

interface Route {
  /** Канонический путь страницы (со слешем спереди), напр. "/" или "/docs/faq". */
  canonical: string;
  /** Относительный путь файла в dist (без ведущего слеша). */
  outFile: string;
  title: string;
  desc: string;
  noindex: boolean;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Заменить content="..." у тега, найденного по regex целого тега. */
function setTagContent(html: string, tagRe: RegExp, value: string): string {
  return html.replace(tagRe, (tag) => tag.replace(/content="[^"]*"/, `content="${esc(value)}"`));
}

function patchHead(template: string, route: Route): string {
  const url = `${SITE_ORIGIN}${route.canonical}`;
  let h = template;

  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(route.title)}</title>`);
  h = setTagContent(h, /<meta name="description"[^>]*>/, route.desc);
  h = setTagContent(h, /<meta property="og:title"[^>]*>/, route.title);
  h = setTagContent(h, /<meta property="og:description"[^>]*>/, route.desc);
  h = setTagContent(h, /<meta property="og:url"[^>]*>/, url);
  h = setTagContent(h, /<meta name="twitter:title"[^>]*>/, route.title);
  h = setTagContent(h, /<meta name="twitter:description"[^>]*>/, route.desc);
  h = h.replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${esc(url)}" />`);

  if (route.noindex && !/name="robots"/.test(h)) {
    h = h.replace(/<\/head>/, `    <meta name="robots" content="noindex, nofollow" />\n  </head>`);
  }
  // FAQPage rich-сниппет — только на лендинге, статически в <head>.
  if (route.canonical === "/") {
    h = h.replace(/<\/head>/, `    ${faqJsonLd()}\n  </head>`);
  }
  return h;
}

function buildRoutes(): Route[] {
  const routes: Route[] = [];
  const fileFor = (canonical: string) =>
    canonical === "/" ? "index.html" : `${canonical.replace(/^\//, "")}.html`;

  // 1) Маршруты-вкладки из реестра SEO_META. docs/legal раскрываем по слагам ниже.
  for (const tab of Object.keys(SEO_META)) {
    if (tab === "docs" || tab === "legal") continue;
    const e = getSeoEntry(tab, LANG);
    const canonical = e.path ?? `/${tab}`;
    routes.push({
      canonical,
      outFile: fileFor(canonical),
      title: e.title,
      desc: e.desc,
      noindex: !!e.noindex,
    });
  }

  // 2) Docs: страница на каждый слаг (свой title) + голый /docs → дефолтный слаг.
  const docDesc = getSeoEntry("docs", LANG).desc;
  for (const [slug, label] of Object.entries(DOC_SLUG_TITLES)) {
    const canonical = `/docs/${slug}`;
    routes.push({ canonical, outFile: fileFor(canonical), title: `${label} | PJQ`, desc: docDesc, noindex: false });
  }
  routes.push({
    canonical: `/docs/${DEFAULT_DOC_SLUG}`, // голый /docs клиент нормализует в дефолт — туда же canonical
    outFile: "docs.html",
    title: getSeoEntry("docs", LANG).title,
    desc: docDesc,
    noindex: false,
  });

  // 3) Legal: аналогично.
  const legalDesc = getSeoEntry("legal", LANG).desc;
  for (const [slug, label] of Object.entries(LEGAL_SLUG_TITLES)) {
    const canonical = `/legal/${slug}`;
    routes.push({ canonical, outFile: fileFor(canonical), title: `${label} | PJQ`, desc: legalDesc, noindex: false });
  }
  routes.push({
    canonical: `/legal/${DEFAULT_LEGAL_SLUG}`,
    outFile: "legal.html",
    title: getSeoEntry("legal", LANG).title,
    desc: legalDesc,
    noindex: false,
  });

  return routes;
}

export function prerender(): Plugin {
  let outDir = "dist";
  return {
    name: "pjq-prerender",
    apply: "build",
    configResolved(cfg) {
      outDir = cfg.build.outDir;
    },
    closeBundle() {
      const dist = resolve(process.cwd(), outDir);
      const template = readFileSync(resolve(dist, "index.html"), "utf8");
      const routes = buildRoutes();
      for (const r of routes) {
        const html = patchHead(template, r);
        const target = resolve(dist, r.outFile);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, html, "utf8");
      }
      // Лендинг (canonical "/") уже перезаписал index.html в цикле.
      // eslint-disable-next-line no-console
      console.log(`[pjq-prerender] wrote ${routes.length} route HTML files into ${outDir}/`);
    },
  };
}
