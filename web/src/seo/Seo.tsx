import { useEffect, useState } from "react";
import { useI18n } from "../i18n";
import { getSeoEntry } from "./meta";
import { tabFromPath, isKnownPath } from "../router";

const SITE_ORIGIN = "https://pjq.life";
const OG_IMAGE = `${SITE_ORIGIN}/og-image.png`;

function setMetaContent(selector: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement("meta");
    const attrMatch = selector.match(/\[(.+?)="(.+?)"\]/);
    if (attrMatch) el.setAttribute(attrMatch[1], attrMatch[2]);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setOrRemoveMeta(name: string, content: string | null) {
  const selector = `meta[name="${name}"]`;
  const existing = document.head.querySelector<HTMLMetaElement>(selector);
  if (content === null) {
    existing?.remove();
    return;
  }
  if (existing) {
    existing.setAttribute("content", content);
  } else {
    const m = document.createElement("meta");
    m.setAttribute("name", name);
    m.setAttribute("content", content);
    document.head.appendChild(m);
  }
}

function setLinkRel(rel: string, href: string, hreflang?: string) {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    if (hreflang) el.setAttribute("hreflang", hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

export default function Seo() {
  const { lang } = useI18n();
  // Текущий путь — источник canonical/og:url. Реагируем на popstate (наша
  // навигация + кнопки браузера), чтобы под-страницы (/docs/<slug>, /legal/<slug>)
  // получали точный canonical, а не общий /docs.
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || "/");
  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname || "/");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const tab = tabFromPath();
    const entry = getSeoEntry(tab, lang);
    // Неизвестный путь (soft-404): свой title + принудительный noindex, чтобы
    // поисковик не проиндексировал битый URL как дубль лендинга.
    const known = isKnownPath();
    const title = known
      ? entry.title
      : lang === "ru" ? "Страница не найдена | PJQ" : "Page not found | PJQ";
    // canonical берём из реального пути (со слагом), хвостовой слеш убираем.
    const clean = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
    const fullUrl = `${SITE_ORIGIN}${clean}`;
    const OG_LOCALE: Record<string, string> = {
      en: "en_US", ru: "ru_RU", es: "es_ES", pt: "pt_BR", hi: "hi_IN",
    };
    const ogLocale = OG_LOCALE[lang] ?? "en_US";
    const ogAltLocale = lang === "en" ? "ru_RU" : "en_US";

    document.title = title;
    document.documentElement.lang = lang;

    setMetaContent('meta[name="description"]', entry.desc);
    setMetaContent('meta[property="og:title"]', title);
    setMetaContent('meta[property="og:description"]', entry.desc);
    setMetaContent('meta[property="og:url"]', fullUrl);
    setMetaContent('meta[property="og:image"]', OG_IMAGE);
    setMetaContent('meta[property="og:locale"]', ogLocale);
    setMetaContent('meta[property="og:locale:alternate"]', ogAltLocale);
    setMetaContent('meta[name="twitter:title"]', title);
    setMetaContent('meta[name="twitter:description"]', entry.desc);
    setMetaContent('meta[name="twitter:image"]', OG_IMAGE);

    setOrRemoveMeta("robots", (!known || entry.noindex) ? "noindex, nofollow" : null);

    setLinkRel("canonical", fullUrl);
  }, [pathname, lang]);

  return null;
}
