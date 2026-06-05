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
      title: "PJQ | Public Judgment Quotient — Media Reception Observability",
      desc: "Analyze audience reception of public videos. PJQ classifies comments into 7 stances, measures Mood-Net, and detects parasitic spam automatically.",
      path: "/",
    },
    ru: {
      title: "PJQ | Анализ общественного мнения и реакций на YouTube",
      desc: "Платформа для измерения медиа-резонанса. PJQ анализирует комментарии, определяет уровень поддержки (Mood-Net) и отсеивает ботов и самопиар.",
      path: "/",
    },
  },
  analyzer: {
    en: {
      title: "Seismograph Analyzer | PJQ",
      desc: "Input any public YouTube video URL and get an instant algorithmic verdict on audience stance and controversy.",
    },
    ru: {
      title: "Сейсмограф реакций | PJQ",
      desc: "Вставьте ссылку на YouTube-видео и получите алгоритмический вердикт о настроении аудитории и уровне резонанса.",
    },
  },
  matrix: {
    en: {
      title: "Audience Trends | PJQ",
      desc: "Explore how audience interest in YouTube categories shifts over time — number of analyses, average mood and polarization across categories.",
      path: "/trends",
    },
    ru: {
      title: "Тренды Аудитории | PJQ",
      desc: "Как меняется интерес аудитории к категориям YouTube во времени — число анализов, среднее настроение и поляризация по категориям.",
      path: "/trends",
    },
  },
  rubric: {
    en: {
      title: "Stance Classification Rubric | PJQ",
      desc: "Official documentation of the 7-category stance rubric used by PJQ: SUP, AGA, NEU, OFF, THIN, SUS, and AGN.",
    },
    ru: {
      title: "Рубрика классификации | PJQ",
      desc: "Официальная документация 7 категорий, по которым PJQ анализирует реакции: Поддержка, Против, Нейтрально, Оффтоп, Спам и другие.",
    },
  },
  docs: {
    en: {
      title: "User Guide | PJQ",
      desc: "Practical guide to PJQ: how to launch analysis, read the verdict, understand the 7 stance categories, and use the API/MCP. Privacy-by-default.",
    },
    ru: {
      title: "Руководство пользователя | PJQ",
      desc: "Практическое руководство по PJQ: запуск анализа, чтение вердикта, 7 категорий позиций, использование API/MCP. Приватность по умолчанию.",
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
