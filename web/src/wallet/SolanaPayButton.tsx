import { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { PublicKey, Transaction } from "@solana/web3.js";
import {
  createTransferInstruction,
  getAssociatedTokenAddress,
} from "@solana/spl-token";
import { CheckCircle2, Loader2, Wallet } from "lucide-react";
import { ApiError, BackendIntent, SolanaPayResult } from "../api/types";
import { payIntentSolana } from "../api/client";

// USDT SPL mint (Solana mainnet), 6 decimals — совпадает с SOL_USDT_DEFAULT_MINT на бэке.
const USDT_MINT = new PublicKey("Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB");
const USDT_DECIMALS = 6;

type Phase = "idle" | "sending" | "confirming" | "verifying" | "done" | "error";

// "5.00347" → 5003470n (micro-units), без float-ошибок.
function usdtToUnits(amount: string): bigint {
  const [int, frac = ""] = amount.trim().split(".");
  const fracPadded = (frac + "0".repeat(USDT_DECIMALS)).slice(0, USDT_DECIMALS);
  return BigInt(int || "0") * 10n ** BigInt(USDT_DECIMALS) + BigInt(fracPadded || "0");
}

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function intentRealId(i: BackendIntent): number {
  return (i.intent_id ?? i.id ?? 0) as number;
}

// Phantom требует единый метод signAndSendTransaction (он сам сабмитит tx сразу
// после подписи): раздельный signTransaction + sendRawTransaction у них
// deprecated и вешает предупреждение в кошельке.
// https://docs.phantom.com/solana/sending-a-transaction#signing-and-sending-a-transaction
// Поэтому если инжектнут Phantom — шлём через него напрямую; для остальных
// кошельков остаётся wallet-adapter sendTransaction (мультикошелёк не ломаем).
type PhantomProvider = {
  isPhantom?: boolean;
  signAndSendTransaction: (tx: Transaction) => Promise<{ signature: string }>;
};
function getPhantomProvider(): PhantomProvider | null {
  if (typeof window === "undefined") return null;
  const p = (window as unknown as { phantom?: { solana?: PhantomProvider } }).phantom?.solana;
  return p?.isPhantom ? p : null;
}

interface Props {
  intent: BackendIntent;
  apiKey: string;
  onPaid: (result: SolanaPayResult) => void;
  t: (key: string) => string;
}

export default function SolanaPayButton({ intent, apiKey, onPaid, t }: Props) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction, signMessage, connected } = useWallet();
  const { setVisible } = useWalletModal();
  const [phase, setPhase] = useState<Phase>("idle");
  const [err, setErr] = useState<string | null>(null);

  const id = intentRealId(intent);
  const busy = phase === "sending" || phase === "confirming" || phase === "verifying";

  // На мобиле штатный wallet-adapter показывает «Mobile Wallet Adapter», который
  // на Android часто не цепляется, а на iOS не работает вовсе. Вместо тупика —
  // подсказываем ручной путь (он wallet-agnostic: сумма+адрес/QR уже на карточке
  // сверху, шлёшь из любого кошелька/биржи, watcher зачтёт). Кнопку коннекта на
  // мобиле без инжекта не показываем. Если юзер в in-app браузере кошелька
  // (инжект есть) — обычный flow работает, подсказку не показываем.
  const isMobile =
    typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const walletInjected =
    typeof window !== "undefined" &&
    !!(window as unknown as { phantom?: { solana?: { isPhantom?: boolean } } }).phantom?.solana
      ?.isPhantom;
  const showMobileManualHint = isMobile && !connected && !walletInjected;

  const pay = async () => {
    setErr(null);
    if (!connected || !publicKey) {
      setVisible(true); // открыть модалку выбора кошелька; юзер жмёт оплату повторно
      return;
    }
    if (!signMessage) {
      setErr(t("wallet.err.no_sign"));
      return;
    }
    try {
      // 1. Построить USDT-перевод unique_amount на наш рельс.
      setPhase("sending");
      const owner = publicKey;
      const recipient = new PublicKey(intent.wallet_address);
      const fromAta = await getAssociatedTokenAddress(USDT_MINT, owner);
      const toAta = await getAssociatedTokenAddress(USDT_MINT, recipient);

      // Одна чистая SPL-transfer инструкция — максимально узнаваемый для скан-
      // движков (Blowfish) паттерн, без лишних инструкций в симуляции. Наш
      // USDT-аккаунт получателя (toAta) существует постоянно (подтверждено живым
      // платежом) — idempotent-создание убрано как вечный no-op. ВНИМАНИЕ: при
      // смене Solana-кошелька приёма его USDT-ATA надо один раз предсоздать,
      // иначе первый платёж упадёт (no_recipient_account на бэке).
      const transferIx = createTransferInstruction(
        fromAta, toAta, owner, usdtToUnits(intent.unique_amount),
      );

      const tx = new Transaction().add(transferIx);
      tx.feePayer = owner;
      const { blockhash } = await connection.getLatestBlockhash("finalized");
      tx.recentBlockhash = blockhash;

      // Phantom → его signAndSendTransaction (без предупреждения); прочие кошельки
      // → wallet-adapter sendTransaction. Оба возвращают base58-сигнатуру.
      const phantom = getPhantomProvider();
      const sig = phantom
        ? (await phantom.signAndSendTransaction(tx)).signature
        : await sendTransaction(tx, connection);

      // 2. Дождаться финализации поллингом getSignatureStatuses (HTTP через наш
      //    прокси; без WS-подписок, которые прокси не обслуживает). ~60с.
      setPhase("confirming");
      let finalized = false;
      for (let i = 0; i < 40 && !finalized; i++) {
        const st = await connection.getSignatureStatuses([sig]);
        const s = st.value[0];
        if (s?.err) throw new Error("tx_failed_onchain");
        if (s?.confirmationStatus === "finalized") finalized = true;
        else await new Promise((r) => setTimeout(r, 1500));
      }
      if (!finalized) throw new Error("confirm_timeout");

      // 3. Подписать сообщение владения (анти-кража) и отдать бэку на проверку+начисление.
      setPhase("verifying");
      const message = `PJQ-PAY|intent:${id}|tx:${sig}`;
      const sigBytes = await signMessage(new TextEncoder().encode(message));
      const result = await payIntentSolana(
        apiKey, id, sig, owner.toBase58(), toBase64(sigBytes),
      );

      setPhase("done");
      onPaid(result);
    } catch (ex) {
      setPhase("error");
      if (ex instanceof ApiError) {
        const d = ex.detail as { error?: string } | undefined;
        setErr(d?.error ? t(`wallet.err.${d.error}`) || d.error : ex.message);
      } else {
        const msg = ex instanceof Error ? ex.message : String(ex);
        // Юзер отменил в кошельке — не пугаем ошибкой.
        if (/reject|cancel|user denied/i.test(msg)) setErr(t("wallet.err.rejected"));
        else if (msg === "tx_failed_onchain" || msg === "confirm_timeout") setErr(t(`wallet.err.${msg}`));
        else setErr(msg);
      }
    }
  };

  if (phase === "done") {
    return (
      <div className="w-full flex items-center justify-center gap-1.5 text-[11px] font-mono text-emerald-400 border border-emerald-900/40 bg-emerald-500/5 rounded py-2">
        <CheckCircle2 className="h-3.5 w-3.5" /> {t("wallet.paid")}
      </div>
    );
  }

  // Мобила без инжекта кошелька → не показываем нерабочий коннект, подсказываем
  // ручной путь (сумма+адрес/QR на карточке выше, шлёшь из любого кошелька).
  if (showMobileManualHint) {
    return (
      <p className="text-[10.5px] font-mono text-zinc-400 leading-relaxed flex items-start gap-1.5 border border-zinc-800 bg-zinc-900/40 rounded py-2 px-2.5">
        <Wallet className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-[1px]" />
        <span>{t("wallet.mobile_hint")}</span>
      </p>
    );
  }

  const label = busy
    ? phase === "sending"
      ? t("wallet.sending")
      : phase === "confirming"
        ? t("wallet.confirming")
        : t("wallet.verifying")
    : connected
      ? t("wallet.pay")
      : t("wallet.connect_pay");

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={pay}
        disabled={busy}
        className="w-full flex items-center justify-center gap-1.5 text-[11px] font-mono font-bold text-zinc-950 bg-emerald-500 hover:bg-emerald-400 rounded py-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wallet className="h-3.5 w-3.5" />}
        {label}
      </button>
      {err && <p className="text-[10px] font-mono text-rose-400 text-center">{err}</p>}
    </div>
  );
}
