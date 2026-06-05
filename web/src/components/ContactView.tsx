import { Mail, MessageCircle, ShieldQuestion, Scale, RotateCcw, Clock } from "lucide-react";
import { useI18n } from "../i18n";

// Единый канал связи. Почта совпадает с указанной в legal (privacy/terms) —
// чтобы у пользователя всё сходилось. Канал один, карточки лишь подсказывают,
// по какому поводу писать; адрес везде один и тот же.
const CONTACT_EMAIL = "schowalterl235@gmail.com";

export default function ContactView() {
  const { t } = useI18n();

  const cards = [
    { icon: MessageCircle, titleKey: "contact.general.title", descKey: "contact.general.desc" },
    { icon: ShieldQuestion, titleKey: "contact.privacy.title", descKey: "contact.privacy.desc" },
    { icon: Scale, titleKey: "contact.legal.title", descKey: "contact.legal.desc" },
    { icon: RotateCcw, titleKey: "contact.refund.title", descKey: "contact.refund.desc" },
  ];

  const mailto = (subject: string) => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;

  return (
    <div className="py-10 sm:py-14 max-w-4xl mx-auto">

      {/* Hero */}
      <div className="flex flex-col items-center text-center">
        <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[10px] font-mono uppercase tracking-[0.25em] text-emerald-300">
          <Mail className="h-3.5 w-3.5" />
          {t("contact.badge")}
        </div>
        <h1 className="mt-5 text-3xl sm:text-4xl font-bold tracking-tight text-zinc-100">
          {t("contact.title")}
        </h1>
        <p className="mt-4 text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
          {t("contact.subtitle")}
        </p>

        {/* Главный адрес */}
        <a
          href={mailto("PJQ")}
          className="mt-8 inline-flex items-center gap-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-5 py-3 font-mono text-sm text-emerald-300 transition-colors hover:bg-emerald-500/20 hover:border-emerald-400/60"
        >
          <Mail className="h-4 w-4" />
          <span className="select-all">{CONTACT_EMAIL}</span>
        </a>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] font-mono text-zinc-500">
          <Clock className="h-3 w-3" />
          {t("contact.response")}
        </p>
      </div>

      {/* Карточки по поводам */}
      <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <a
              key={c.titleKey}
              href={mailto(t(c.titleKey))}
              className="group rounded-xl border border-zinc-900 bg-zinc-950/60 p-5 transition-colors hover:border-emerald-500/40"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800 text-emerald-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-zinc-100">{t(c.titleKey)}</h3>
              </div>
              <p className="mt-3 text-sm text-zinc-400 leading-relaxed">{t(c.descKey)}</p>
              <span className="mt-3 inline-block text-[11px] font-mono text-zinc-500 group-hover:text-emerald-400 transition-colors">
                {CONTACT_EMAIL}
              </span>
            </a>
          );
        })}
      </div>

      {/* Нота про сообщество (скоро) */}
      <p className="mt-12 text-center text-xs font-mono text-zinc-600 max-w-lg mx-auto leading-relaxed">
        {t("contact.community_note")}
      </p>
    </div>
  );
}
