import type { Lang } from "../i18n";

export interface SeoEntry {
  title: string;
  desc: string;
  /** When true, page is excluded from indexing via robots meta tag. */
  noindex?: boolean;
  /** Path component appended to base origin for canonical/og:url. Defaults to `/${tab}`. */
  path?: string;
}

// en обязателен (источник отката), остальные языки опциональны — пока мета на
// них не залита, getSeoEntry откатывается на en.
type SeoLangMap = { en: SeoEntry } & Partial<Record<Lang, SeoEntry>>;

export const SEO_META: Record<string, SeoLangMap> = {
  landing: {
    en: {
      title: "Analyze YouTube Comments — Audience Sentiment | PJQ",
      desc: "PJQ reads the comments under any YouTube video and shows how the audience truly received it: sentiment, support vs disagreement, and bot & spam filtering. Public Judgment Quotient.",
      path: "/",
    },
    ru: {
      title: "Анализ комментариев и реакции аудитории YouTube | PJQ",
      desc: "PJQ читает комментарии под YouTube-видео и показывает, как аудитория реально приняла ролик: настроение, поддержка против несогласия, отсев ботов и спама.",
      path: "/",
    },
  },
  analyzer: {
    en: {
      title: "YouTube Comment Sentiment Analyzer | PJQ",
      desc: "Paste any public YouTube URL and get an instant read on audience sentiment — support vs disagreement, controversy, and the share of bots & spam.",
    },
    ru: {
      title: "Анализ настроения комментариев YouTube | PJQ",
      desc: "Вставьте ссылку на YouTube-видео — мгновенный разбор настроения аудитории: поддержка против несогласия, спорность и доля ботов и спама.",
    },
  },
  matrix: {
    en: {
      title: "YouTube Audience Trends & Sentiment | PJQ",
      desc: "Track how audience sentiment and polarization shift across YouTube categories over time — a live dashboard of how the public receives content.",
      path: "/trends",
    },
    ru: {
      title: "Тренды аудитории и настроений YouTube | PJQ",
      desc: "Как меняются настроение и поляризация аудитории по категориям YouTube во времени — живой дашборд того, как публика принимает контент.",
      path: "/trends",
    },
  },
  rubric: {
    en: {
      title: "How We Classify YouTube Comments — 7 Stances | PJQ",
      desc: "How PJQ sorts every YouTube comment into 7 stances — support, disagreement, neutral, off-topic, spam and bots — to measure real audience opinion.",
    },
    ru: {
      title: "Как мы классифицируем комментарии — 7 позиций | PJQ",
      desc: "Как PJQ относит каждый YouTube-комментарий к одной из 7 позиций — поддержка, против, нейтрально, оффтоп, спам и боты — чтобы измерить реальное мнение.",
    },
  },
  docs: {
    en: {
      title: "User Guide — How to Analyze YouTube Comments | PJQ",
      desc: "How to analyze YouTube audience reception with PJQ: launch an analysis, read the verdict, understand the 7 stance categories, and use the API/MCP.",
    },
    ru: {
      title: "Руководство — как анализировать комментарии | PJQ",
      desc: "Как анализировать реакцию аудитории YouTube в PJQ: запуск анализа, чтение вердикта, 7 категорий позиций, использование API/MCP.",
    },
  },
  legal: {
    en: {
      title: "Legal Documents | PJQ",
      desc: "Privacy Policy, Terms of Service, Disclaimer, and Cookie Policy for pjq.life.",
    },
    ru: {
      title: "Юридические документы | PJQ",
      desc: "Политика приватности, пользовательское соглашение, отказ от ответственности и политика cookie для pjq.life.",
    },
  },
  cabinet: {
    en: {
      title: "Cabinet | PJQ",
      desc: "Your PJQ workspace: balance, API key, analysis history. Private user area.",
      noindex: true,
    },
    ru: {
      title: "Кабинет | PJQ",
      desc: "Личный кабинет PJQ: баланс, API-ключ, история анализов. Приватная зона.",
      noindex: true,
    },
  },
  flightlog: {
    en: {
      title: "Flight Log — Roadmap | PJQ",
      desc: "Where PJQ is and where it's heading: what's shipped, what's in flight, what's on the radar and on the horizon. Public roadmap.",
      path: "/flightlog",
    },
    ru: {
      title: "Полётный лист — Дорожная карта | PJQ",
      desc: "Где PJQ сейчас и куда движется: что отгружено, что в полёте, что на радаре и на горизонте. Публичная дорожная карта.",
      path: "/flightlog",
    },
  },
  contact: {
    en: {
      title: "Contact | PJQ",
      desc: "Get in touch with the PJQ team — general questions, privacy, legal and refund requests.",
      path: "/contact",
    },
    ru: {
      title: "Контакты | PJQ",
      desc: "Связаться с командой PJQ — общие вопросы, приватность, юридические обращения и возвраты.",
      path: "/contact",
    },
  },
};

export function getSeoEntry(tab: string, lang: Lang): SeoEntry {
  const record = SEO_META[tab] ?? SEO_META.landing;
  return record[lang] ?? record.en;
}
