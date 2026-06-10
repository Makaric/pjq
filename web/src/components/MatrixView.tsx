import { useState, useEffect, useMemo } from "react";
import {
  Compass,
  HelpCircle,
  Maximize2,
  Eye,
  ThumbsUp,
  MessageSquare,
  UserPlus,
  Video,
  BarChart2,
  ListFilter,
  Activity,
  Zap,
  Layers,
  Database,
  Sparkles,
  Globe,
  Lock,
  Search,
  X,
  Check,
  ChevronDown,
  Flame,
} from "lucide-react";
import {
  Period,
  Metric,
  TrendPoint,
  TopVideo,
  generateTrendData,
} from "../data/trendsMock";
import {
  getDashboardCategories,
  getYoutubeTrends,
  getRegionTrends,
  getAvailableRegions,
} from "../api/client";
import { useI18n } from "../i18n";
import { useAuth } from "../auth/AuthContext";
import TrendChart from "./TrendChart";
import ShareMenu from "./ShareMenu";

// Источник данных: Витрина (демо-генератор) или Наши данные (реальный бэк PJQ).
type Source = "demo" | "live";
// PJQ-родные метрики (только для режима «Наши данные»).
type PjqMetric = "analyses" | "mood" | "controversy";

// Унифицированная форма для рендера (и демо, и live приводятся к ней).
interface Series {
  categories: string[];
  points: TrendPoint[];
  stacked: boolean;
}

// Color palette for 15 categories (Muted multi-hue, beautiful on dark canvas)
const CATEGORY_COLORS: Record<string, string> = {
  "Music": "#10b981",
  "News & Politics": "#3b82f6",
  "Gaming": "#8b5cf6",
  "Education": "#f59e0b",
  "Entertainment": "#ec4899",
  "People & Blogs": "#14b8a6",
  "Science & Technology": "#6366f1",
  "Comedy": "#f43f5e",
  "Sports": "#06b6d4",
  "Howto & Style": "#eab308",
  "Film & Animation": "#a855f7",
  "Travel & Events": "#f97316",
  "Autos & Vehicles": "#64748b",
  "Pets & Animals": "#84cc16",
  "Nonprofits & Activism": "#d946ef"
};

// Иконки метрик (лейблы — через i18n: trends.metric.* / trends.pjq.*).
const METRIC_ICONS: Record<Metric, any> = {
  views: Eye,
  likes: ThumbsUp,
  comments: MessageSquare,
  subscribers: UserPlus,
};
// Витрина (реальный YouTube API) — views/likes/comments из statistics; подписчиков
// per-категория API не отдаёт, поэтому subscribers в Витрине нет.
const DEMO_METRICS: Metric[] = ["views", "likes", "comments"];

const PJQ_METRIC_ICONS: Record<PjqMetric, any> = {
  analyses: Layers,
  mood: Activity,
  controversy: Zap,
};
const PJQ_METRICS: PjqMetric[] = ["analyses", "mood", "controversy"];

const PERIODS: Period[] = ["day", "week", "month", "year"];

// Региональная фича: выбор стран (max 5 в пачке). Список регионов тянем с бэка
// (все ~111), имена локализуем через Intl.DisplayNames, флаг — из ISO-кода.
const REGION_PACK_MAX = 5;
// Выбор стран переживает перезагрузку и смену вкладки (localStorage).
const REGIONS_STORAGE_KEY = "pjq-trends-regions";
const readStoredRegions = (): string[] => {
  try {
    const raw = localStorage.getItem(REGIONS_STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr)
      ? arr.filter((x) => typeof x === "string").slice(0, REGION_PACK_MAX)
      : [];
  } catch {
    return [];
  }
};
const flagEmoji = (code: string): string =>
  code.length === 2
    ? String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
    : "🏳️";

const EMPTY_SERIES: Series = { categories: [], points: [], stacked: false };

// Showcase-дефолты для ПЕРВОЙ загрузки / незалогиненного зрителя: день · прирост ·
// линейная шкала — «живой» вид (часовой прирост за сутки, выбор VoidNomad). Для
// залогиненных эти значения перетираются их сохранённым выбором (см. VIEW_PREFS_KEY).
const VIEW_DEFAULTS = {
  period: "day" as Period,
  valueMode: "growth" as "total" | "growth",
  logScale: false,
  metric: "views" as Metric,
};
// Вид (период/режим/шкала/метрика) персистится ТОЛЬКО для залогиненных (как и выбор
// стран). Анонимный зритель всегда стартует с showcase-дефолтов.
const VIEW_PREFS_KEY = "pjq-trends-view";
const readStoredViewPrefs = (authed: boolean): Partial<typeof VIEW_DEFAULTS> => {
  if (!authed) return {};
  try {
    const raw = localStorage.getItem(VIEW_PREFS_KEY);
    const o = raw ? JSON.parse(raw) : null;
    return o && typeof o === "object" ? o : {};
  } catch {
    return {};
  }
};

// «Круглый» потолок шкалы: 1/2/2.5/5/10 × 10^n ≥ x — чтобы метки оси были
// ровные (0, 2, 4, 6, 8 млн), а не 0, 1.8, 3.6, 5.3, 7.1.
const niceNum = (x: number): number => {
  if (!isFinite(x) || x <= 0) return 1;
  const base = Math.pow(10, Math.floor(Math.log10(x)));
  const f = x / base;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * base;
};

// Backend TrendPoint → фронтовый TrendPoint (bucket_ts → ts для локализации оси).
const mapBackendPoints = (
  pts: {
    bucket: string; bucket_ts?: string; values: Record<string, number>;
    topVideos: TopVideo[]; risingVideos?: TopVideo[];
  }[],
): TrendPoint[] =>
  pts.map((p) => ({
    bucket: p.bucket, ts: p.bucket_ts, values: p.values,
    topVideos: p.topVideos, risingVideos: p.risingVideos ?? [],
  }));

