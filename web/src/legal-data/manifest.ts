import privacy_ru    from "./ru/privacy.md?raw";
import terms_ru      from "./ru/terms.md?raw";
import disclaimer_ru from "./ru/disclaimer.md?raw";
import cookies_ru    from "./ru/cookies.md?raw";

import privacy_en    from "./en/privacy.md?raw";
import terms_en      from "./en/terms.md?raw";
import disclaimer_en from "./en/disclaimer.md?raw";
import cookies_en    from "./en/cookies.md?raw";

import type { Lang } from "../i18n";

// Тело legal есть на en+ru; для es/pt/hi откатываемся на en (перевод legal —
// отдельная фаза, с оговоркой про основную версию). en обязателен.
type LegalBody = { en: string; ru: string } & Partial<Record<Lang, string>>;

export interface LegalSection {
  slug: string;
  titleKey: string;
  body: LegalBody;
}

export const LEGAL_SECTIONS: LegalSection[] = [
  { slug: "privacy",    titleKey: "legal.section.privacy",    body: { ru: privacy_ru,    en: privacy_en    } },
  { slug: "terms",      titleKey: "legal.section.terms",      body: { ru: terms_ru,      en: terms_en      } },
  { slug: "disclaimer", titleKey: "legal.section.disclaimer", body: { ru: disclaimer_ru, en: disclaimer_en } },
  { slug: "cookies",    titleKey: "legal.section.cookies",    body: { ru: cookies_ru,    en: cookies_en    } },
];

export const DEFAULT_LEGAL_SLUG = LEGAL_SECTIONS[0].slug;
