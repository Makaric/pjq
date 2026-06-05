import { ReactNode, useMemo } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
// styles.css кошелька импортируем EAGER в main.tsx, не здесь: иначе он попадает
// в ленивый чанк Кабинета отдельным async-CSS, а preload async-CSS у Vite ложно
// реджектит ("Unable to preload CSS") и валит сам lazy-импорт. 4.8КБ в общий
// бандл — мелочь; тяжёлый @solana-JS остаётся ленивым.

const API_KEY_STORAGE = "pjq.api_key";

// RPC для построения/отправки транзакции. Публичный mainnet-beta по умолчанию
// (нашей нагрузки ~0); override через VITE_SOLANA_RPC_URL (Helius/QuickNode) при
// росте потока. Ключ Helius во фронт НЕ кладём — публичная нода или прокси.
// Браузер (особенно под VPN) не достучивается до публичных Solana-RPC напрямую
// («Failed to fetch» — CORS/блокировки). Бьём в НАШ прокси на том же origin
// (/api/v1/solana-rpc) — он форвардит на серверный узел. Универсально для всех
// кошельков, ключ узла не во фронте. VITE_SOLANA_RPC_URL переопределяет (прямой
// узел), VITE_API_BASE — если API на другом хосте.
const API_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/+$/, "");
const ORIGIN_BASE = API_BASE.startsWith("http") ? API_BASE : `${window.location.origin}${API_BASE}`;
const DIRECT_RPC = import.meta.env.VITE_SOLANA_RPC_URL || "";
const RPC_ENDPOINT = DIRECT_RPC || `${ORIGIN_BASE}/api/v1/solana-rpc`;
// apiKey подставляем ТОЛЬКО когда бьём в наш прокси. На прямой внешний узел
// (override) ключ не шлём — иначе утёк бы третьей стороне.
const USE_PROXY = !DIRECT_RPC;

// Оборачивает приложение в Solana wallet-adapter (Phantom/Solflare + Wallet
// Standard auto-detect). Провайдеры лёгкие, реальное подключение — лениво по
// клику пользователя.
export default function SolanaProvider({ children }: { children: ReactNode }) {
  // Кастомный fetch: на каждый RPC-запрос к нашему проксе подставляет
  // Authorization: Bearer <apiKey> из localStorage (читаем свежим — переживает
  // логин после маунта). Прокси требует авторизацию (закрыт от анонимов).
  const config = useMemo(() => ({
    commitment: "confirmed" as const,
    fetch: (input: RequestInfo | URL, init?: RequestInit) => {
      if (!USE_PROXY) return fetch(input, init);
      const apiKey = typeof window !== "undefined"
        ? window.localStorage.getItem(API_KEY_STORAGE) : null;
      const headers = new Headers(init?.headers);
      if (apiKey) headers.set("Authorization", `Bearer ${apiKey}`);
      return fetch(input, { ...init, headers });
    },
  }), []);

  // Пустой массив: Phantom/Solflare и прочие регистрируются через Wallet
  // Standard сами (auto-detect), без тяжёлого @solana/wallet-adapter-wallets
  // (он тянет walletconnect/reown и раздувал бандл на ~130КБ gzip).
  return (
    <ConnectionProvider endpoint={RPC_ENDPOINT} config={config}>
      <WalletProvider wallets={[]} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
