import { FormEvent, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, KeyRound, UserPlus, X } from "lucide-react";
import { useI18n } from "../i18n";
import { useAuth } from "./AuthContext";
import { signup as apiSignup } from "../api/client";
import { ApiError, SignupResponse } from "../api/types";

interface Props {
  open: boolean;
  onClose: () => void;
}

type Mode = "login" | "signup" | "signup-done";

function explainError(t: (k: string) => string, e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 401 || e.status === 403) return t("auth.error.401");
    if (e.status === 409) return t("auth.error.handle_taken");
    if (e.status === 400) return t("auth.error.handle");
    if (e.status === 429) return "Repeat in 5 minutes";
    return `${e.status} ${typeof e.detail === "string" ? e.detail : ""}`.trim();
  }
  return t("auth.error.network");
}

export default function AuthModal({ open, onClose }: Props) {
  const { t } = useI18n();
  const { login } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState("");
  const [handleInput, setHandleInput] = useState("");
  const [created, setCreated] = useState<SignupResponse | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const reset = () => {
    setErr(null);
    setBusy(false);
    setKeyInput("");
    setHandleInput("");
    setCreated(null);
    setCopied(false);
    setMode("login");
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const submitLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await login(keyInput);
      reset();
      onClose();
    } catch (ex) {
      setErr(explainError(t, ex));
    } finally {
      setBusy(false);
    }
  };

  const submitSignup = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const resp = await apiSignup(handleInput.trim().toLowerCase());
      setCreated(resp);
      setMode("signup-done");
    } catch (ex) {
      setErr(explainError(t, ex));
    } finally {
      setBusy(false);
    }
  };

  const copyAndLogin = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.api_key);
      setCopied(true);
    } catch {
      // если буфер недоступен — юзер хотя бы видит ключ глазами
    }
    setBusy(true);
    try {
      await login(created.api_key);
      reset();
      onClose();
    } catch (ex) {
      setErr(explainError(t, ex));
      setBusy(false);
    }
  };

  // Portal в body — иначе Header'овский backdrop-filter становится containing
  // block для fixed-элементов, и модалка прилипает к высоте шапки (~96px).
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl shadow-emerald-500/10 relative"
      >
        <button
          onClick={handleClose}
          aria-label={t("auth.modal.close")}
          className="absolute top-3 right-3 text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="px-6 pt-6 pb-4 border-b border-zinc-900">
          <div className="flex items-center gap-2">
            {mode === "login" ? (
              <KeyRound className="h-4 w-4 text-emerald-400" />
            ) : (
              <UserPlus className="h-4 w-4 text-emerald-400" />
            )}
            <h2 className="text-sm font-mono font-bold tracking-wider uppercase text-zinc-100">
              {mode === "login" ? t("auth.modal.title") : t("auth.modal.signup.title")}
            </h2>
          </div>
        </div>

        {mode === "login" && (
          <form onSubmit={submitLogin} className="px-6 py-5 space-y-4">
            <label className="block space-y-2">
              <span className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider">
                {t("auth.modal.key.label")}
              </span>
              <input
                type="password"
                autoFocus
                required
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder={t("auth.modal.key.ph")}
                className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-500/50"
              />
            </label>

            {err && (
              <div className="text-[11px] font-mono text-rose-400 bg-rose-950/30 border border-rose-900/40 rounded px-3 py-2">
                {err}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 rounded font-mono text-xs uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
            >
              {busy ? "..." : t("auth.modal.key.cta")}
            </button>

            <div className="pt-3 border-t border-zinc-900 flex items-center justify-between text-[11px] font-mono text-zinc-500">
              <span>{t("auth.modal.signup.q")}</span>
              <button
                type="button"
                onClick={() => { setErr(null); setMode("signup"); }}
                className="text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer underline underline-offset-2"
              >
                {t("auth.modal.signup.link")}
              </button>
            </div>
          </form>
        )}

        {mode === "signup" && (
          <form onSubmit={submitSignup} className="px-6 py-5 space-y-4">
            <label className="block space-y-2">
              <span className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider">
                {t("auth.modal.handle.label")}
              </span>
              <input
                type="text"
                autoFocus
                required
                minLength={3}
                maxLength={32}
                pattern="[a-z0-9_]{3,32}"
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value.toLowerCase())}
                placeholder={t("auth.modal.handle.ph")}
                className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-500/50"
              />
            </label>

            {err && (
              <div className="text-[11px] font-mono text-rose-400 bg-rose-950/30 border border-rose-900/40 rounded px-3 py-2">
                {err}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 rounded font-mono text-xs uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
            >
              {busy ? "..." : t("auth.modal.signup.cta")}
            </button>

            <button
              type="button"
              onClick={() => { setErr(null); setMode("login"); }}
              className="w-full text-[11px] font-mono text-zinc-500 hover:text-zinc-300 underline underline-offset-2 cursor-pointer"
            >
              {t("auth.modal.back")}
            </button>
          </form>
        )}

        {mode === "signup-done" && created && (
          <div className="px-6 py-5 space-y-4">
            <p className="text-[11px] font-mono text-amber-400 bg-amber-950/30 border border-amber-900/40 rounded px-3 py-2 leading-relaxed">
              {t("auth.modal.signup.note")}
            </p>

            <div className="space-y-2">
              <span className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider">
                {t("auth.modal.key.label")} — {created.handle}
              </span>
              <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded p-2">
                <span className="text-zinc-200 font-mono text-[11px] flex-1 break-all select-all">
                  {created.api_key}
                </span>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard.writeText(created.api_key); setCopied(true); }}
                  className="p-1 text-zinc-400 hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {err && (
              <div className="text-[11px] font-mono text-rose-400 bg-rose-950/30 border border-rose-900/40 rounded px-3 py-2">
                {err}
              </div>
            )}

            <button
              type="button"
              onClick={copyAndLogin}
              disabled={busy}
              className="w-full py-2.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 rounded font-mono text-xs uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
            >
              {busy ? "..." : t("auth.modal.signup.copy")}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
