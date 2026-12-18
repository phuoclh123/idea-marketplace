"use client";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { useLang } from "@/lib/i18n";

export default function ConnectWallet() {
  const { t } = useLang();
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  if (!isConnected) {
    return (
      <button
        onClick={() => connect({ connector: connectors[0], chainId: bscTestnet.id })}
        disabled={isPending}
        className="btn-primary shrink-0 px-3.5 py-2 text-[13px] sm:px-5 sm:text-sm"
      >
        <span className="h-2 w-2 shrink-0 rounded-full bg-white/80" />
        {isPending ? t("wallet.connecting") : t("wallet.connect")}
      </button>
    );
  }
  if (chainId !== bscTestnet.id) {
    return (
      <button onClick={() => switchChain({ chainId: bscTestnet.id })}
        className="shrink-0 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-2 text-[13px] font-semibold text-white shadow-card transition hover:-translate-y-0.5 sm:px-4 sm:text-sm">
        {t("wallet.switch")}
      </button>
    );
  }
  return (
    <button onClick={() => disconnect()} title={t("wallet.disconnect")}
      className="btn-ghost shrink-0 px-4 py-2 font-mono text-sm">
      <span className="anim-pulse-ring h-2 w-2 rounded-full bg-mint" />
      {address?.slice(0, 6)}…{address?.slice(-4)}
    </button>
  );
}