export default function MatrixView() {
  const { t, lang } = useI18n();
  const { apiKey } = useAuth();
  // RU/EN-лейбл категории: ключ trends.cat.<EN-имя>; fallback — само EN-имя.
  const catLabel = (cat: string): string => {
    const key = `trends.cat.${cat}`;
    const v = t(key);
    return v === key ? cat : v;
  };
  const metricFull = (m: Metric): string => t(`trends.metric.${m}.full`);
  const metricShort = (m: Metric): string => t(`trends.metric.${m}.short`);
  const pjqFull = (m: PjqMetric): string => t(`trends.pjq.${m}.full`);
  const pjqShort = (m: PjqMetric): string => t(`trends.pjq.${m}.short`);

  // Локализованная подпись бакета из ISO-даты (UTC) по текущему периоду/языку.
  // ts приходит и из демо-генератора, и из бэка (bucket_ts) — ось одинакова.
  const fmtBucket = (per: Period, ts?: string, fallback?: string): string => {
    if (!ts) return fallback ?? "";
    const d = new Date(ts.endsWith("Z") ? ts : ts + "Z");
    if (isNaN(d.getTime())) return fallback ?? "";
    const loc = lang === "ru" ? "ru-RU" : "en-US";
    if (per === "day") return `${d.getUTCHours()}:00`; // часы 0:00..20:00
    if (per === "week") return d.toLocaleDateString(loc, { weekday: "short", timeZone: "UTC" });
    if (per === "month") return d.toLocaleDateString(loc, { day: "2-digit", month: "short", timeZone: "UTC" });
    return d.toLocaleDateString(loc, { month: "short", timeZone: "UTC" }); // year
  };

  // Одноразовая гидрация вида на маунте: залогиненный — из localStorage, аноним — {}.
  // apiKey синхронен на маунте (AuthContext инициализирует его из localStorage), так
  // что флэша дефолтов не будет. []-деп намеренно: гидрируем ровно раз.
  const storedView = useMemo(() => readStoredViewPrefs(!!apiKey), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [source, setSource] = useState<Source>("demo");
  const [period, setPeriod] = useState<Period>(
    storedView.period && PERIODS.includes(storedView.period) ? storedView.period : VIEW_DEFAULTS.period,
  );
  const [metric, setMetric] = useState<Metric>(                   // демо
    storedView.metric && DEMO_METRICS.includes(storedView.metric) ? storedView.metric : VIEW_DEFAULTS.metric,
  );
  const [pjqMetric, setPjqMetric] = useState<PjqMetric>("analyses"); // live
  const [valueMode, setValueMode] = useState<"total" | "growth">( // объём | прирост
    storedView.valueMode === "total" || storedView.valueMode === "growth" ? storedView.valueMode : VIEW_DEFAULTS.valueMode,
  );
  const [logScale, setLogScale] = useState(                       // линейн. | лог
    typeof storedView.logScale === "boolean" ? storedView.logScale : VIEW_DEFAULTS.logScale,
  );
  const [isExpanded, setIsExpanded] = useState(false);
  const [disabledCategories, setDisabledCategories] = useState<string[]>([]);
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const [selectedBucketPoint, setSelectedBucketPoint] = useState<number | null>(4);
  const [isLoading, setIsLoading] = useState(false);

  // Live (наши данные) + Showcase (реальный YouTube) — данные с бэка.
  const [liveSeries, setLiveSeries] = useState<Series | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveLocked, setLiveLocked] = useState(false); // «Наши данные» без токена → locked
  const [videosCounted, setVideosCounted] = useState(0);
  const [ytSeries, setYtSeries] = useState<Series | null>(null); // null → синтетика-заглушка
  const [ytSnapshots, setYtSnapshots] = useState(-1); // -1 = ещё не загружено (без амбер-флэша)
  // Региональная фича (поверх Витрины): корзина стран (пусто = весь мир/GLOBAL).
  const [selectedRegions, setSelectedRegions] = useState<string[]>(() => readStoredRegions());
  const [regionSeries, setRegionSeries] = useState<Series | null>(null);
  const [regionLocked, setRegionLocked] = useState(false);
  const [regionNote, setRegionNote] = useState<string | null>(null);
  const [availableRegions, setAvailableRegions] = useState<string[]>([]);
  const [regionPickerOpen, setRegionPickerOpen] = useState(false);
  const [regionSearch, setRegionSearch] = useState("");
  // Поповер-подсказка «как читать график» (разбор источников/метрик/режимов).
  const [helpOpen, setHelpOpen] = useState(false);
  // Дропдаун-окно по уровням: какой период сейчас раскрыт (null = закрыто).
  const [openPicker, setOpenPicker] = useState<Period | null>(null);
  // Значение окна на каждом уровне (в его под-единице): день=часы, неделя=дни,
  // месяц=недели, год=месяцы. Бэк (hours-параметр) интерпретирует по периоду.
  const [dayWindow, setDayWindow] = useState<number>(24);   // часы 4-24
  const [weekDays, setWeekDays] = useState<number>(7);      // дни 2-7
  const [monthWeeks, setMonthWeeks] = useState<number>(4);  // недели 2-4
  const [yearMonths, setYearMonths] = useState<number>(12); // месяцы 3/6/9/12
  const levelValue: Record<Period, number> = {
    day: dayWindow, week: weekDays, month: monthWeeks, year: yearMonths,
  };
  const levelSpan = levelValue[period]; // окно текущего уровня → бэк/мок

  // Имена стран по локали (без хардкода списка). of() может бросить на чудо-кодах.
  const regionName = useMemo(() => {
    let dn: Intl.DisplayNames | null = null;
    try {
      dn = new Intl.DisplayNames([lang === "ru" ? "ru" : "en"], { type: "region" });
    } catch {
      dn = null;
    }
    return (code: string): string => {
      try {
        return dn?.of(code) || code;
      } catch {
        return code;
      }
    };
  }, [lang]);

  // Список доступных регионов — один раз.
  useEffect(() => {
    getAvailableRegions()
      .then((d) => setAvailableRegions(d.regions || []))
      .catch(() => setAvailableRegions([]));
  }, []);

  // Персист выбора стран — переживает перезагрузку и смену вкладки.
  useEffect(() => {
    try {
      localStorage.setItem(REGIONS_STORAGE_KEY, JSON.stringify(selectedRegions));
    } catch {
      // private mode / quota — не критично
    }
  }, [selectedRegions]);

  // Регион — токен-фича: без авторизации сбрасываем выбор (и при logout).
  useEffect(() => {
    if (!apiKey) {
      setSelectedRegions([]);
      setRegionPickerOpen(false);
    }
  }, [apiKey]);

  // Персист вида для залогиненных. Аноним не пишем — он всегда на showcase-дефолтах.
  // На маунте состояние уже = (сохранённый вид | дефолты), так что первая запись не
  // перетирает чужой выбор.
  useEffect(() => {
    if (!apiKey) return;
    try {
      localStorage.setItem(
        VIEW_PREFS_KEY,
        JSON.stringify({ period, valueMode, logScale, metric }),
      );
    } catch {
      // private mode / quota — не критично
    }
  }, [apiKey, period, valueMode, logScale, metric]);

  // Логаут → возврат к showcase-дефолтам (вид — фича залогиненного, как и регионы).
  useEffect(() => {
    if (apiKey) return;
    setPeriod(VIEW_DEFAULTS.period);
    setValueMode(VIEW_DEFAULTS.valueMode);
    setLogScale(VIEW_DEFAULTS.logScale);
    setMetric(VIEW_DEFAULTS.metric);
  }, [apiKey]);

  // Регионы для пикера: локализованные имена, фильтр поиска, алфавит.
  const filteredRegions = useMemo(() => {
    const q = regionSearch.trim().toLowerCase();
    return availableRegions
      .map((c) => ({ code: c, name: regionName(c) }))
      .filter((x) => !q || x.name.toLowerCase().includes(q) || x.code.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, lang === "ru" ? "ru" : "en"));
  }, [availableRegions, regionSearch, regionName, lang]);

  const isLive = source === "live";
  const regionMode = !isLive && selectedRegions.length > 0;

  // Синтетическая заглушка Витрины на холодный старт (пока ютуб-срезы не набрались).
  const demoFallback: Series = useMemo(() => {
    const d = generateTrendData(period, metric, levelSpan);
    return { categories: d.categories, points: d.points, stacked: true };
  }, [period, metric, levelSpan]);

  // Наши данные: фетч PJQ-метрик при смене source/period/pjqMetric. Гейт — токены.
  useEffect(() => {
    if (!isLive) return;
    if (!apiKey) { setLiveLocked(true); setLiveSeries(null); setIsLoading(false); return; }
    let cancelled = false;
    setIsLoading(true);
    setLiveError(null);
    setLiveLocked(false);
    getDashboardCategories(period, pjqMetric, levelSpan, apiKey)
      .then((d) => {
        if (cancelled) return;
        setLiveLocked(false);
        setLiveSeries({ categories: d.categories, stacked: d.stacked, points: mapBackendPoints(d.points) });
        setVideosCounted(d.videos_counted);
      })
      .catch((e: any) => {
        if (cancelled) return;
        if (e?.status === 401 || e?.status === 402) {
          setLiveLocked(true);
          setLiveSeries(null);
        } else {
          setLiveError(e?.message || t("trends.error.title"));
          setLiveSeries({ ...EMPTY_SERIES });
        }
      })
      .finally(() => {
        setIsLoading(false); // сбрасываем всегда, иначе отменённый фетч оставит скелетон
      });
    return () => {
      cancelled = true;
    };
  }, [isLive, period, pjqMetric, levelSpan, apiKey]);

  // Витрина: фетч реальных ютуб-трендов; snapshots=0 → синтетика-заглушка.
  useEffect(() => {
    if (isLive) return;
    let cancelled = false;
    setIsLoading(true);
    getYoutubeTrends(period, metric, levelSpan)
      .then((d) => {
        if (cancelled) return;
        setYtSnapshots(d.snapshots);
        setYtSeries(d.snapshots > 0
          ? { categories: d.categories, stacked: d.stacked, points: mapBackendPoints(d.points) }
          : null);
      })
      .catch(() => {
        if (!cancelled) { setYtSeries(null); setYtSnapshots(0); }
      })
      .finally(() => {
        setIsLoading(false); // сбрасываем всегда, иначе отменённый фетч оставит скелетон
      });
    return () => {
      cancelled = true;
    };
  }, [isLive, period, metric, levelSpan]);

  // Регион: фетч кэша по корзине стран (гейт — баланс токенов на бэке).
  useEffect(() => {
    if (isLive || selectedRegions.length === 0) {
      setRegionSeries(null);
      setRegionLocked(false);
      return;
    }
    if (!apiKey) {
      setRegionLocked(true);
      setRegionSeries(null);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    setRegionNote(null);
    getRegionTrends(period, metric, selectedRegions, apiKey, levelSpan)
      .then((d) => {
        if (cancelled) return;
        setRegionLocked(false);
        setRegionSeries({ categories: d.categories, stacked: d.stacked, points: mapBackendPoints(d.points) });
      })
      .catch((e: any) => {
        if (cancelled) return;
        if (e?.status === 402) {
          setRegionLocked(true);
          setRegionSeries(null);
        } else {
          setRegionNote(e?.message || "ошибка");
          setRegionSeries({ ...EMPTY_SERIES });
        }
      })
      .finally(() => {
        setIsLoading(false); // сбрасываем всегда, иначе отменённый фетч оставит скелетон
      });
    return () => {
      cancelled = true;
    };
  }, [isLive, period, metric, selectedRegions, apiKey, levelSpan]);

  const baseData: Series = isLive
    ? (liveSeries ?? EMPTY_SERIES)
    : (regionMode ? (regionSeries ?? EMPTY_SERIES) : (ytSeries ?? demoFallback));

  // mood/controversy — ограниченные ratio-метрики [-1..1]/[0..1]; прирост и лог к ним
  // не применяем (они и так читаемы). Остальное (views/likes/comments/analyses) — счётное.
  const isRatioMetric = isLive && (pjqMetric === "mood" || pjqMetric === "controversy");
  const supportsTransforms = !isRatioMetric;
  const growth = valueMode === "growth" && supportsTransforms;
  const useLog = logScale && supportsTransforms;

  // Режим «Прирост»: на каждом шаге показываем прибавку метрики (delta к прошлому
  // бакету), а не накопленную гору в миллиардах. Это оживляет «плоские» абсолюты:
  // часовой прирост — миллионы с заметной вариацией, а не +0.3% к 1.3 млрд.
  // Отток видео из чарта (delta<0) не штрафуем — прирост ≥0; первый бакет без базы.
  const data: Series = growth
    ? {
        ...baseData,
        points: baseData.points.map((p, i) => {
          if (i === 0) return { ...p, values: {} };
          const prev = baseData.points[i - 1].values;
          const vals: Record<string, number> = {};
          for (const [cat, v] of Object.entries(p.values)) {
            if (prev[cat] === undefined) continue; // нет базы → разрыв
            const d = (v as number) - prev[cat];
            if (d > 0) vals[cat] = d;
          }
          return { ...p, values: vals };
        }),
      }
    : baseData;

  // Лог-шкала несовместима со стеком (стек суммирует, лог искажает) → в лог-режиме
  // рисуем наложенные линии, чтобы мелкие категории вылезли из-под доминирующей.
  const stacked = data.stacked && !useLog;

  // Авто-выбор последнего бакета с данными — иначе Детализация эфира пустует
  // (свежие срезы садятся в последние бакеты, а дефолтная точка была ранней).
  useEffect(() => {
    // Последний бакет с данными = правый край (текущий момент).
    const withData = data.points
      .map((p, i) => (((p.topVideos && p.topVideos.length) || Object.keys(p.values).length) ? i : -1))
      .filter((i) => i >= 0);
    if (withData.length) setSelectedBucketPoint(withData[withData.length - 1]);
  }, [data]);

  const toggleCategory = (catName: string) => {
    setDisabledCategories((prev) =>
      prev.includes(catName) ? prev.filter((c) => c !== catName) : [...prev, catName]
    );
  };

  const handleResetFilters = () => setDisabledCategories([]);

  const switchSource = (next: Source) => {
    if (next === source) return;
    setSource(next);
    setDisabledCategories([]);
    setSelectedBucketPoint(4);
  };

  const toggleRegion = (code: string) => {
    setSelectedRegions((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      if (prev.length >= REGION_PACK_MAX) return prev; // пачка max 5
      return [...prev, code];
    });
    setDisabledCategories([]);
  };

  // ── Форматирование значений ──────────────────────────────────────────────
  const formatValue = (val: number): string => {
    if (isLive && pjqMetric === "mood") {
      return `${val >= 0 ? "+" : ""}${val.toFixed(2)}`;
    }
    if (isLive && pjqMetric === "controversy") {
      return val.toFixed(2);
    }
    const mSuffix = lang === "ru" ? " млн" : "M";
    const kSuffix = lang === "ru" ? " тыс." : "K";
    if (Math.abs(val) >= 1000000) {
      const m = val / 1000000;
      return `${Number.isInteger(m) ? m : m.toFixed(1)}${mSuffix}`; // 8 млн / 1.5 млн
    }
    if (Math.abs(val) >= 1000) return `${(val / 1000).toFixed(0)}${kSuffix}`;
    return val.toString();
  };

  // ── Layout / категории ───────────────────────────────────────────────────
  const numPoints = data.points.length;
  // Текущий момент = последний бакет с данными (правый край). По нему ранжируем
  // лидер→аутсайдер, чтобы порядок стека и цифры справа совпадали.
  let currentIdx = numPoints - 1;
  for (let i = numPoints - 1; i >= 0; i--) {
    if (Object.keys(data.points[i].values).length) { currentIdx = i; break; }
  }
  const rankedCategories = currentIdx >= 0
    ? [...data.categories].sort(
        (a, b) => (data.points[currentIdx].values[b] || 0) - (data.points[currentIdx].values[a] || 0)
      )
    : data.categories;
  const visibleCategories = isExpanded ? rankedCategories : rankedCategories.slice(0, 5);
  const activeCategories = visibleCategories.filter((cat) => !disabledCategories.includes(cat));
  const pointTotals = data.points.map((pt) =>
    activeCategories.reduce((sum, cat) => sum + (pt.values[cat] || 0), 0)
  );
  const maxTotal = Math.max(...pointTotals, 1);

  // Категории без единой точки данных в окне — «нет в тренде» (ниши вроде Авто/
  // Животные часто не попадают в mostPopular). Честно метим их в легенде, чтобы
  // плоский ноль не читался как баг сбора.
  const catsWithData = new Set<string>();
  for (const pt of data.points) {
    for (const c of data.categories) {
      if ((pt.values[c] || 0) > 0) catsWithData.add(c);
    }
  }

  // Y-домен: stacked-счётчик [0..maxTotal]; mood [-1..1]; controversy [0..1].
  let yLo = 0;
  // Круглая шкала: ¼-шаг округляем до приятного, потолок = 4 шага (метки ровные).
  let yHi = niceNum(maxTotal / 4) * 4;
  let yScale: "linear" | "log" = "linear";
  if (isLive && pjqMetric === "mood") {
    yLo = -1;
    yHi = 1;
  } else if (isLive && pjqMetric === "controversy") {
    yLo = 0;
    yHi = 1;
  } else if (useLog) {
    // Лог: домен = [10^floor(min), 10^ceil(max)] по ИНДИВИДУАЛЬНЫМ значениям категорий
    // (не по стек-сумме) — тогда и Music (млрд), и Education (сотни тыс) видны разом.
    let mn = Infinity;
    let mx = 0;
    for (const pt of data.points) {
      for (const cat of activeCategories) {
        const v = pt.values[cat];
        if (v && v > 0) {
          if (v < mn) mn = v;
          if (v > mx) mx = v;
        }
      }
    }
    if (isFinite(mn) && mx > 0) {
      // Пол = степень 10 снизу (тики лога — степени десятки). Потолок не до пустой
      // 10^ceil-декады, а «приятное» 1/2/2.5/5×10^k чуть выше max → лог-линии
      // заполняют высоту плотнее, без пустой полосы сверху.
      yLo = Math.pow(10, Math.floor(Math.log10(mn)));
      yHi = niceNum(mx);
      if (yHi <= yLo) yHi = yLo * 10; // вырожденный случай (mn≈mx на степени 10)
      yScale = "log";
    }
  }

  // Порядок укладки стека: activeCategories отсортирован по убыванию (лидер первый).
  // Разворачиваем, чтобы лидер оказался СВЕРХУ стека, мелочь — внизу.
  const stackOrder = stacked ? [...activeCategories].reverse() : activeCategories;

  const activeBucketPoint = selectedBucketPoint !== null ? data.points[selectedBucketPoint] : null;

  const metricUnit = isLive ? pjqShort(pjqMetric) : metricShort(metric);
  const scaleHint = isLive && pjqMetric === "mood"
    ? t("trends.scale.mood")
    : isLive && pjqMetric === "controversy"
      ? t("trends.scale.controversy")
      : useLog
        ? `${t("trends.yscale.log")} · ${formatValue(yLo)}–${formatValue(yHi)} ${metricUnit}`
        : `${t("trends.scale.max")} ${formatValue(maxTotal)} ${metricUnit}${growth ? ` · ${t("trends.mode.growth")}` : ""}`;

  const noLiveData = isLive && !isLoading && activeCategories.length === 0 && !liveError;

  return (
    <div className="space-y-8 py-6 font-sans text-zinc-300" id="trends-dashboard">

      {/* 1. Dashboard Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-mono tracking-widest text-emerald-400 uppercase font-bold">
              {t("trends.watchtower")}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-sans text-white tracking-tight">
            {t("trends.title")}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 font-sans leading-relaxed">
            {isLive ? t("trends.desc.live") : t("trends.desc.demo")}
          </p>
        </div>

        {/* Source toggle: Витрина (бесплатно) / Наши данные (за токены) */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center rounded-lg border border-zinc-800 bg-zinc-900/60 p-0.5">
            <button
              onClick={() => switchSource("demo")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-md transition-all cursor-pointer ${
                !isLive ? "bg-zinc-800 text-emerald-400 font-bold shadow-inner" : "text-zinc-400 hover:text-white"
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {t("trends.source.demo")}
            </button>
            <button
              onClick={() => switchSource("live")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-md transition-all cursor-pointer ${
                isLive ? "bg-zinc-800 text-emerald-400 font-bold shadow-inner" : "text-zinc-400 hover:text-white"
              }`}
            >
              <Database className="h-3 w-3" />
              {t("trends.source.live")}
            </button>
          </div>

          <ShareMenu
            align="right"
            text={`PJQ — ${t("trends.title")}: ${isLive ? t("trends.source.live") : t("trends.source.demo")}`}
          />

          {/* Подсказка «как читать график» — в общей шапке, видна в обоих режимах
              (Витрина и Наши данные). Поповер z-50 поверх панели управления. */}
          <div className="relative shrink-0">
            <button
              onClick={() => setHelpOpen((o) => !o)}
              aria-label={t("trends.help.aria")}
              title={t("trends.help.aria")}
              className={`flex h-[34px] w-[34px] items-center justify-center rounded-lg border transition-all cursor-pointer ${
                helpOpen
                  ? "bg-zinc-800 text-emerald-400 border-zinc-700"
                  : "bg-zinc-900/60 text-zinc-400 border-zinc-800 hover:text-emerald-400 hover:border-zinc-700"
              }`}
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            {helpOpen && (
              <div className="fixed inset-0 z-50" onClick={() => setHelpOpen(false)} />
            )}
            {helpOpen && (
              <div className="absolute top-full right-0 mt-1.5 z-50 w-80 max-w-[calc(100vw-2rem)] bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl shadow-black/50 p-3.5 space-y-3 text-left">
                <div className="flex items-center justify-between gap-2 border-b border-zinc-900 pb-2">
                  <span className="text-xs font-bold font-sans text-white flex items-center gap-1.5">
                    <HelpCircle className="h-3.5 w-3.5 text-emerald-400" /> {t("trends.help.title")}
                  </span>
                  <button onClick={() => setHelpOpen(false)} className="text-zinc-500 hover:text-white">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-0.5">
                  {(["source", "metric", "mode", "scale", "step", "region", "chart"] as const).map((k) => (
                    <div key={k} className="space-y-0.5">
                      <p className="text-[10.5px] font-mono text-emerald-400 uppercase tracking-wider font-bold">
                        {t(`trends.help.${k}.h`)}
                      </p>
                      <p className="text-[11px] text-zinc-400 leading-relaxed font-sans normal-case tracking-normal">
                        {t(`trends.help.${k}.b`)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Honest mode banner */}
      {!isLive ? (
        ytSnapshots > 0 ? (
          <div className="flex items-center gap-2 text-[10.5px] font-mono text-emerald-400/80 bg-emerald-500/5 border border-emerald-500/15 rounded-lg px-3 py-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>{t("trends.banner.youtube.pre")} {ytSnapshots}. {t("trends.banner.youtube.post")}</span>
          </div>
        ) : ytSnapshots < 0 ? (
          <div className="flex items-center gap-2 text-[10.5px] font-mono text-zinc-500 bg-zinc-900/40 border border-zinc-800 rounded-lg px-3 py-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0 animate-pulse" />
            <span>{t("trends.banner.demo")}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[10.5px] font-mono text-amber-500/80 bg-amber-500/5 border border-amber-500/15 rounded-lg px-3 py-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>{t("trends.banner.demo")}</span>
          </div>
        )
      ) : (
        <div className="flex items-center gap-2 text-[10.5px] font-mono text-emerald-400/80 bg-emerald-500/5 border border-emerald-500/15 rounded-lg px-3 py-2">
          <Database className="h-3.5 w-3.5 shrink-0" />
          <span>{t("trends.banner.live.pre")} {videosCounted}. {t("trends.banner.live.post")}</span>
        </div>
      )}

      {/* Region picker (только в Витрине) */}
      {!isLive && (
        <div className="bg-zinc-950 border border-zinc-900 p-3 rounded-xl space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-emerald-400" /> {t("trends.region.label")}
              <span className="text-zinc-600 normal-case tracking-normal">· {t("trends.region.cap")}</span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 relative">
            {/* выбранные страны — чипы, клик убирает (сброс в карточку) */}
            {selectedRegions.map((code) => (
              <button
                key={code}
                onClick={() => toggleRegion(code)}
                title={regionName(code)}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono rounded-md border bg-zinc-800 text-emerald-400 border-zinc-700 font-bold transition-all cursor-pointer hover:border-rose-500/40 group"
              >
                {flagEmoji(code)} {regionName(code)}
                <X className="h-3 w-3 opacity-50 group-hover:opacity-100 group-hover:text-rose-400" />
              </button>
            ))}

            {/* свёрнутый триггер: Whole world (если пусто) / + страна */}
            {selectedRegions.length < REGION_PACK_MAX && (
              <button
                onClick={() => setRegionPickerOpen((o) => !o)}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono rounded-md border transition-all cursor-pointer ${
                  selectedRegions.length === 0
                    ? "bg-zinc-800 text-emerald-400 border-zinc-700 font-bold"
                    : "bg-zinc-900/40 text-zinc-300 border-zinc-800 border-dashed hover:text-white hover:border-zinc-700"
                }`}
              >
                <Globe className="h-3 w-3" />
                {selectedRegions.length === 0 ? t("trends.region.world") : t("trends.region.add")}
              </button>
            )}

            {/* клик мимо — закрыть. z-50: бэкдроп должен накрывать панель управления
                ниже (relative z-40), иначе на мобиле клик уходит в таймфреймы. */}
            {regionPickerOpen && (
              <div className="fixed inset-0 z-50" onClick={() => setRegionPickerOpen(false)} />
            )}

            {/* дропдаун: поиск + алфавитный список всех регионов. z-50 (выше панели
                управления z-40) — на мобиле строка таймфреймов наезжала поверх списка. */}
            {regionPickerOpen && (
              <div className="absolute top-full left-0 mt-1.5 z-50 w-72 max-w-[calc(100vw-2rem)] bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl shadow-black/50 p-2 space-y-2">
                <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-lg px-2">
                  <Search className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                  <input
                    autoFocus
                    value={regionSearch}
                    onChange={(e) => setRegionSearch(e.target.value)}
                    placeholder={t("trends.region.search")}
                    className="flex-1 bg-transparent py-1.5 text-xs font-mono text-zinc-200 placeholder:text-zinc-600 outline-none"
                  />
                  <button onClick={() => setRegionPickerOpen(false)} className="text-zinc-500 hover:text-white">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {selectedRegions.length > 0 && (
                  <button
                    onClick={() => setSelectedRegions([])}
                    className="w-full text-left px-2 py-1.5 text-[11px] font-mono text-zinc-400 hover:text-emerald-400 hover:bg-zinc-900/60 rounded-md transition-colors"
                  >
                    🌍 {t("trends.region.reset")}
                  </button>
                )}
                <div className="max-h-64 overflow-y-auto space-y-0.5 pr-0.5">
                  {filteredRegions.map(({ code, name }) => {
                    const on = selectedRegions.includes(code);
                    const full = selectedRegions.length >= REGION_PACK_MAX && !on;
                    return (
                      <button
                        key={code}
                        onClick={() => !full && toggleRegion(code)}
                        disabled={full}
                        className={`flex w-full items-center justify-between gap-2 px-2 py-1.5 text-xs font-mono rounded-md transition-colors ${
                          on
                            ? "bg-emerald-500/10 text-emerald-400 font-bold"
                            : full
                              ? "text-zinc-700 cursor-not-allowed"
                              : "text-zinc-300 hover:bg-zinc-900/60 hover:text-white cursor-pointer"
                        }`}
                      >
                        <span className="truncate">{flagEmoji(code)} {name}</span>
                        {on && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                  {filteredRegions.length === 0 && (
                    <p className="px-2 py-3 text-[11px] font-mono text-zinc-600 text-center">—</p>
                  )}
                </div>
                <div className="flex items-center justify-between border-t border-zinc-900 pt-1.5 px-1">
                  <span className="text-[10px] font-mono text-zinc-500">{selectedRegions.length}/{REGION_PACK_MAX}</span>
                  <button
                    onClick={() => setRegionPickerOpen(false)}
                    className="px-3 py-1 text-[11px] font-mono text-emerald-400 hover:bg-emerald-500/10 rounded-md transition-colors"
                  >
                    {t("trends.region.done")}
                  </button>
                </div>
              </div>
            )}
          </div>
          {regionMode && (
            <p className="text-[10px] font-mono text-zinc-500 flex items-center gap-1.5">
              <Database className="h-3 w-3 text-emerald-400/70" /> {t("trends.region.note.live")}
            </p>
          )}
          {regionNote && (
            <p className="text-[10px] font-mono text-emerald-400/80">{regionNote}</p>
          )}
        </div>
      )}

      {/* 2. Control Room Bar */}
      <div className="bg-zinc-950 border border-zinc-900 p-3 rounded-xl flex flex-wrap gap-4 items-center justify-between">

        {/* Metric Selector Pills (зависит от источника) */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider mr-1 hidden sm:inline">{t("trends.metric.label")}</span>
          {isLive
            ? PJQ_METRICS.map((key) => {
                const Icon = PJQ_METRIC_ICONS[key];
                const active = pjqMetric === key;
                return (
                  <button
                    key={key}
                    onClick={() => setPjqMetric(key)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-lg transition-all cursor-pointer ${
                      active ? "bg-zinc-800 text-emerald-400 border border-zinc-700/60 font-bold" : "text-zinc-400 hover:text-white hover:bg-zinc-900/60"
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    <span className="hidden sm:inline">{pjqFull(key)}</span>
                    <span className="sm:hidden">{pjqShort(key)}</span>
                  </button>
                );
              })
            : DEMO_METRICS.map((key) => {
                const Icon = METRIC_ICONS[key];
                const active = metric === key;
                return (
                  <button
                    key={key}
                    onClick={() => setMetric(key)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-lg transition-all cursor-pointer ${
                      active ? "bg-zinc-800 text-emerald-400 border border-zinc-700/60 font-bold" : "text-zinc-400 hover:text-white hover:bg-zinc-900/60"
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    <span className="hidden sm:inline">{metricFull(key)}</span>
                    <span className="sm:hidden">{metricShort(key)}</span>
                  </button>
                );
              })}
        </div>

        {/* Режим значений (Объём/Прирост) + шкала (Линейн./Лог) — только для счётных
            метрик; для mood/controversy ([-1..1]/[0..1]) скрыто, они и так читаемы. */}
        {supportsTransforms && (
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider mr-0.5 hidden sm:inline">{t("trends.mode.label")}</span>
              {(["total", "growth"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setValueMode(m)}
                  title={m === "growth" ? t("trends.mode.growth.hint") : undefined}
                  className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-all cursor-pointer ${
                    valueMode === m
                      ? "bg-zinc-800 text-emerald-400 border-zinc-700/60 font-bold"
                      : "bg-zinc-900/40 text-zinc-400 border-zinc-900 hover:text-zinc-200 hover:bg-zinc-900/60"
                  }`}
                >
                  {t(`trends.mode.${m}`)}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider mr-0.5 hidden sm:inline">{t("trends.yscale.label")}</span>
              {([["linear", false], ["log", true]] as const).map(([lbl, on]) => (
                <button
                  key={lbl}
                  onClick={() => setLogScale(on)}
                  className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-all cursor-pointer ${
                    logScale === on
                      ? "bg-zinc-800 text-emerald-400 border-zinc-700/60 font-bold"
                      : "bg-zinc-900/40 text-zinc-400 border-zinc-900 hover:text-zinc-200 hover:bg-zinc-900/60"
                  }`}
                >
                  {t(`trends.yscale.${lbl}`)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Period Selector Pills — дропдаун-окно на каждом уровне. relative z-40, чтобы
            кнопки шагов были кликабельны поверх бэкдропа закрытия (без двойного клика). */}
        <div className="relative z-40 flex items-center gap-1">
          <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider mr-1 hidden sm:inline font-semibold">{t("trends.step.label")}</span>
          {PERIODS.map((p) => {
            const active = period === p;
            const cls = `px-3 py-1 bg-zinc-900/50 hover:bg-zinc-900 text-xs font-mono rounded-md border border-zinc-900 transition-all cursor-pointer ${
              active ? "text-white bg-zinc-800 border-zinc-750 font-bold" : "text-zinc-500 hover:text-zinc-300"
            }`;
            const ru = lang === "ru";
            // Дропдаун-окно уровня в его под-единице: день→часы, неделя→дни,
            // месяц→недели, год→месяцы. Максимум = имя периода (День/Неделя/...).
            const LEVELS: Record<Period, { value: number; set: (v: number) => void; opts: number[]; label: (v: number) => string }> = {
              day:   { value: dayWindow,  set: setDayWindow,  opts: [24, 20, 16, 12, 8, 4], label: (v) => (v === 24 ? t("trends.period.day")   : `${v}${ru ? "ч" : "h"}`) },
              week:  { value: weekDays,   set: setWeekDays,   opts: [7, 6, 5, 4, 3, 2],     label: (v) => (v === 7  ? t("trends.period.week")  : `${v}${ru ? "д" : "d"}`) },
              month: { value: monthWeeks, set: setMonthWeeks, opts: [4, 3, 2],             label: (v) => (v === 4  ? t("trends.period.month") : `${v}${ru ? "н" : "w"}`) },
              year:  { value: yearMonths, set: setYearMonths, opts: [12, 9, 6, 3],         label: (v) => (v === 12 ? t("trends.period.year")  : `${v}${ru ? "мес" : "mo"}`) },
            };
            const lvl = LEVELS[p];
            const opened = openPicker === p && active;
            return (
              <div key={p} className="relative">
                <button
                  onClick={() => {
                    if (period !== p) {
                      setPeriod(p);
                      setOpenPicker(p);
                    } else {
                      setOpenPicker((o) => (o === p ? null : p));
                    }
                  }}
                  className={`${cls} flex items-center gap-1`}
                >
                  {lvl.label(lvl.value)}
                  <ChevronDown className={`h-3 w-3 opacity-60 transition-transform ${opened ? "rotate-180" : ""}`} />
                </button>
                {opened && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setOpenPicker(null)} />
                    <div className="absolute top-full right-0 mt-1.5 z-40 bg-zinc-950 border border-zinc-800 rounded-lg shadow-2xl shadow-black/50 p-1 flex flex-col gap-0.5 min-w-[90px] max-h-72 overflow-y-auto">
                      {lvl.opts.map((v) => (
                        <button
                          key={v}
                          onClick={() => {
                            lvl.set(v);
                            setOpenPicker(null);
                          }}
                          className={`px-2 py-1 text-xs font-mono rounded text-left transition-colors ${
                            lvl.value === v ? "bg-zinc-800 text-emerald-400 font-bold" : "text-zinc-300 hover:bg-zinc-900/60 hover:text-white"
                          }`}
                        >
                          {lvl.label(v)}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* Left Interactive Canvas (Span 8) */}
        <div className="lg:col-span-8 bg-zinc-950 border border-zinc-900 rounded-xl p-4 sm:p-6 space-y-6 relative">

          <div className="flex justify-between items-center flex-wrap gap-2 text-xs font-mono text-zinc-500 border-b border-zinc-900/50 pb-3">
            <div className="flex items-center gap-2">
              <BarChart2 className="h-4 w-4 text-emerald-400" />
              <span>{t("trends.dist.label")} <strong className="text-zinc-300">{isExpanded ? t("trends.dist.all") : t("trends.dist.top5")}</strong></span>
            </div>
            <span className="text-zinc-300">{scaleHint}</span>
          </div>

          <div className="relative">
            {isLoading ? (
              <div className="h-[400px] w-full bg-zinc-900/30 border border-zinc-850/60 rounded-xl flex items-center justify-center relative overflow-hidden animate-pulse">
                <div className="space-y-3 text-center">
                  <div className="h-4 w-48 bg-zinc-800 rounded-md mx-auto" />
                  <div className="h-2.5 w-64 bg-zinc-800/60 rounded-md mx-auto" />
                  <div className="h-32 w-11/12 max-w-[600px] bg-zinc-800/20 border-t border-dashed border-zinc-800 rounded-lg mx-auto flex items-end justify-between p-4 px-8 mt-4">
                    <div className="h-16 w-8 bg-zinc-800/40 rounded" />
                    <div className="h-24 w-8 bg-zinc-800/40 rounded" />
                    <div className="h-12 w-8 bg-zinc-800/40 rounded" />
                    <div className="h-28 w-8 bg-zinc-800/40 rounded" />
                    <div className="h-20 w-8 bg-zinc-800/40 rounded" />
                    <div className="h-14 w-8 bg-zinc-800/40 rounded" />
                  </div>
                </div>
              </div>
            ) : regionMode && regionLocked ? (
              <div className="h-[400px] w-full bg-zinc-900/20 border border-amber-500/20 rounded-xl flex flex-col items-center justify-center text-center p-8 space-y-4">
                <div className="p-3 bg-zinc-900 rounded-xl border border-amber-500/30 text-amber-400">
                  <Lock className="h-8 w-8" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-sans font-bold text-white">{t("trends.region.locked.title")}</h4>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">{t("trends.region.locked.desc")}</p>
                </div>
                <button
                  onClick={() => setSelectedRegions([])}
                  className="px-4 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-xs font-mono text-white rounded-lg transition-colors cursor-pointer"
                >
                  🌍 {t("trends.region.world")}
                </button>
              </div>
            ) : isLive && liveLocked ? (
              <div className="h-[400px] w-full bg-zinc-900/20 border border-amber-500/20 rounded-xl flex flex-col items-center justify-center text-center p-8 space-y-4">
                <div className="p-3 bg-zinc-900 rounded-xl border border-amber-500/30 text-amber-400">
                  <Lock className="h-8 w-8" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-sans font-bold text-white">{t("trends.live.locked.title")}</h4>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">{t("trends.live.locked.desc")}</p>
                </div>
                <button
                  onClick={() => switchSource("demo")}
                  className="px-4 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-xs font-mono text-white rounded-lg transition-colors cursor-pointer"
                >
                  ✨ {t("trends.source.demo")}
                </button>
              </div>
            ) : liveError ? (
              <div className="h-[400px] w-full bg-zinc-900/20 border border-rose-500/20 rounded-xl flex flex-col items-center justify-center text-center p-8 space-y-3">
                <div className="p-3 bg-zinc-900 rounded-xl border border-rose-500/30 text-rose-400">
                  <Zap className="h-8 w-8" />
                </div>
                <h4 className="text-sm font-sans font-bold text-white">{t("trends.error.title")}</h4>
                <p className="text-xs text-zinc-500 max-w-xs mx-auto leading-relaxed font-mono">{liveError}</p>
              </div>
            ) : noLiveData ? (
              <div className="h-[400px] w-full bg-zinc-900/20 border border-zinc-900 rounded-xl flex flex-col items-center justify-center text-center p-8 space-y-4">
                <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800 text-emerald-400">
                  <Database className="h-8 w-8" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-sans font-bold text-white">{t("trends.empty.live.title")}</h4>
                  <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                    {t("trends.empty.live.desc")}
                  </p>
                </div>
              </div>
            ) : activeCategories.length === 0 ? (
              <div className="h-[400px] w-full bg-zinc-900/20 border border-zinc-900 rounded-xl flex flex-col items-center justify-center text-center p-8 space-y-4">
                <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800 text-zinc-500">
                  <ListFilter className="h-8 w-8" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-sans font-bold text-white">{t("trends.empty.filter.title")}</h4>
                  <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                    {t("trends.empty.filter.desc")}
                  </p>
                </div>
                <button onClick={handleResetFilters} className="px-4 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-xs font-mono text-white rounded-lg transition-colors cursor-pointer">
                  {t("trends.reset")}
                </button>
              </div>
            ) : (
              <div className="relative select-none" id="chart-graph-canvas">
                <TrendChart
                  points={data.points}
                  seriesOrder={stackOrder}
                  tooltipCategories={activeCategories}
                  stacked={stacked}
                  yLo={yLo}
                  yHi={yHi}
                  yScale={yScale}
                  colors={CATEGORY_COLORS}
                  catLabel={catLabel}
                  formatValue={formatValue}
                  fmtBucket={fmtBucket}
                  period={period}
                  selectedIdx={selectedBucketPoint}
                  onSelectIdx={setSelectedBucketPoint}
                  hoveredCategory={hoveredCategory}
                  currentIdx={currentIdx}
                  t={t}
                />
              </div>
            )}
          </div>

          {/* Legend controller */}
          <div className="flex justify-between items-center pt-3 border-t border-zinc-900 flex-wrap gap-3">
            <span className="text-[10.5px] text-zinc-500 font-mono flex items-center gap-1">
              <Compass className="h-3.5 w-3.5 text-zinc-650" />
              {t("trends.legend.hint")}
            </span>
            <button
              onClick={() => {
                setIsExpanded(!isExpanded);
                setDisabledCategories([]);
              }}
              className="px-3 py-1 bg-zinc-900 hover:bg-zinc-850 hover:text-emerald-400 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-400 font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Maximize2 className="h-3 w-3" />
              {isExpanded ? t("trends.legend.collapse") : `${t("trends.legend.expand")} (${data.categories.length})`}
            </button>
          </div>

          {/* Legend items */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pt-1">
            {visibleCategories.map((cat) => {
              const disabled = disabledCategories.includes(cat);
              const isHovered = hoveredCategory === cat;
              const noData = !catsWithData.has(cat);
              const col = CATEGORY_COLORS[cat] || "#ffffff";
              return (
                <div
                  key={cat}
                  onMouseEnter={() => !disabled && setHoveredCategory(cat)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  onClick={() => toggleCategory(cat)}
                  className={`p-2.5 rounded-lg border text-[11px] font-mono cursor-pointer transition-all select-none flex items-center gap-2 relative ${
                    disabled
                      ? "bg-zinc-950/20 border-zinc-900/40 text-zinc-600 grayscale line-through"
                      : noData
                        ? "bg-zinc-950/30 border-zinc-900/50 text-zinc-600"
                        : isHovered
                          ? "bg-zinc-900 border-zinc-700 text-white shadow-md shadow-black/10 scale-102"
                          : "bg-zinc-900/40 border-zinc-900 text-zinc-400 hover:border-zinc-800 hover:text-zinc-200"
                  }`}
                  style={{ borderLeft: disabled || noData ? undefined : `3px solid ${col}` }}
                >
                  <span className="flex flex-col w-full min-w-0 text-left">
                    <span className="font-semibold text-[11.5px] truncate block">
                      {catLabel(cat)}
                    </span>
                    {noData && !disabled && (
                      <span className="text-[8.5px] uppercase tracking-wider text-zinc-650 italic leading-tight">
                        {t("trends.legend.notrending")}
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Drilldown (Span 4) */}
        <div className="lg:col-span-4 bg-zinc-950 border border-zinc-900 rounded-xl p-5 space-y-5 relative overflow-hidden flex flex-col lg:min-h-[480px]">
          <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-emerald-500/30 via-transparent to-transparent" />
          <div className="flex items-center justify-between border-b border-zinc-900 pb-3 shrink-0">
            <div className="flex items-center gap-2">
              <Video className="h-4 w-4 text-emerald-400 animate-pulse" />
              <h3 className="text-xs font-mono text-zinc-300 font-bold uppercase tracking-wider">{t("trends.drill.title")}</h3>
            </div>
            {selectedBucketPoint !== null && (
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                {period === "day" ? t("trends.drill.hour") : period === "week" ? t("trends.drill.day") : t("trends.drill.interval")}: {fmtBucket(period, activeBucketPoint?.ts, activeBucketPoint?.bucket)}
              </span>
            )}
          </div>

          {activeBucketPoint && activeBucketPoint.topVideos.length > 0 ? (
            <div className="flex-1 flex flex-col space-y-4">
              <div className="space-y-1 select-none">
                <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest block font-bold">{t("trends.drill.subtitle")}</span>
                <p className="text-xs text-zinc-300 font-sans leading-relaxed">
                  {t("trends.drill.lead")}
                </p>
              </div>
              <div className="space-y-3 flex-1 overflow-y-auto max-h-[380px] pr-1">
                {activeBucketPoint.topVideos.map((video, idx) => (
                  <div key={idx} className="group bg-zinc-900/40 border border-zinc-900 rounded-xl p-3 flex gap-3 hover:bg-zinc-900/80 hover:border-zinc-800 transition-all duration-150 relative overflow-hidden">
                    <div className="w-16 h-12 bg-zinc-950 border border-zinc-800 rounded-lg shrink-0 overflow-hidden relative">
                      <img src={video.thumbnail} alt="Preview" referrerPolicy="no-referrer" className="w-full h-full object-cover opacity-70 group-hover:scale-105 group-hover:opacity-95 transition-all duration-200" />
                      <span className="absolute bottom-1 right-1 text-[8px] font-mono px-1 py-0.5 bg-zinc-950/70 text-zinc-400 rounded leading-none">TOP {idx + 1}</span>
                    </div>
                    <div className="space-y-1 overflow-hidden flex-1">
                      <h4 className="text-[11px] font-bold text-zinc-200 truncate group-hover:text-emerald-300 transition-colors" title={video.title}>{video.title}</h4>
                      <p className="text-[9.5px] font-mono text-zinc-500 truncate">{video.channel}</p>
                      <div className="flex justify-between items-center text-[9px] text-zinc-400 pt-1 font-mono">
                        <span className="flex items-center gap-1">
                          <Eye className="h-3 w-3 text-zinc-650" />
                          {video.views.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")} {t("trends.drill.views")}
                        </span>
                        <span className="text-[8px] text-emerald-400 uppercase font-bold tracking-wider opacity-60">{isLive ? "PJQ" : ytSnapshots > 0 ? "YT" : "Sample"}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {activeBucketPoint.risingVideos && activeBucketPoint.risingVideos.length > 0 && (
                <div className="space-y-2 shrink-0 border-t border-zinc-900 pt-3">
                  <div className="flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                    <span className="text-[9px] font-mono text-amber-300 uppercase tracking-widest font-bold">
                      {t("trends.drill.rising")}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {activeBucketPoint.risingVideos.map((video, idx) => (
                      <div key={`rise-${idx}`} className="flex items-center gap-2 bg-amber-500/5 border border-amber-500/15 rounded-lg px-2.5 py-1.5">
                        <span className="text-[9px] font-mono text-amber-400/70 shrink-0">{idx + 1}</span>
                        <div className="flex-1 overflow-hidden">
                          <p className="text-[10.5px] font-bold text-zinc-200 truncate" title={video.title}>{video.title}</p>
                          <p className="text-[9px] font-mono text-zinc-500 truncate">{video.channel}</p>
                        </div>
                        <span className="shrink-0 flex items-center gap-1 text-[9px] font-mono text-amber-300 font-bold">
                          <Flame className="h-2.5 w-2.5" />
                          +{(video.deltaPerHour ?? 0).toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}/{t("trends.drill.perhour")}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-3 bg-zinc-900/30 border border-zinc-900/50 rounded-lg text-[10px] text-zinc-400 leading-relaxed font-sans shrink-0 flex items-start gap-2">
                <HelpCircle className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{t("trends.drill.hint")}</span>
              </div>
            </div>
          ) : (
            <div className="flex-grow flex flex-col justify-center items-center py-10 text-center space-y-3">
              <p className="text-xs text-zinc-500 italic font-sans max-w-[200px]">
                {isLive ? t("trends.drill.empty.live") : t("trends.drill.empty.demo")}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
