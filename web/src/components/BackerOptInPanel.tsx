import { useState } from "react";
import { Heart, Check } from "lucide-react";
import { useI18n } from "../i18n";
import { optInBacker } from "../api/client";
import type { BackendUser } from "../api/types";

interface Props {
  apiKey: string;
  user: BackendUser;
  onSaved: () => void;
}

// Контрол показа Founding Backer'а на публичной стене (Фаза 2). Рендерится в
// Кабинете только если user.is_backer. Opt-in: бэкер сам решает показ + ник.
export default function BackerOptInPanel({ apiKey, user, onSaved }: Props) {
  const { t } = useI18n();
  const [show, setShow] = useState(user.backer_show);
  const [name, setName] = useState(user.backer_display_name ?? "");
  const [link, setLink] = useState(user.backer_link ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const since = (user.backer_since ?? "").slice(0, 10);

  const save = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await optInBacker(apiKey, {
        show,
        display_name: name.trim() || null,
        link: link.trim() || null,
      });
      onSaved();
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-zinc-950 border border-emerald-900/40 rounded-xl p-6 space-y-5 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-emerald-500/50 via-transparent to-transparent" />

      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
          <Heart className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-sans font-bold text-white">
            {t("cabinet.backer.title")}
          </h3>
          {since && (
            <p className="text-xs text-zinc-500 font-mono mt-0.5">
              {t("cabinet.backer.since").replace("{d}", since)}
            </p>
          )}
        </div>
      </div>

      <label className="flex items-center gap-3 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={show}
          onChange={(e) => setShow(e.target.checked)}
          className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500/40 cursor-pointer"
        />
        <span className="text-sm font-sans text-zinc-300">
          {t("cabinet.backer.show")}
        </span>
      </label>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-mono text-zinc-500 uppercase tracking-wider">
            {t("cabinet.backer.name")}
          </label>
          <input
            type="text"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("cabinet.backer.name_ph")}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm font-sans text-white placeholder-zinc-600 focus:border-emerald-700 focus:outline-none transition-colors"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-mono text-zinc-500 uppercase tracking-wider">
            {t("cabinet.backer.link")}
          </label>
          <input
            type="text"
            value={link}
            maxLength={300}
            onChange={(e) => setLink(e.target.value)}
            placeholder={t("cabinet.backer.link_ph")}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm font-sans text-white placeholder-zinc-600 focus:border-emerald-700 focus:outline-none transition-colors"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-semibold font-sans text-sm rounded-lg transition-colors cursor-pointer"
        >
          {saved ? <Check className="h-4 w-4" /> : null}
          {saved ? t("cabinet.backer.saved") : t("cabinet.backer.save")}
        </button>
        <p className="text-[11px] text-zinc-600 font-mono leading-relaxed flex-1">
          {t("cabinet.backer.hint")}
        </p>
      </div>
    </div>
  );
}
