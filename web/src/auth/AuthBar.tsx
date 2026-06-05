import { useState } from "react";
import { LogIn, LogOut, User } from "lucide-react";
import { useAuth } from "./AuthContext";
import { useI18n } from "../i18n";
import AuthModal from "./AuthModal";

export default function AuthBar() {
  const { status, user, logout } = useAuth();
  const { t } = useI18n();
  const [modalOpen, setModalOpen] = useState(false);

  if (status === "authenticated" && user) {
    return (
      <div className="flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-[2px] font-mono text-[10px] tracking-widest">
        <div className="flex items-center gap-1.5 px-2 py-1 text-emerald-300">
          <User className="h-3 w-3" />
          <span className="uppercase">{user.handle}</span>
          <span className="text-emerald-500/60">|</span>
          <span className="text-emerald-200 font-bold">
            {user.credits}
          </span>
          <span className="text-emerald-500/60 normal-case">{t("auth.credits")}</span>
        </div>
        <button
          type="button"
          onClick={logout}
          title={t("auth.logout")}
          aria-label={t("auth.logout")}
          className="p-1 rounded-[4px] text-emerald-400/70 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
        >
          <LogOut className="h-3 w-3" />
        </button>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        disabled={status === "loading"}
        className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/40 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-zinc-400 hover:text-emerald-300 hover:border-emerald-500/30 transition-colors cursor-pointer disabled:opacity-50"
      >
        <LogIn className="h-3 w-3" />
        <span>{t("auth.login")}</span>
      </button>
      <AuthModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
