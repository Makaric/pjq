import { useState } from "react";
import { CheckCircle2, Loader2, Wallet } from "lucide-react";
import { ApiError, BackendIntent, SolanaPayResult } from "../api/types";
import { payIntentEvm } from "../api/client";

const TRANSFER_SELECTOR = "0xa9059cbb"; // transfer(address,uint256)

// Конфиг EVM-чейнов по rail_code. Один MetaMask покрывает все три; кошелёк-
// получатель один и тот же 0x4A88…-адрес. decimals критичен: BEP20 USDT = 18!
// addParams нужны на случай если сети нет в кошельке (switch вернёт 4902).
interface ChainCfg {
  chainHex: string;
  contract: string;
  decimals: number;
  addParams: {
    chainId: string;
    chainName: string;
    nativeCurrency: { name: string; symbol: string; decimals: number };
    rpcUrls: string[];
    blockExplorerUrls: string[];
  };
}

const EVM_CHAINS: Record<string, ChainCfg> = {
  USDT_ETH: {
    chainHex: "0x1",
    contract: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    decimals: 6,
    addParams: {
      chainId: "0x1",
      chainName: "Ethereum Mainnet",
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
      rpcUrls: ["https://ethereum-rpc.publicnode.com"],
      blockExplorerUrls: ["https://etherscan.io"],
    },
  },
  USDT_BNB: {
    chainHex: "0x38", // 56
    contract: "0x55d398326f99059fF775485246999027B3197955",
    decimals: 18, // BEP20 USDT — 18 знаков, не 6
    addParams: {
      chainId: "0x38",
      chainName: "BNB Smart Chain",
      nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
      rpcUrls: ["https://bsc-dataseed.bnbchain.org"],
      blockExplorerUrls: ["https://bscscan.com"],
    },
  },
  USDT_POLYGON: {
    chainHex: "0x89", // 137
    contract: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    decimals: 6,
    addParams: {
      chainId: "0x89",
      chainName: "Polygon",
      nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
      rpcUrls: ["https://polygon-rpc.com"],
      blockExplorerUrls: ["https://polygonscan.com"],
    },
  },
};

type Phase = "idle" | "switching" | "sending" | "confirming" | "verifying" | "done" | "error";

interface Eip1193 {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
}
function getEthereum(): Eip1193 | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { ethereum?: Eip1193 }).ethereum ?? null;
}

// "5.00347" → units по decimals токена, без float.
function usdtToUnits(amount: string, decimals: number): bigint {
  const [int, frac = ""] = amount.trim().split(".");
  const fracPadded = (frac + "0".repeat(decimals)).slice(0, decimals);
  return BigInt(int || "0") * 10n ** BigInt(decimals) + BigInt(fracPadded || "0");
}
function pad32(hex: string): string {
  return hex.replace(/^0x/, "").toLowerCase().padStart(64, "0");
}
function intentRealId(i: BackendIntent): number {
  return (i.intent_id ?? i.id ?? 0) as number;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Props {
  intent: BackendIntent;
  apiKey: string;
  onPaid: (result: SolanaPayResult) => void;
  t: (key: string) => string;
}

export default function EvmPayButton({ intent, apiKey, onPaid, t }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [err, setErr] = useState<string | null>(null);
  const id = intentRealId(intent);
  const busy = phase !== "idle" && phase !== "done" && phase !== "error";

  const cfg = EVM_CHAINS[intent.rail_code];
  if (!cfg) return null; // не EVM-рельс — IntentsPanel сюда не зайдёт

  // На мобиле инжекта кошелька нет → ведём на ручной путь (сумма+адрес/QR выше).
  const isMobile =
    typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const eth = getEthereum();
  if (isMobile && !eth) {
    return (
      <p className="text-[10.5px] font-mono text-zinc-400 leading-relaxed flex items-start gap-1.5 border border-zinc-800 bg-zinc-900/40 rounded py-2 px-2.5">
        <Wallet className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-[1px]" />
        <span>{t("wallet.mobile_hint")}</span>
      </p>
    );
  }

  const pay = async () => {
    setErr(null);
    const provider = getEthereum();
    if (!provider) {
      setErr(t("wallet.err.no_evm"));
      return;
    }
    try {
      const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
      const from = accounts?.[0];
      if (!from) throw new Error("no_account");

      // Нужная сеть. Если её нет в кошельке (switch → 4902), добавляем.
      const chainId = (await provider.request({ method: "eth_chainId" })) as string;
      if (chainId !== cfg.chainHex) {
        setPhase("switching");
        try {
          await provider.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: cfg.chainHex }],
          });
        } catch (switchEx) {
          const code = (switchEx as { code?: number })?.code;
          if (code === 4902) {
            await provider.request({
              method: "wallet_addEthereumChain",
              params: [cfg.addParams],
            });
          } else {
            throw switchEx;
          }
        }
      }

      // USDT transfer(recipient, amount) → calldata.
      const data =
        TRANSFER_SELECTOR +
        pad32(intent.wallet_address) +
        pad32(usdtToUnits(intent.unique_amount, cfg.decimals).toString(16));

      setPhase("sending");
      const txHash = (await provider.request({
        method: "eth_sendTransaction",
        params: [{ from, to: cfg.contract, data }],
      })) as string;

      // Ждём пока транзакция попадёт в блок (receipt появится).
      setPhase("confirming");
      for (let i = 0; i < 40; i++) {
        const r = (await provider.request({
          method: "eth_getTransactionReceipt",
          params: [txHash],
        })) as { status?: string } | null;
        if (r) {
          if (r.status === "0x0") throw new Error("tx_failed_onchain");
          break;
        }
        await sleep(3000);
      }

      // Подпись владения (EIP-191) + отправка бэку (с ретраем пока мало подтверждений).
      setPhase("verifying");
      const message = `PJQ-PAY|intent:${id}|tx:${txHash}`;
      const signature = (await provider.request({
        method: "personal_sign",
        params: [message, from],
      })) as string;

      let result: SolanaPayResult | null = null;
      for (let attempt = 0; attempt < 15; attempt++) {
        try {
          result = await payIntentEvm(apiKey, id, txHash, from, signature);
          break;
        } catch (ex) {
          const code =
            ex instanceof ApiError && typeof ex.detail === "object" && ex.detail
              ? (ex.detail as { error?: string }).error
              : undefined;
          if (code === "too_few_confirmations") {
            await sleep(6000);
            continue;
          }
          throw ex;
        }
      }
      if (!result) throw new Error("confirm_timeout");

      setPhase("done");
      onPaid(result);
    } catch (ex) {
      setPhase("error");
      if (ex instanceof ApiError) {
        const d = ex.detail as { error?: string } | undefined;
        setErr(d?.error ? t(`wallet.err.${d.error}`) || d.error : ex.message);
      } else {
        const msg = ex instanceof Error ? ex.message : String(ex);
        if (/reject|cancel|user denied|4001/i.test(msg)) setErr(t("wallet.err.rejected"));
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

  const label = busy
    ? phase === "switching"
      ? t("wallet.switching")
      : phase === "sending"
        ? t("wallet.sending")
        : phase === "confirming"
          ? t("wallet.confirming")
          : t("wallet.verifying")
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
