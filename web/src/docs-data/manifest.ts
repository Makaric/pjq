// Manifest of user-guide sections. Order = sidebar order.
// Each slug becomes the URL path (/docs/<slug>) and the i18n key prefix.

import overview_ru     from "./ru/00-overview.md?raw";
import analyzer_ru     from "./ru/01-analyzer.md?raw";
import verdict_ru      from "./ru/02-verdict-anatomy.md?raw";
import rubric_ru       from "./ru/03-rubric.md?raw";
import matrix_ru       from "./ru/04-matrix.md?raw";
import cabinet_ru      from "./ru/05-cabinet.md?raw";
import api_ru          from "./ru/06-api-mcp.md?raw";
import faq_ru          from "./ru/07-faq.md?raw";
import index_ru        from "./ru/_INDEX.md?raw";

import overview_en     from "./en/00-overview.md?raw";
import analyzer_en     from "./en/01-analyzer.md?raw";
import verdict_en      from "./en/02-verdict-anatomy.md?raw";
import rubric_en       from "./en/03-rubric.md?raw";
import matrix_en       from "./en/04-matrix.md?raw";
import cabinet_en      from "./en/05-cabinet.md?raw";
import api_en          from "./en/06-api-mcp.md?raw";
import faq_en          from "./en/07-faq.md?raw";
import index_en        from "./en/_INDEX.md?raw";

import type { Lang } from "../i18n";

// Тело доков есть на en+ru; для es/pt/hi пока откатываемся на en (markdown-доки
// переводим позже отдельной фазой). en обязателен как источник отката.
type DocBody = { en: string; ru: string } & Partial<Record<Lang, string>>;

export interface DocSection {
  slug: string;
  titleKey: string;
  body: DocBody;
}

export const DOC_SECTIONS: DocSection[] = [
  { slug: "overview",        titleKey: "docs.section.overview",        body: { ru: overview_ru, en: overview_en } },
  { slug: "analyzer",        titleKey: "docs.section.analyzer",        body: { ru: analyzer_ru, en: analyzer_en } },
  { slug: "verdict-anatomy", titleKey: "docs.section.verdict_anatomy", body: { ru: verdict_ru,  en: verdict_en  } },
  { slug: "rubric",          titleKey: "docs.section.rubric",          body: { ru: rubric_ru,   en: rubric_en   } },
  { slug: "matrix",          titleKey: "docs.section.matrix",          body: { ru: matrix_ru,   en: matrix_en   } },
  { slug: "cabinet",         titleKey: "docs.section.cabinet",         body: { ru: cabinet_ru,  en: cabinet_en  } },
  { slug: "api-mcp",         titleKey: "docs.section.api",             body: { ru: api_ru,      en: api_en      } },
  { slug: "faq",             titleKey: "docs.section.faq",             body: { ru: faq_ru,      en: faq_en      } },
];

export const DOC_INDEX: DocBody = { ru: index_ru, en: index_en };

export const DEFAULT_DOC_SLUG = DOC_SECTIONS[0].slug;
