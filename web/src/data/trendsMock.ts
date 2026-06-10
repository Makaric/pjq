// PJQ — Тренды Аудитории: временные mock-данные для дашборда категорий (Витрина).
// ВРЕМЕННОЕ: генератор sin/cos-волн, пока не подключён реальный бэк
// (GET /api/v1/dashboard/categories + youtube_category_id backfill).
// Витрина = «не наши данные» (YouTube в целом) → видео нейтральные,
// международные, без страновой привязки. Подпись оси берётся из ts по локали.
export type Period = "day" | "week" | "month" | "year";
export type Metric = "views" | "likes" | "comments" | "subscribers";

export interface TopVideo {
  title: string;
  channel: string;
  views: number;
  thumbnail: string;
  id?: string;                        // YouTube video id (есть в реальных данных)
  deltaPerHour?: number;              // Δпросмотров/час (только в risingVideos)
}

export interface TrendPoint {
  bucket: string;                     // RU-fallback подпись (форматтер предпочитает ts)
  ts?: string;                        // ISO начала бакета (UTC) — для локализации оси
  values: Record<string, number>;     // categoryName -> value
  topVideos: TopVideo[];              // top-5 hot videos в этом бакете
  risingVideos?: TopVideo[];          // «на подъёме» — top по Δviews/час
}

export interface TrendSeries {
  period: Period;
  metric: Metric;
  categories: string[];               // categories desc by total
  points: TrendPoint[];
}

export const CATEGORIES = [
  "Music",
  "News & Politics",
  "Gaming",
  "Education",
  "Entertainment",
  "People & Blogs",
  "Science & Technology",
  "Comedy",
  "Sports",
  "Howto & Style",
  "Film & Animation",
  "Travel & Events",
  "Autos & Vehicles",
  "Pets & Animals",
  "Nonprofits & Activism"
];

const MONTHS_RU = ["Янв", "Фев", "Мар", "Апр", "Май", "Июн", "Июл", "Авг", "Сен", "Окт", "Ноя", "Дек"];
const WD_RU = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"]; // getUTCDay(): 0=Вс

// Нейтральные международные плейсхолдер-ролики (Витрина = глобальный YouTube,
// без страновой привязки; реальные ролики приходят из бэка в режиме «Наши данные»).
const getTopVideosForCategoryInBucket = (_bucket: string, _metric: string, multiplier: number): TopVideo[] => {
  return [
    {
      title: "Building a Neural Net From Scratch in an Afternoon",
      channel: "DeepLayer Labs",
      views: Math.floor(1250000 * multiplier),
      thumbnail: "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?q=80&w=200&auto=format&fit=crop"
    },
    {
      title: "World Tech Tour 2026: The Biggest Spring Releases",
      channel: "Frontier Daily",
      views: Math.floor(980000 * multiplier),
      thumbnail: "https://images.unsplash.com/photo-1546054454-aa26e2b734c7?q=80&w=200&auto=format&fit=crop"
    },
    {
      title: "I Shipped an Indie Hit Solo in 48 Hours",
      channel: "Solo Dev Diaries",
      views: Math.floor(740000 * multiplier),
      thumbnail: "https://images.unsplash.com/photo-1612287230202-1bf1d85d1bdf?q=80&w=200&auto=format&fit=crop"
    },
    {
      title: "Macro Cycles Explained: Why Rates Are Falling",
      channel: "Macro Lens",
      views: Math.floor(450000 * multiplier),
      thumbnail: "https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?q=80&w=200&auto=format&fit=crop"
    },
    {
      title: "The Aesthetics of Code: The Perfect 2026 Setup",
      channel: "Workspace & Craft",
      views: Math.floor(310000 * multiplier),
      thumbnail: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?q=80&w=200&auto=format&fit=crop"
    }
  ];
};

