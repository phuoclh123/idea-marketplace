"use client";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { useLang } from "@/lib/i18n";

const baseCls =
  "flex h-9 min-w-0 max-w-[104px] shrink-0 items-center justify-center gap-1.5 rounded-[10px] px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:max-w-[168px] sm:gap-2 sm:px-3.5 sm:text-[13px]";

export default function ConnectWallet() {
  const { t } = useLang();
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  if (!isConnected) {
    const label = isPending ? t("wallet.connecting") : t("wallet.connect");
    return (
      <button
        onClick={() => connect({ connector: connectors[0], chainId: bscTestnet.id })}
        disabled={isPending}
        title={label}
        className={`${baseCls} bg-[#8B7CF6] text-white hover:bg-[#7C6CF0]`}
      >
        <span className="hidden h-1.5 w-1.5 shrink-0 rounded-full bg-white/90 min-[420px]:block" aria-hidden />
        <span className="truncate">{label}</span>
      </button>
    );
  }
  if (chainId !== bscTestnet.id) {
    return (
      <button onClick={() => switchChain({ chainId: bscTestnet.id })} title={t("wallet.switch")}
        className={`${baseCls} border border-amber-400/40 bg-amber-400/10 text-amber-200 hover:bg-amber-400/15`}>
        <span className="truncate">{t("wallet.switch")}</span>
      </button>
    );
  }
  return (
    <button onClick={() => disconnect()} title={t("wallet.disconnect")}
      className={`${baseCls} border border-[#273247] bg-white/[.03] font-mono text-[#F1F5F9] hover:border-[#8B7CF6]/60 hover:bg-white/[.06]`}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]" aria-hidden />
      <span className="truncate">{address?.slice(0, 6)}…{address?.slice(-4)}</span>
    </button>
  );
}
