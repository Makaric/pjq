// Клиентский роутинг на History API — чистые пути (/analyzer, /trends, /docs/<slug>)
// вместо hash (/#/analyzer). Для SEO: каждая страница = отдельный индексируемый URL,
// иначе Google видит весь сайт как один адрес (всё после # краулеру не URL).
// Серверный SPA-фоллбэк (try_files $uri /index.html) уже стоит в nginx.

import { DOC_SECTIONS } from "./docs-data/manifest";
import { LEGAL_SECTIONS } from "./legal-data/manifest";

export const TABS = [
  "landing", "analyzer", "matrix", "cabinet", "rubric", "docs", "legal",
  "flightlog", "contact",
] as const;

// Валидные слаги под-разделов — для отсева битых /docs/<мусор>, /legal/<мусор>.
const DOC_SLUGS = new Set(DOC_SECTIONS.map((s) => s.slug));
const LEGAL_SLUGS = new Set(LEGAL_SECTIONS.map((s) => s.slug));

// URL-слаг <-> внутреннее имя вкладки. Вью matrix живёт под URL /trends
// (осмысленный слаг для SEO); внутреннее имя вкладки/компонента не меняем.
// Шар-ссылка /v/<video_id> живёт во вкладке analyzer (deep-link на вердикт).
const TAB_TO_SLUG: Record<string, string> = { landing: "", matrix: "trends" };
const SLUG_TO_TAB: Record<string, string> = { "": "landing", trends: "matrix", v: "analyzer" };

// YouTube external_id: ровно 11 символов [A-Za-z0-9_-].
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/** /v/<video_id> → video_id, иначе null. Режим замера — опц. ?mode= в query. */
export function sharedVideoIdFromPath(): string | null {
  const segs = window.location.pathname
    .replace(/^\/+/, "").replace(/\/+$/, "").split("/").filter(Boolean);
  if (segs.length === 2 && segs[0] === "v" && VIDEO_ID_RE.test(segs[1])) return segs[1];
  return null;
}

export function pathForTab(tab: string): string {
  const slug = TAB_TO_SLUG[tab] ?? tab;
  return slug ? `/${slug}` : "/";
}

function firstSegment(): string {
  return window.location.pathname.replace(/^\/+/, "").split("/")[0] ?? "";
}

export function tabFromPath(): string {
  const seg = firstSegment();
  const tab = SLUG_TO_TAB[seg] ?? seg;
  return (TABS as readonly string[]).includes(tab) ? tab : "landing";
}

// Известен ли текущий путь реальному маршруту. Неизвестные пути (/random,
// /wp-admin, битый /docs/<мусор>) tabFromPath молча сваливает в "landing" —
// получался soft-404: дубль лендинга под чужим URL. Этот признак позволяет
// показать NotFound + проставить noindex вместо лендинга.
export function isKnownPath(): boolean {
  const segs = window.location.pathname
    .replace(/^\/+/, "").replace(/\/+$/, "").split("/").filter(Boolean);
  if (segs.length === 0) return true; // корень = landing
  // /v/<video_id> — шар-ссылка на вердикт; валидна только с корректным id.
  if (segs[0] === "v") return segs.length === 2 && VIDEO_ID_RE.test(segs[1]);
  const tab = SLUG_TO_TAB[segs[0]] ?? segs[0];
  if (!(TABS as readonly string[]).includes(tab)) return false;
  // docs/legal: голый раздел ок (нормализуется в дефолт), сабслаг — только валидный.
  if (tab === "docs") return segs.length === 1 || DOC_SLUGS.has(segs[1]);
  if (tab === "legal") return segs.length === 1 || LEGAL_SLUGS.has(segs[1]);
  // у прочих вкладок хвостовых сегментов быть не должно.
  return segs.length === 1;
}

// pushState + синтетический popstate: History API сам события не шлёт, а на
// popstate завязаны все слушатели маршрута (App / DocsView / LegalView / Seo).
export function navigate(path: string): void {
  const current = window.location.pathname + window.location.search + window.location.hash;
  if (current !== path) window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

// Разовая миграция на boot: старые hash-ссылки (#/analyzer, #/docs/<slug>,
// легаси #<slug>) -> чистый путь; заодно срезаем залипший cache-bust query (?cb),
// который хеш-роутер никогда не чистил. Вызывать ОДИН раз до первого рендера.
export function migrateLegacyUrl(): void {
  const url = new URL(window.location.href);
  let changed = false;

  if (url.hash) {
    const parts = url.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    const head = parts[0] ?? "";
    if (head === "docs" || head === "legal") {
      url.pathname = parts[1] ? `/${head}/${parts[1]}` : `/${head}`;
    } else {
      const tab = SLUG_TO_TAB[head] ?? head;
      if ((TABS as readonly string[]).includes(tab)) url.pathname = pathForTab(tab);
    }
    url.hash = "";
    changed = true;
  }

  if (url.searchParams.has("cb")) {
    url.searchParams.delete("cb");
    changed = true;
  }

  if (changed) {
    window.history.replaceState({}, "", url.pathname + url.search);
  }
}