// Бакеты времени с ISO-датой (UTC), зеркалят серверную раскладку
// storage.dashboard_categories, чтобы ось Витрины и «Наших данных» совпадала.
const buildBuckets = (period: Period, hours = 0): { label: string; ts: string }[] => {
  const now = new Date();
  const out: { label: string; ts: string }[] = [];

  if (period === "day") {
    // Почасовая сетка: окно последних N часов = N бакетов по 1ч (зеркалит
    // storage._time_buckets). Последний бакет = текущий час.
    const n = [4, 8, 12, 16, 20, 24].includes(hours) ? hours : 24;
    const slot = new Date(now);
    slot.setUTCMinutes(0, 0, 0);
    const start = new Date(slot.getTime() - (n - 1) * 3600_000);
    for (let i = 0; i < n; i++) {
      const d = new Date(start.getTime() + i * 3600_000);
      out.push({ label: `${d.getUTCHours()}:00`, ts: d.toISOString() });
    }
  } else if (period === "week") {
    // Неделя = окно в днях (hours несёт число дней 2-7), последний день = сегодня.
    const nd = [2, 3, 4, 5, 6, 7].includes(hours) ? hours : 7;
    const d0 = new Date(now);
    d0.setUTCHours(0, 0, 0, 0);
    d0.setUTCDate(d0.getUTCDate() - (nd - 1));
    for (let i = 0; i < nd; i++) {
      const d = new Date(d0.getTime() + i * 86400_000);
      out.push({ label: WD_RU[d.getUTCDay()], ts: d.toISOString() });
    }
  } else if (period === "month") {
    // Месяц = окно в неделях (hours несёт число недель 2-4), последняя = текущая.
    const nw = [2, 3, 4].includes(hours) ? hours : 4;
    const wk0 = new Date(now);
    wk0.setUTCHours(0, 0, 0, 0);
    const dow = (wk0.getUTCDay() + 6) % 7; // понедельник = 0
    wk0.setUTCDate(wk0.getUTCDate() - dow - (nw - 1) * 7);
    for (let i = 0; i < nw; i++) {
      const d = new Date(wk0.getTime() + i * 7 * 86400_000);
      out.push({ label: `${String(d.getUTCDate()).padStart(2, "0")} ${MONTHS_RU[d.getUTCMonth()]}`, ts: d.toISOString() });
    }
  } else {
    // Год = окно в месяцах (hours несёт число месяцев 3/6/9/12), последний = текущий.
    const nm = [3, 6, 9, 12].includes(hours) ? hours : 12;
    for (let i = nm - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      out.push({ label: MONTHS_RU[d.getUTCMonth()], ts: d.toISOString() });
    }
  }
  return out;
};

// Генерация данных с волновыми функциями для органичного вида.
export const generateTrendData = (period: Period, metric: Metric, hours = 0): TrendSeries => {
  const buckets = buildBuckets(period, hours);
  const numPoints = buckets.length;

  const metricBase: Record<Metric, number> = {
    views: 400000,
    likes: 25000,
    comments: 1500,
    subscribers: 600
  };
  const pts: TrendPoint[] = buckets.map((b, idx) => {
    const rawValues: Record<string, number> = {};
    const t = idx / (numPoints - 1); // нормализованный временной индекс

    CATEGORIES.forEach((cat, cIdx) => {
      const shift = (cIdx * 5.3) % 2;
      const wave = Math.sin(t * Math.PI * 2 + shift) * 0.45;
      const noise = Math.cos(t * Math.PI * 6 + shift * 2) * 0.15;
      const baseMult = 1.0 + (cIdx % 5) * 0.4;

      const val = Math.max(
        Math.floor(metricBase[metric] * baseMult * (1.1 + wave + noise)),
        120
      );

      rawValues[cat] = val;
    });

    const viewsMultiplier = 0.5 + t * 0.8 + Math.sin(t * Math.PI) * 0.4;
    const topVideos = getTopVideosForCategoryInBucket(b.label, metric, viewsMultiplier);

    return {
      bucket: b.label,
      ts: b.ts,
      values: rawValues,
      topVideos
    };
  });

  return {
    period,
    metric,
    categories: [...CATEGORIES].sort((a, b) => {
      const sumA = pts.reduce((sum, pt) => sum + (pt.values[a] || 0), 0);
      const sumB = pts.reduce((sum, pt) => sum + (pt.values[b] || 0), 0);
      return sumB - sumA;
    }),
    points: pts
  };
};
