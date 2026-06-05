import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getMe } from "../api/client";
import { ApiError, BackendUser } from "../api/types";

const STORAGE_KEY = "pjq.api_key";

type AuthStatus = "anonymous" | "loading" | "authenticated";

interface AuthState {
  status: AuthStatus;
  apiKey: string | null;
  user: BackendUser | null;
  error: string | null;
  login: (apiKey: string) => Promise<BackendUser>;
  logout: () => void;
  refresh: () => Promise<void>;
}

const AuthCtx = createContext<AuthState | null>(null);

function readStoredKey(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredKey(key: string | null) {
  try {
    if (key) window.localStorage.setItem(STORAGE_KEY, key);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // приватный режим / no storage — игнорим, авторизация умрёт после reload
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [apiKey, setApiKey] = useState<string | null>(() => readStoredKey());
  const [user, setUser] = useState<BackendUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>(
    () => (readStoredKey() ? "loading" : "anonymous"),
  );
  const [error, setError] = useState<string | null>(null);

  const loadUser = useCallback(async (key: string): Promise<BackendUser> => {
    const me = await getMe(key);
    setUser(me);
    setStatus("authenticated");
    setError(null);
    return me;
  }, []);

  // Bootstrap: если ключ был сохранён, валидируем через /me. Если ключ
  // битый (401) — чистим и переходим в anonymous, без агрессивных модалок.
  useEffect(() => {
    if (!apiKey) {
      setStatus("anonymous");
      return;
    }
    setStatus("loading");
    loadUser(apiKey).catch((e: unknown) => {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        writeStoredKey(null);
        setApiKey(null);
        setUser(null);
        setStatus("anonymous");
        setError(null);
      } else {
        setStatus("anonymous");
        setError(e instanceof Error ? e.message : String(e));
      }
    });
  }, [apiKey, loadUser]);

  const login = useCallback(
    async (newKey: string): Promise<BackendUser> => {
      const trimmed = newKey.trim();
      if (!trimmed) throw new Error("API key пустой");
      setStatus("loading");
      try {
        const me = await getMe(trimmed);
        writeStoredKey(trimmed);
        setApiKey(trimmed);
        setUser(me);
        setStatus("authenticated");
        setError(null);
        return me;
      } catch (e) {
        setStatus("anonymous");
        const msg = e instanceof Error ? e.message : String(e);
        setError(msg);
        throw e;
      }
    },
    [],
  );

  const logout = useCallback(() => {
    writeStoredKey(null);
    setApiKey(null);
    setUser(null);
    setStatus("anonymous");
    setError(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!apiKey) return;
    try {
      await loadUser(apiKey);
    } catch {
      // тихо — UI просто не обновится
    }
  }, [apiKey, loadUser]);

  const value = useMemo<AuthState>(
    () => ({ status, apiKey, user, error, login, logout, refresh }),
    [status, apiKey, user, error, login, logout, refresh],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
