import { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react";
import { AnalysisResult, analysisKey } from "./types";
import { SEED_HISTORY } from "./data";
import { useI18n } from "./i18n";
import { useAuth } from "./auth/AuthContext";
import {
  getFeatured,
  getGlobalStats,
  getMyVideos,
  getSharedDashboard,
  getVideoDashboard,
} from "./api/client";
import {
  mapDashboard,
  mapFeaturedItem,
  mapVideoListRow,
} from "./api/mappers";
import { BackendGlobalStats } from "./api/types";
import Header from "./components/Header";
import Footer from "./components/Footer";
import LandingView from "./components/LandingView";
import AnalyzerView from "./components/AnalyzerView";
import NotFoundView from "./components/NotFoundView";
// Тяжёлые вкладки грузим лениво, каждая — отдельный чанк по требованию:
// Кабинет тянет платёжный @solana-стек (web3.js + spl-token + wallet-adapter),
// Тренды — recharts, Документация/Legal — react-markdown + remark-gfm.
// Лендинг и Сейсмограф (цель шар-ссылок /v/) остаются в основном чанке —
// первый рендер без дозагрузки.
const CabinetView = lazy(() => import("./components/CabinetView"));
const MatrixView = lazy(() => import("./components/MatrixView"));
const RubricView = lazy(() => import("./components/RubricView"));
const DocsView = lazy(() => import("./components/DocsView"));
const LegalView = lazy(() => import("./components/LegalView"));
const FlightLogView = lazy(() => import("./components/FlightLogView"));
const ContactView = lazy(() => import("./components/ContactView"));
import ScrollToTop from "./components/ScrollToTop";
import Seo from "./seo/Seo";
import { tabFromPath, pathForTab, navigate, isKnownPath, sharedVideoIdFromPath } from "./router";
import { Terminal } from "lucide-react";

export default function App() {
  const { t } = useI18n();
  const { status: authStatus, apiKey } = useAuth();

  // Активная вкладка живёт в чистом URL-пути (/analyzer, /trends) через History
  // API — тогда F5 / шеринг ссылки / кнопки назад-вперёд не сбрасывают на главную,
  // и каждая страница индексируется отдельно. Маппинг слаг<->вкладка — в router.ts.
  const [activeTab, setActiveTabState] = useState<string>(() => tabFromPath());
  // Признак soft-404: путь не сматчился в маршрут. Держим отдельно от activeTab,
  // т.к. tabFromPath неизвестный путь сваливает в "landing".
  const [notFound, setNotFound] = useState<boolean>(() => !isKnownPath());

  const setActiveTab = useCallback((tab: string) => {
    setActiveTabState(tab);
    setNotFound(false); // навигация по UI всегда ведёт в валидный маршрут
    navigate(pathForTab(tab)); // pushState + popstate -> синхронит остальных слушателей
  }, []);

  useEffect(() => {
    // popstate ловит и кнопки браузера, и наш синтетический dispatch из navigate().
    const onPop = () => {
      setActiveTabState(tabFromPath());
      setNotFound(!isKnownPath());
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const [history, setHistory] = useState<AnalysisResult[]>([]);
  const [activeAnalysis, setActiveAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [featured, setFeatured] = useState<AnalysisResult[]>([]);
  const [globalStats, setGlobalStats] = useState<BackendGlobalStats | null>(null);
  // Шар-ссылка /v/<id>: вердикт уже показан — бутстрап истории (который может
  // дорезолвиться позже, когда featured доедет) не должен его затирать.
  const sharedAppliedRef = useRef(false);

  // /stats — public, грузим всегда (для hero на лендинге)
  useEffect(() => {
    let cancelled = false;
    getGlobalStats()
      .then((s) => { if (!cancelled) setGlobalStats(s); })
      .catch(() => { /* hero просто покажет placeholder'ы */ });
    return () => { cancelled = true; };
  }, []);

  // /featured — public. Используем как историю для гостей (замена SEED_HISTORY)
  // и как источник Practical Pilots на лендинге. Авторизованным — тоже подгружаем
  // для лендинга, но история берётся из /me/videos.
  useEffect(() => {
    let cancelled = false;
    getFeatured(6, 60)
      .then((items) => {
        if (cancelled) return;
        setFeatured(items.map(mapFeaturedItem));
      })
      .catch(() => { /* лендинг покажет SEED-приколы из data.ts */ });
    return () => { cancelled = true; };
  }, []);

  // Bootstrap основной истории. Авторизованный — /me/videos. Гость или
  // ошибка — featured (если уже загружено) либо SEED_HISTORY как последний
  // fallback, чтобы дашборд не упирался в пустое окно.
  useEffect(() => {
    if (authStatus === "loading") {
      setLoading(true);
      return;
    }
    // Не затираем вердикт, открытый по шар-ссылке (history дополняем как обычно).
    const setActiveUnlessShared = (item: AnalysisResult | null) => {
      if (!sharedAppliedRef.current) setActiveAnalysis(item);
    };
    if (authStatus === "anonymous" || !apiKey) {
      const guestHistory = featured.length > 0 ? featured : SEED_HISTORY;
      setHistory(guestHistory);
      setActiveUnlessShared(guestHistory[0] ?? null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getMyVideos(apiKey)
      .then((rows) => {
        if (cancelled) return;
        if (rows.length === 0) {
          const guestHistory = featured.length > 0 ? featured : SEED_HISTORY;
          setHistory(guestHistory);
          setActiveUnlessShared(guestHistory[0] ?? null);
        } else {
          const mapped = rows.map(mapVideoListRow);
          setHistory(mapped);
          setActiveUnlessShared(mapped[0] ?? null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        const guestHistory = featured.length > 0 ? featured : SEED_HISTORY;
        setHistory(guestHistory);
        setActiveUnlessShared(guestHistory[0] ?? null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [authStatus, apiKey, featured]);

  // Шар-ссылка /v/<id>: грузим вердикт публичным эндпоинтом (работает и аноним,
  // и залогиненный) и делаем активным. Вкладка уже analyzer — router маппит
  // /v/* туда. ?mode= в ссылке тащит снимок конкретного режима.
  useEffect(() => {
    if (loading) return;
    const sharedId = sharedVideoIdFromPath();
    if (!sharedId || sharedAppliedRef.current) return;
    let cancelled = false;
    const rawMode = new URLSearchParams(window.location.search).get("mode");
    const mode = rawMode === "scout" || rawMode === "standard" || rawMode === "deep"
      ? rawMode : undefined;
    getSharedDashboard(sharedId, mode)
      .then((dash) => {
        if (cancelled) return;
        const mapped = mapDashboard(dash);
        sharedAppliedRef.current = true;
        const key = analysisKey(mapped);
        setHistory((prev) => [mapped, ...prev.filter((h) => analysisKey(h) !== key)]);
        setActiveAnalysis(mapped);
        setTimeout(() => {
          const el = document.getElementById("dashboard-verdict");
          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 100);
      })
      .catch(() => {
        // 404/429 — остаёмся на обычном анализаторе с дефолтной историей.
      });
    return () => { cancelled = true; };
  }, [loading]);

  // Lazy-обогащение цитатами через /videos/{id}/dashboard (когда featured/list
  // приходят без exemplars или их там мало). Работает и для гостя без apiKey —
  // dashboard endpoint требует auth, поэтому без ключа просто скипаем.
  const enrichWithQuotes = useCallback(
    async (item: AnalysisResult) => {
      if (!apiKey || authStatus !== "authenticated") return;
      const hasQuotes = Object.values(item.quotes).some((arr) => arr.length > 0);
      if (hasQuotes) return;
      try {
        // mode у item — чтобы догрузить цитаты ИМЕННО этого режима (deep-снимок
        // не подменялся последним standard). featured/demo без режима → последний.
        const dash = await getVideoDashboard(apiKey, item.id, item.mode);
        const enriched = mapDashboard(dash);
        const key = analysisKey(item);
        setActiveAnalysis((cur) => (cur && analysisKey(cur) === key ? enriched : cur));
        setHistory((prev) => prev.map((h) => (analysisKey(h) === key ? enriched : h)));
      } catch {
        // не нашли в API — оставляем item как есть
      }
    },
    [apiKey, authStatus],
  );

  const handleSelectAnalysis = (item: AnalysisResult) => {
    setActiveAnalysis(item);
    setActiveTab("analyzer");
    void enrichWithQuotes(item);

    setTimeout(() => {
      const el = document.getElementById("dashboard-verdict");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  };

  const handleAddAnalysis = (item: AnalysisResult) => {
    // Дедуп по (видео, режим): вердикт принадлежит паре видео×режим. Повторный
    // показ снимка того же режима обновляет карточку и поднимает наверх (без
    // дублей), а standard и deep одного видео сосуществуют как разные строки.
    const key = analysisKey(item);
    setHistory((prev) => [item, ...prev.filter((h) => analysisKey(h) !== key)]);
    setActiveAnalysis(item);
    setActiveTab("analyzer");

    setTimeout(() => {
      const el = document.getElementById("dashboard-verdict");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  };

  const handleDeleteAnalysis = (key: string) => {
    // key = analysisKey (видео×режим) — удаляем РОВНО ту запись, а не оба режима.
    setHistory((prev) => prev.filter((h) => analysisKey(h) !== key));
    if (activeAnalysis && analysisKey(activeAnalysis) === key) {
      setActiveAnalysis(history.find((h) => analysisKey(h) !== key) || null);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-zinc-950">

      <Seo />

      <div className="absolute inset-0 bg-[linear-gradient(to_right,#18181b_1px,transparent_1px),linear-gradient(to_bottom,#18181b_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-10" />

      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        historyCount={history.length}
        verdictsTotal={globalStats?.total_verdicts ?? null}
      />

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center space-y-4">
          <Terminal className="h-10 w-10 text-emerald-400 animate-spin" />
          <p className="text-xs font-mono text-zinc-500 tracking-widest uppercase">
            {t("loading.initializing")}
          </p>
        </div>
      ) : (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-20 flex flex-col">

          {notFound ? (
            <NotFoundView onHome={() => setActiveTab("landing")} />
          ) : (
          <Suspense fallback={
            <div className="flex-1 flex items-center justify-center py-24">
              <Terminal className="h-8 w-8 text-emerald-400 animate-spin" />
            </div>
          }>

          {activeTab === "landing" && (
            <LandingView
              onStart={() => setActiveTab("analyzer")}
              featured={featured}
              stats={globalStats}
              onSelectFeatured={handleSelectAnalysis}
            />
          )}

          {activeTab === "analyzer" && (
            <AnalyzerView
              history={history}
              activeAnalysis={activeAnalysis}
              onSelectAnalysis={handleSelectAnalysis}
              onAddAnalysis={handleAddAnalysis}
              onDeleteAnalysis={handleDeleteAnalysis}
            />
          )}

          {activeTab === "matrix" && (
            <MatrixView />
          )}

          {activeTab === "cabinet" && (
            <CabinetView />
          )}

          {activeTab === "rubric" && (
            <RubricView />
          )}

          {activeTab === "docs" && (
            <DocsView />
          )}

          {activeTab === "legal" && (
            <LegalView />
          )}

          {activeTab === "flightlog" && (
            <FlightLogView />
          )}

          {activeTab === "contact" && (
            <ContactView />
          )}

          </Suspense>
          )}

        </main>
      )}

      <Footer />

      <ScrollToTop />
    </div>
  );
}
