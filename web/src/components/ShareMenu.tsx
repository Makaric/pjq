import { useState } from "react";
import { Share2, Link2, Check } from "lucide-react";
import { useI18n } from "../i18n";

// Кнопка «Поделиться» с выпадающими иконками соцсетей. Реюзабельная: принимает
// текст и (опц.) URL, по умолчанию шарит текущую страницу. lucide 0.546 выкинул
// бренд-иконки соцсетей, поэтому марки — инлайн-SVG (simple-icons paths), масштаб
// через viewBox 24, заливка currentColor → красятся брендовым цветом на hover.

interface ShareNet {
  name: string;
  color: string; // брендовый цвет для hover
  path: string;  // 24x24 SVG path
  href: (url: string, text: string) => string;
}

const NETS: ShareNet[] = [
  {
    name: "Telegram",
    color: "#26A5E4",
    path: "M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.139-5.061 3.345-.479.329-.913.489-1.302.481-.428-.009-1.252-.242-1.865-.44-.752-.244-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z",
    href: (u, t) => `https://t.me/share/url?url=${u}&text=${t}`,
  },
  {
    name: "X",
    color: "#e7e9ea",
    path: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
    href: (u, t) => `https://twitter.com/intent/tweet?url=${u}&text=${t}`,
  },
  {
    name: "WhatsApp",
    color: "#25D366",
    path: "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413",
    href: (_u, t) => `https://wa.me/?text=${t}`,
  },
  {
    name: "VK",
    color: "#0077FF",
    path: "M15.073 2H8.937C3.335 2 2 3.335 2 8.927v6.136C2 20.665 3.326 22 8.927 22h6.136C20.665 22 22 20.674 22 15.073V8.937C22 3.335 20.674 2 15.073 2zm3.07 14.27h-1.457c-.55 0-.717-.444-1.703-1.44-.86-.83-1.231-.938-1.444-.938-.296 0-.38.083-.38.491v1.31c0 .35-.111.557-1.03.557-1.521 0-3.205-.922-4.394-2.636-1.787-2.516-2.277-4.403-2.277-4.792 0-.213.083-.408.491-.408h1.458c.367 0 .504.166.647.555.714 2.062 1.91 3.868 2.402 3.868.185 0 .268-.083.268-.546V11.78c-.056-.99-.58-1.073-.58-1.425 0-.166.139-.333.36-.333h2.293c.305 0 .416.166.416.527v3.011c0 .305.139.416.231.416.185 0 .333-.111.667-.444 1.03-1.153 1.766-2.93 1.766-2.93.096-.213.259-.408.626-.408h1.458c.437 0 .533.227.437.527-.185.851-1.969 3.368-1.969 3.368-.157.259-.213.379 0 .666.157.213.668.658 1.011 1.058.629.704 1.108 1.297 1.243 1.708.13.398-.075.611-.481.611z",
    href: (u, t) => `https://vk.com/share.php?url=${u}&title=${t}`,
  },
  {
    name: "Reddit",
    color: "#FF4500",
    path: "M24 11.779c0-1.459-1.192-2.645-2.657-2.645-.715 0-1.363.286-1.84.746-1.81-1.191-4.259-1.949-6.971-2.046l1.483-4.669 4.016.941-.006.058c0 1.193.975 2.163 2.174 2.163 1.198 0 2.172-.97 2.172-2.163s-.975-2.164-2.172-2.164c-.92 0-1.704.574-2.021 1.379l-4.329-1.015c-.189-.046-.381.063-.44.249l-1.654 5.207c-2.838.034-5.409.798-7.3 2.025-.474-.438-1.103-.712-1.799-.712-1.465 0-2.656 1.187-2.656 2.646 0 .97.533 1.811 1.317 2.271-.052.282-.086.567-.086.857 0 3.911 4.808 7.093 10.719 7.093s10.72-3.182 10.72-7.093c0-.288-.033-.571-.084-.85.789-.46 1.325-1.304 1.325-2.278zm-17.207 1.439c0-.949.755-1.722 1.683-1.722.927 0 1.683.773 1.683 1.722s-.756 1.723-1.683 1.723-1.683-.774-1.683-1.723zm9.853 4.295c-.736.737-2.142.794-2.557.794-.416 0-1.823-.057-2.559-.794-.108-.108-.108-.286 0-.394.109-.109.287-.109.395 0 .465.465 1.464.631 2.164.631.7 0 1.699-.166 2.165-.631.108-.109.286-.109.395 0 .107.108.107.286-.003.394zm-.331-2.572c-.927 0-1.683-.774-1.683-1.723s.756-1.722 1.683-1.722c.928 0 1.683.773 1.683 1.722s-.755 1.723-1.683 1.723z",
    href: (u, t) => `https://www.reddit.com/submit?url=${u}&title=${t}`,
  },
  {
    name: "Facebook",
    color: "#0866FF",
    path: "M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z",
    href: (u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`,
  },
  {
    name: "LinkedIn",
    color: "#0A66C2",
    path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z",
    href: (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
  },
];

interface ShareMenuProps {
  text: string;             // что шарим (заголовок/сводка)
  url?: string;             // ссылка; по умолчанию текущая страница
  align?: "left" | "right"; // сторона раскрытия дропдауна
  className?: string;
}

export default function ShareMenu({ text, url, align = "right", className = "" }: ShareMenuProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareUrl = url ?? (typeof window !== "undefined" ? window.location.href : "");

  const openNet = (net: ShareNet) => {
    const u = encodeURIComponent(shareUrl);
    const txt = encodeURIComponent(net.name === "WhatsApp" ? `${text} ${shareUrl}` : text);
    window.open(net.href(u, txt), "_blank", "noopener,noreferrer");
    setOpen(false);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard заблокирован (http / нет прав) — тихо игнорим
    }
  };

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t("share.aria")}
        className={`flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono rounded-md border transition-all cursor-pointer ${
          open
            ? "bg-zinc-800 text-emerald-400 border-zinc-700"
            : "bg-zinc-900/40 text-zinc-400 border-zinc-800 hover:text-white hover:border-zinc-700"
        }`}
      >
        <Share2 className="h-3.5 w-3.5" />
        <span className="hidden sm:inline uppercase tracking-wider">{t("share.button")}</span>
      </button>

      {open && (
        <>
          {/* клик мимо — закрыть */}
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div
            className={`absolute top-full mt-1.5 z-40 w-56 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl shadow-black/50 p-3 space-y-3 ${
              align === "right" ? "right-0" : "left-0"
            }`}
          >
            <div className="grid grid-cols-4 gap-2">
              {NETS.map((net) => (
                <button
                  key={net.name}
                  type="button"
                  onClick={() => openNet(net)}
                  title={net.name}
                  className="group flex items-center justify-center h-9 w-full rounded-lg bg-zinc-900/60 border border-zinc-800 text-zinc-400 transition-all cursor-pointer hover:border-zinc-700 hover:bg-zinc-900"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4 fill-current transition-colors"
                    onMouseEnter={(e) => (e.currentTarget.style.color = net.color)}
                    onMouseLeave={(e) => (e.currentTarget.style.color = "")}
                  >
                    <path d={net.path} />
                  </svg>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={copyLink}
              className="flex w-full items-center justify-center gap-2 px-3 py-1.5 text-[11px] font-mono rounded-lg border border-zinc-800 bg-zinc-900/40 text-zinc-300 transition-colors cursor-pointer hover:bg-zinc-900 hover:text-white"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-400">{t("share.copied")}</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  <span>{t("share.copy")}</span>
                </>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
