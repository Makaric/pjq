import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type Theme = "dark" | "warm";

const STORAGE_KEY = "pjq-theme";

function readStored(): Theme {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    if (v === "warm" || v === "dark") return v;
  } catch {
    // ignore
  }
  return "dark";
}

interface ThemeState {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggle: () => void;
}

const ThemeCtx = createContext<ThemeState | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => readStored());

  // Применяем атрибут на <html>, чтобы CSS-переменные warm-палитры
  // (см. index.css) вступили в силу. На dark просто убираем атрибут.
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "warm") root.setAttribute("data-theme", "warm");
    else root.removeAttribute("data-theme");
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // private mode — игнорим
    }
  }, [theme]);

  const setTheme = useCallback((t: Theme) => setThemeState(t), []);
  const toggle = useCallback(
    () => setThemeState((p) => (p === "dark" ? "warm" : "dark")),
    [],
  );

  const value = useMemo<ThemeState>(
    () => ({ theme, setTheme, toggle }),
    [theme, setTheme, toggle],
  );

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useTheme(): ThemeState {
  const ctx = useContext(ThemeCtx);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
