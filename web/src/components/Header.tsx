import { useState, useEffect } from "react";
import { Terminal, Shield, Clock, Database, Radio, Sun, Moon, Menu, X } from "lucide-react";
import { useI18n } from "../i18n";
import { useTheme } from "../theme/ThemeContext";
import AuthBar from "../auth/AuthBar";
import LangSwitcher from "./LangSwitcher";

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  historyCount: number;
  verdictsTotal: number | null;
}

export default function Header({ activeTab, setActiveTab, historyCount, verdictsTotal }: HeaderProps) {
  const { t } = useI18n();
  const { theme, toggle: toggleTheme } = useTheme();
  const [time, setTime] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setTime(now.toISOString().replace("T", " ").substring(0, 19) + " UTC");
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Close mobile menu on tab change or Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMobileMenuOpen(false); };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileMenuOpen]);

  const menuItems = [
    { id: "landing",   label: t("nav.landing") },
    { id: "analyzer",  label: t("nav.analyzer") },
    { id: "matrix",    label: t("nav.matrix") },
    { id: "rubric",    label: t("nav.rubric") },
    { id: "docs",      label: t("nav.docs") },
    { id: "flightlog", label: t("nav.flightlog") },
    { id: "cabinet",   label: t("nav.cabinet") },
  ];

  const handleSelectTab = (id: string) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  const renderNavButton = (item: { id: string; label: string }, sizeClass: string) => {
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        id={`nav-link-${item.id}`}
        onClick={() => handleSelectTab(item.id)}
        className={`${sizeClass} font-sans font-medium rounded-md transition-all duration-200 cursor-pointer ${
          isActive
            ? "bg-zinc-800 text-white shadow-inner shadow-zinc-950 border border-zinc-700/50"
            : "text-zinc-400 hover:text-white hover:bg-zinc-900/50"
        }`}
      >
        {item.label}
        {item.id === "analyzer" && historyCount > 0 && (
          <span className="ml-1.5 px-1 py-[1px] text-[9px] font-mono rounded bg-zinc-700 text-emerald-400 border border-zinc-650">
            {historyCount}
          </span>
        )}
      </button>
    );
  };

  const themeButton = (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"}
      title={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
      className="flex items-center justify-center h-7 w-7 rounded-md border border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:text-amber-400 hover:border-amber-500/40 transition-colors cursor-pointer"
    >
      {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
    </button>
  );


  return (
    <>
    <header className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
      {/* Top micro status bar */}
      <div className="flex h-8 items-center justify-between border-b border-zinc-900 px-3 sm:px-4 text-[10px] font-mono tracking-wider text-zinc-500 gap-2">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <Radio className="h-3 w-3 text-emerald-500 animate-pulse" />
            <span className="text-zinc-400 hidden sm:inline">STATUS: ACTIVE</span>
            <span className="text-zinc-400 sm:hidden">LIVE</span>
          </div>
          <span className="hidden md:inline text-zinc-600">|</span>
          <div className="hidden md:flex items-center gap-1.5">
            <Database className="h-3 w-3 text-zinc-500" />
            <span>ACCUMULATED VERDICTS: {verdictsTotal == null ? "—" : verdictsTotal.toLocaleString("en-US")}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3 text-zinc-500" />
            <span className="hidden sm:inline">{time}</span>
            <span className="sm:hidden">{time.slice(11, 19)}</span>
          </div>
          <span className="hidden sm:inline text-zinc-600">|</span>
          <div className="hidden sm:flex items-center gap-1.5">
            <Shield className="h-3 w-3 text-amber-500" />
            <span className="text-amber-500/80 uppercase">Secured by PJQ Node</span>
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl h-16 items-center justify-between px-3 sm:px-4 gap-2">
        {/* Logo / Branding */}
        <button
          type="button"
          onClick={() => handleSelectTab("landing")}
          className="flex items-center gap-2.5 cursor-pointer group shrink-0"
          id="pjq-branding-logo"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100 group-hover:border-zinc-700 transition-colors">
            <Terminal className="h-5 w-5 text-emerald-400 group-hover:rotate-12 transition-transform" />
          </div>
          <div className="flex flex-col items-start">
            <div className="flex items-baseline gap-1.5">
              <span className="font-sans text-xl font-bold tracking-tight text-white">PJQ</span>
              <span className="text-[10px] font-mono text-emerald-400 border border-emerald-500/30 px-1 py-[1px] rounded bg-emerald-500/10 tracking-widest leading-none">v1.2</span>
            </div>
            <span className="text-[9px] font-mono tracking-widest text-zinc-500 uppercase leading-none hidden sm:inline">Public Judgment Quotient</span>
          </div>
        </button>

        {/* Desktop nav + controls */}
        <div className="hidden lg:flex items-center gap-4">
          <nav className="flex items-center gap-2">
            {menuItems.map((item) => renderNavButton(item, "px-3 py-1.5 text-sm"))}
          </nav>
          {themeButton}
          <LangSwitcher />
          <AuthBar />
        </div>

        {/* Mobile/tablet controls: AuthBar + burger */}
        <div className="flex lg:hidden items-center gap-2">
          <AuthBar />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Открыть меню"
            className="flex items-center justify-center h-9 w-9 rounded-md border border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:text-emerald-400 hover:border-emerald-500/40 transition-colors cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>

      {/* Mobile menu overlay — ВНЕ <header>: у хедера backdrop-blur создаёт
          containing block для fixed-потомков, из-за чего оверлей зажимался в
          высоту хедера и «не раскрывался» на мобиле. Сосед = fixed от вьюпорта. */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] bg-zinc-950/97 backdrop-blur-md lg:hidden flex flex-col">
          <div className="flex items-center justify-between border-b border-zinc-900 px-4 h-16 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800">
                <Terminal className="h-5 w-5 text-emerald-400" />
              </div>
              <span className="font-sans text-lg font-bold tracking-tight text-white">PJQ</span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Закрыть меню"
              className="flex items-center justify-center h-9 w-9 rounded-md border border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:text-emerald-400 hover:border-emerald-500/40 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex flex-col gap-1 px-4 py-6 overflow-y-auto flex-1">
            {menuItems.map((item) => renderNavButton(item, "w-full px-4 py-3 text-base text-left"))}
          </nav>

          <div className="flex items-center justify-between border-t border-zinc-900 px-4 py-4 gap-3 shrink-0">
            {themeButton}
            <LangSwitcher openUp />
          </div>
        </div>
      )}
    </>
  );
}
