"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useAccount, useBalance, useConnect, useDisconnect, usePublicClient, useSwitchChain } from "wagmi";
import { useWalletWrite, walletErrorKey } from "@/lib/walletWrite";
import { formatEther } from "viem";
import { bscTestnet } from "wagmi/chains";
import { useLang } from "@/lib/i18n";
import { usePrivy, useLoginWithOAuth, useLoginWithEmail, useConnectWallet, useWallets, useLinkAccount, useCreateWallet } from "@privy-io/react-auth";

export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID || "";

function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const { t } = useLang();
  // Portal to <body>: the header's backdrop-blur creates a containing block
  // that clips position:fixed children, cutting the modal top off.
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-[#273247] bg-[#111827] p-5 shadow-[0_24px_60px_-24px_rgba(0,0,0,.8)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#F1F5F9]">{t("auth.title")}</h2>
            <p className="mt-1 text-sm leading-relaxed text-[#A5B1C2]">{t("auth.sub")}</p>
          </div>
          <button onClick={onClose} aria-label={t("auth.close")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#273247] text-sm text-[#A5B1C2] transition-colors hover:border-[#8B7CF6]/60 hover:text-white">✕</button>
        </div>
        {children}
        <p className="mt-4 text-xs leading-relaxed text-[#A5B1C2]">{t("auth.privacy")}</p>
      </div>
    </div>, document.body);
}

const btnCls = "flex w-full items-center justify-center gap-2.5 rounded-2xl border border-[#273247] bg-white/[.03] px-4 py-3 text-sm font-semibold text-[#F1F5F9] transition-colors hover:border-[#8B7CF6]/60 hover:bg-white/[.06] disabled:cursor-not-allowed disabled:opacity-50";
const btnPrimaryCls = "flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#8B7CF6] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#7C6CF0] disabled:cursor-not-allowed disabled:opacity-50";
const triggerCls = "flex h-9 min-w-0 max-w-[84px] shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#273247] bg-white/[.03] px-2.5 text-xs font-semibold text-[#F1F5F9] transition-colors hover:border-[#8B7CF6]/60 hover:bg-white/[.06] disabled:cursor-not-allowed disabled:opacity-50 sm:max-w-[150px] sm:px-3.5 sm:text-[13px]";

/** Plain wagmi injected connect — only used when no Privy App ID is set,
 *  because @privy-io/wagmi strips non-mock connectors from the config and
 *  replaces the connector set with Privy wallets, so wagmi connect() can
 *  never reach MetaMask while Privy is active. */
function ExternalWalletOption({ onDone, onError }: { onDone: () => void; onError: (m: string) => void }) {
  const { t } = useLang();
  const { connect, connectors, isPending } = useConnect();
  const { isConnected } = useAccount();
  useEffect(() => { if (isConnected) onDone(); }, [isConnected, onDone]);
  const injected = connectors.find((c) => c.type === "injected") || connectors[0];
  return (
    <button disabled={isPending || !injected} className={btnCls}
      onClick={() => connect(
        { connector: injected, chainId: bscTestnet.id },
        { onError: () => onError(t("auth.walletError")) },
      )}>
      <span aria-hidden>🦊</span>{isPending ? t("auth.loading") : t("auth.wallet")}
    </button>
  );
}


const AVATAR_GRADIENTS = [
  "linear-gradient(135deg,#8B7CF6,#22D3EE)",
  "linear-gradient(135deg,#F59E0B,#EF4444)",
  "linear-gradient(135deg,#2DD4A7,#0EA5E9)",
  "linear-gradient(135deg,#EC4899,#8B7CF6)",
  "linear-gradient(135deg,#22D3EE,#2DD4A7)",
  "linear-gradient(135deg,#FACC15,#F97316)",
];

/** Clipboard with fallback: navigator.clipboard is undefined/blocked in some
 *  in-app browsers and non-secure contexts, which silently broke copy. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
    throw new Error("no clipboard");
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch { return false; }
  }
}

type Profile = { name: string; color: number; avatar: string };
/** Profile (avatar/name/color) is stored PER ACCOUNT. The previous single
 *  global key "idea-profile-v1" leaked one account's avatar to the next
 *  account signed in on the same browser. The legacy key is intentionally
 *  NOT migrated: its owner is unknown, so adopting it would re-create the
 *  leak for whoever signs in first after this fix. */
export function profileStorageKey(profileKey: string): string {
  return `idea-profile-v2:${profileKey}`;
}
function loadProfile(profileKey: string): Profile {
  try {
    const p = JSON.parse(window.localStorage.getItem(profileStorageKey(profileKey)) || "{}");
    return { name: typeof p.name === "string" ? p.name : "", color: Number.isInteger(p.color) ? p.color % AVATAR_GRADIENTS.length : 0, avatar: typeof p.avatar === "string" && p.avatar.startsWith("data:image/") ? p.avatar : "" };
  } catch { return { name: "", color: 0, avatar: "" }; }
}


/** Zama's official BSC-testnet confidential stablecoin (ERC-7984).
 *  Addresses verified on-chain 20/12/2026: cUSDCMock name "Confidential
 *  USDC (Mock)", 6 decimals, rate 1, underlying USDCMock below; registry
 *  0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43. Real mint -> approve -> wrap
 *  flow; V3 unlocks and sealed-bid auctions settle in cUSDC, legacy v2 listings use tBNB. */
export const CUSDC_MOCK = "0xbD875FBC6048461f703691793049Da082CeF9e78" as const;
export const USDC_MOCK = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC" as const;
const erc20MintAbi = [
  { type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
] as const;
const wrapAbi = [
  { type: "function", name: "wrap", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bytes32" }] },
] as const;

function CusdcPanel({ wallet }: { wallet: string }) {
  const { t } = useLang();
  const { write } = useWalletWrite();
  const publicClient = usePublicClient({ chainId: bscTestnet.id });
  const [state, setState] = useState<"idle" | "working" | "done" | "error">("idle");
  const [stepLabel, setStepLabel] = useState("");
  const [open, setOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const amount = 100_000_000n; // 100 tokens, 6 decimals
  // Robust receipt wait: a single RPC hiccup while polling must not abort
  // the 3-step flow with a generic error after the tx already landed.
  async function waitReceipt(hash: `0x${string}`) {
    const deadline = Date.now() + 120_000;
    for (;;) {
      try {
        const receipt = await publicClient?.getTransactionReceipt({ hash });
        if (receipt) {
          if (receipt.status !== "success") throw new Error("reverted");
          return receipt;
        }
      } catch (e) {
        if (e instanceof Error && e.message === "reverted") throw e;
        // receipt not found yet / RPC hiccup: keep polling until deadline
      }
      if (Date.now() > deadline) throw new Error("receipt timeout");
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  async function mintAndShield() {
    setState("working"); setErrorMsg("");
    let currentStep = t("auth.cusdcStepMint");
    try {
      if (!publicClient) throw new Error("no rpc client");
      const viewAbi = [
        { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] },
        { type: "function", name: "allowance", stateMutability: "view", inputs: [{ type: "address" }, { type: "address" }], outputs: [{ type: "uint256" }] },
      ] as const;
      // Resume-friendly: skip steps already done on-chain, so a failure
      // mid-flow (rejected popup, RPC timeout) can simply be retried.
      const balance = await publicClient.readContract({ address: USDC_MOCK, abi: viewAbi, functionName: "balanceOf", args: [wallet as `0x${string}`] });
      const allowance = await publicClient.readContract({ address: USDC_MOCK, abi: viewAbi, functionName: "allowance", args: [wallet as `0x${string}`, CUSDC_MOCK] });
      const steps = [
        ...(balance < amount ? [{ key: "auth.cusdcStepMint", address: USDC_MOCK, abi: erc20MintAbi, functionName: "mint", args: [wallet, amount] }] : []),
        ...(allowance < amount ? [{ key: "auth.cusdcStepApprove", address: USDC_MOCK, abi: erc20MintAbi, functionName: "approve", args: [CUSDC_MOCK, amount] }] : []),
        { key: "auth.cusdcStepWrap", address: CUSDC_MOCK, abi: wrapAbi, functionName: "wrap", args: [wallet, amount] },
      ] as const;
      for (const step of steps) {
        currentStep = t(step.key);
        setStepLabel(currentStep);
        // Estimate gas through the marketplace RPC fallback instead of the
        // wallet's own BSC-testnet RPC, whose estimate can fail even with
        // plenty of tBNB. Buffer 30% for state changes between steps.
        let gas: bigint | undefined;
        for (let i = 0; i < 3 && gas === undefined; i++) {
          try {
            const est = await publicClient.estimateContractGas({
              account: wallet as `0x${string}`, address: step.address,
              abi: step.abi as never, functionName: step.functionName, args: step.args as never,
            });
            gas = (est * 130n) / 100n;
          } catch { await new Promise((r) => setTimeout(r, 1500)); }
        }
        const hash = await write({ address: step.address, abi: step.abi, functionName: step.functionName, args: step.args, gas } as never, wallet);
        await waitReceipt(hash);
      }
      setState("done");
    } catch (e) {
      const key = walletErrorKey(e);
      const reason = key ? t(key) : (e instanceof Error ? e.message.slice(0, 180) : "");
      setErrorMsg(t("auth.cusdcStepError", { step: currentStep }) + (reason ? ` ${reason}` : ""));
      setState("error");
    } finally { setStepLabel(""); }
  }
  const expanded = open || state !== "idle";
  return (
    <div className="mt-3 rounded-2xl border border-violet-400/25 bg-violet-400/[.07]">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-violet-400/[.06]">
        <span className="text-[12.5px] font-bold uppercase tracking-widest text-violet-200">{t("auth.cusdcToggle")}</span>
        <span aria-hidden className={`shrink-0 text-[12.5px] text-violet-200 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}>▾</span>
      </button>
      {expanded && (
      <div className="px-3 pb-3">
      <p className="text-[12.5px] leading-relaxed text-violet-100/85">{t("auth.cusdcHint")}</p>
      <button onClick={mintAndShield} disabled={state === "working"}
        className="mt-2 w-full rounded-2xl bg-[#8B7CF6] px-3 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-[#7C6CF0] disabled:opacity-50">
        {state === "working" ? `${t("auth.cusdcWorking")}${stepLabel ? ` (${stepLabel})` : ""}` : t("auth.cusdcMintWrap")}
      </button>
      {state === "done" && <p role="status" className="mt-2 text-[12.5px] font-semibold text-emerald-300">✓ {t("auth.cusdcDone")}</p>}
      {state === "error" && <p role="alert" className="mt-2 text-[12.5px] font-semibold leading-relaxed text-rose-300">{errorMsg || t("auth.cusdcError")}</p>}
      </div>
      )}
    </div>
  );
}

/** Professional account menu shared by social login and external wallet:
 *  identity header, wallet card (real address, balance, copy, explorer),
 *  quick links, and on-device profile customization. */
type LinkedState = {
  google?: string; email?: string; twitter?: string;
  onLink: (p: "google" | "email" | "twitter") => void;
  message?: string; messageOk?: boolean;
};
function AccountMenu({ profileKey, displayName, subLabel, wallet, embedded, chainId, exitLabel, onExit, linked, walletError, walletCreating, onRetryWallet }: {
  profileKey: string;
  displayName: string; subLabel: string; wallet: string; embedded: boolean;
  chainId?: number; exitLabel: string; onExit: () => void; linked?: LinkedState;
  walletError?: string; walletCreating?: boolean; onRetryWallet?: () => void;
}) {
  const { t } = useLang();
  const { switchChain, isPending: switching } = useSwitchChain();
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState<"idle" | "ok" | "fail">("idle");
  const [profile, setProfile] = useState<Profile>({ name: "", color: 0, avatar: "" });
  const [avatarError, setAvatarError] = useState("");
  const [draftName, setDraftName] = useState("");
  const [customizing, setCustomizing] = useState(false);
  const [faucetOpen, setFaucetOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const customizeRef = useRef<HTMLDivElement>(null);
  // Opening Customize grows the menu past short viewports (1366x768 at
  // 100% zoom): scroll the panel (incl. its Save button) into view inside
  // the menu's own scroll area instead of leaving Save below the fold.
  useEffect(() => {
    if (customizing) customizeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [customizing]);
  const { data: balance, isLoading: balanceLoading, isError: balanceError } = useBalance({
    address: wallet ? (wallet as `0x${string}`) : undefined,
    chainId: bscTestnet.id,
    query: { enabled: Boolean(wallet) },
  });
  useEffect(() => {
    const p = loadProfile(profileKey);
    setProfile(p); setDraftName(p.name); setAvatarError(""); setCustomizing(false); setMenu(false);
  }, [profileKey]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setMenu(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, []);
  const name = profile.name.trim() || displayName;
  const initial = name.replace("@", "").slice(0, 1).toUpperCase() || "?";
  const wrongNet = chainId !== undefined && chainId !== bscTestnet.id;
  const short = wallet ? `${wallet.slice(0, 6)}…${wallet.slice(-4)}` : "—";
  const saveProfile = (p: Profile) => {
    setProfile(p);
    try { window.localStorage.setItem(profileStorageKey(profileKey), JSON.stringify(p)); } catch {}
  };
  const avatarImg = (cls: string) => profile.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={profile.avatar} alt="" className={`${cls} object-cover`} />
  ) : null;
  const onAvatarFile = async (file: File | undefined) => {
    setAvatarError("");
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type) || file.size > 8 * 1024 * 1024) { setAvatarError(t("auth.avatarInvalid")); return; }
    try {
      const bmp = await createImageBitmap(file);
      const size = 256, canvas = document.createElement("canvas");
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("canvas");
      const scale = Math.max(size / bmp.width, size / bmp.height);
      const w = bmp.width * scale, h = bmp.height * scale;
      ctx.drawImage(bmp, (size - w) / 2, (size - h) / 2, w, h);
      saveProfile({ ...profile, avatar: canvas.toDataURL("image/webp", 0.85) });
    } catch { setAvatarError(t("auth.avatarInvalid")); }
  };
  const linkCls = "flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-semibold text-[#F1F5F9] transition-colors hover:bg-white/[.06]";
  return (
    <div className="relative shrink-0" ref={ref}>
      <button onClick={() => setMenu(!menu)} aria-expanded={menu} aria-haspopup="menu" className={triggerCls} title={name}>
        <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full text-[12.5px] font-extrabold text-white" style={{ background: AVATAR_GRADIENTS[profile.color] }}>
          {avatarImg("h-full w-full") || initial}
        </span>
        <span className="min-w-0 truncate">{name}</span>
        <span aria-hidden className="shrink-0 text-[12.5px] text-[#A5B1C2]">▾</span>
      </button>
      {menu && (
        <div role="menu" className="absolute right-0 top-full z-[70] mt-2 flex max-h-[calc(100dvh-7.5rem)] w-[min(19rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-[#273247] bg-[#111827] shadow-[0_24px_60px_-20px_rgba(0,0,0,.85)]">
          <div className="relative shrink-0 overflow-hidden px-4 pb-4 pt-4" style={{ background: "linear-gradient(135deg,rgba(139,124,246,.22),rgba(34,211,238,.10) 60%,transparent)" }}>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-base font-extrabold text-white ring-2 ring-white/20" style={{ background: AVATAR_GRADIENTS[profile.color] }}>
                {avatarImg("h-full w-full") || initial}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-white">{name}</p>
                <p className="truncate text-xs text-[#A5B1C2]">{subLabel}</p>
              </div>
              <span className="ml-auto flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-black/25 px-2 py-1 text-[12.5px] font-bold uppercase tracking-wider text-[#A5B1C2]">
                <span className={`h-1.5 w-1.5 rounded-full ${wrongNet ? "bg-amber-400" : "bg-[#2DD4A7]"}`} aria-hidden />
                {t("auth.network")}
              </span>
            </div>
          </div>

          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-3 [scrollbar-width:thin]">
            <div className="rounded-2xl border border-[#273247] bg-[#0B1020] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12.5px] font-bold uppercase tracking-widest text-[#A5B1C2]">
                  {embedded ? t("auth.embeddedWallet") : t("auth.yourWallet")}
                </p>
                <p className="text-[12.5px] font-semibold text-[#A5B1C2]">
                  {t("auth.balance")}: <span className="font-mono font-bold text-white">{wallet ? (balance ? `${Number(formatEther(balance.value)).toFixed(4)} tBNB` : balanceLoading && !balanceError ? "…" : "—") : "—"}</span>
                </p>
              </div>
              {wallet ? (
                <>
                  <p className="mt-1.5 select-all break-all font-mono text-xs leading-relaxed text-[#F1F5F9]">{wallet}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button className="rounded-2xl bg-[#8B7CF6] px-3 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-[#7C6CF0]"
                      onClick={async () => {
                        const ok = await copyText(wallet);
                        setCopied(ok ? "ok" : "fail");
                        setTimeout(() => setCopied("idle"), 2200);
                      }}>
                      {copied === "ok" ? `✓ ${t("auth.copied")}` : t("auth.copy")}
                    </button>
                    <a href={`https://testnet.bscscan.com/address/${wallet}`} target="_blank" rel="noreferrer"
                      className="flex items-center justify-center rounded-2xl border border-[#273247] bg-white/[.03] px-3 py-2.5 text-[13px] font-semibold text-[#F1F5F9] transition-colors hover:border-[#8B7CF6]/60">
                      {t("auth.explorer")} ↗
                    </a>
                  </div>
                  {copied === "fail" && <p className="mt-2 text-xs leading-relaxed text-amber-300" role="alert">{t("auth.copyFailed")}</p>}
                  {balance && balance.value < 5000000000000000n && (
                    <div className="mt-3 rounded-2xl border border-cyan-400/25 bg-cyan-400/[.07]">
                      <button type="button" onClick={() => setFaucetOpen(!faucetOpen)} aria-expanded={faucetOpen}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-[12.5px] font-bold text-cyan-100 transition-colors hover:bg-cyan-400/[.06]">
                        <span>{t("auth.faucetToggle")}</span>
                        <span aria-hidden className={`shrink-0 text-[12.5px] transition-transform duration-200 ${faucetOpen ? "rotate-180" : ""}`}>▾</span>
                      </button>
                      {faucetOpen && (
                      <div className="px-3 pb-3">
                      <p className="text-[12.5px] leading-relaxed text-cyan-100/90">{t("auth.faucetHint")}</p>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer"
                          className="flex items-center justify-center rounded-2xl border border-cyan-400/40 bg-cyan-400/10 px-2 py-2 text-center text-[12.5px] font-bold text-cyan-100 transition-colors hover:bg-cyan-400/15">
                          {t("auth.faucet")}
                        </a>
                        <a href="https://t.me/bnbchain_official_bot" target="_blank" rel="noreferrer"
                          className="flex items-center justify-center rounded-2xl border border-cyan-400/40 bg-cyan-400/10 px-2 py-2 text-center text-[12.5px] font-bold text-cyan-100 transition-colors hover:bg-cyan-400/15">
                          {t("auth.faucetBot")}
                        </a>
                      </div>
                      </div>
                      )}
                    </div>
                  )}
                </>
              ) : walletError ? (
                <div className="mt-1.5">
                  <p className="text-xs leading-relaxed text-rose-300" role="alert">{t("auth.walletCreateFailed")}</p>
                  <p className="mt-1 break-words text-[12.5px] leading-relaxed text-[#A5B1C2]">{walletError}</p>
                  <button onClick={onRetryWallet} disabled={walletCreating}
                    className="mt-2.5 w-full rounded-2xl bg-[#8B7CF6] px-3 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-[#7C6CF0] disabled:opacity-50">
                    {walletCreating ? t("auth.walletCreating") : t("auth.walletRetry")}
                  </button>
                </div>
              ) : (
                <p className="mt-1.5 flex items-center gap-2 text-xs leading-relaxed text-amber-300" role="status">
                  <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-amber-300/30 border-t-amber-300" aria-hidden />
                  {t("auth.walletCreating")}
                </p>
              )}
              {wallet && <CusdcPanel wallet={wallet} />}
              {wrongNet && (
                <button disabled={switching} className="mt-2.5 flex w-full items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-sm font-semibold text-amber-200 transition-colors hover:bg-amber-400/15 disabled:opacity-50"
                  onClick={() => switchChain({ chainId: bscTestnet.id })}>
                  {switching ? t("auth.loading") : t("wallet.switch")}
                </button>
              )}
            </div>

            <nav className="mt-2 grid" aria-label={t("auth.account")}>
              {wallet && <Link href={`/seller/${wallet}`} onClick={() => setMenu(false)} className={linkCls}><span aria-hidden>◆</span>{t("auth.myListings")}</Link>}
              <Link href="/submit" onClick={() => setMenu(false)} className={linkCls}><span aria-hidden>＋</span>{t("auth.sellIdea")}</Link>
              <Link href="/auctions" onClick={() => setMenu(false)} className={linkCls}><span aria-hidden>⚖</span>{t("auth.auctions")}</Link>
              <button onClick={() => setCustomizing(!customizing)} aria-expanded={customizing} className={`${linkCls} text-left`}>
                <span aria-hidden>✎</span>{t("auth.customize")}
                <span aria-hidden className="ml-auto text-[12.5px] text-[#A5B1C2]">{customizing ? "▴" : "▾"}</span>
              </button>
            </nav>

            {customizing && (
              <div ref={customizeRef} className="mt-1 rounded-2xl border border-[#273247] bg-white/[.02] p-3.5">
                <p className="text-xs font-bold text-[#F1F5F9]">{t("auth.avatarPhoto")}</p>
                <div className="mt-2 flex items-center gap-3">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full text-lg font-extrabold text-white ring-2 ring-white/20" style={{ background: AVATAR_GRADIENTS[profile.color] }}>
                    {avatarImg("h-full w-full") || initial}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <label className="cursor-pointer rounded-2xl bg-[#8B7CF6] px-3 py-2 text-[12.5px] font-bold text-white transition-colors hover:bg-[#7C6CF0]">
                      {profile.avatar ? t("auth.avatarChange") : t("auth.avatarUpload")}
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only"
                        onChange={(e) => { onAvatarFile(e.target.files?.[0]); e.target.value = ""; }} />
                    </label>
                    {profile.avatar && (
                      <button onClick={() => saveProfile({ ...profile, avatar: "" })}
                        className="rounded-2xl border border-rose-400/40 bg-rose-400/10 px-3 py-2 text-[12.5px] font-bold text-rose-200 transition-colors hover:bg-rose-400/15">
                        {t("auth.avatarRemove")}
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#A5B1C2]">{t("auth.avatarHint")}</p>
                {avatarError && <p role="alert" className="mt-1.5 text-[12.5px] font-semibold text-rose-300">{avatarError}</p>}
                <label className="mt-3.5 block text-xs font-bold text-[#F1F5F9]">{t("auth.displayName")}
                  <input value={draftName} maxLength={32} onChange={(e) => setDraftName(e.target.value)}
                    placeholder={displayName}
                    className="mt-1.5 w-full rounded-2xl border border-[#273247] bg-[#0B1020] px-3 py-2.5 text-sm font-normal text-[#F1F5F9] outline-none transition-colors placeholder:text-[#A5B1C2]/60 focus:border-[#8B7CF6]" />
                </label>
                <p className="mt-1 text-[12.5px] text-[#A5B1C2]">{t("auth.displayNameHint")}</p>
                <p className="mt-3 text-xs font-bold text-[#F1F5F9]">{t("auth.avatarColor")}</p>
                <div className="mt-2 flex gap-2">
                  {AVATAR_GRADIENTS.map((g, i) => (
                    <button key={g} aria-label={`${t("auth.avatarColor")} ${i + 1}`} aria-pressed={profile.color === i}
                      onClick={() => saveProfile({ ...profile, color: i })}
                      className={`h-11 w-11 rounded-full transition-transform hover:scale-110 ${profile.color === i ? "ring-2 ring-white ring-offset-2 ring-offset-[#111827]" : ""}`}
                      style={{ background: g }} />
                  ))}
                </div>
                <button className="mt-3.5 w-full rounded-2xl bg-[#8B7CF6] px-3 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-[#7C6CF0]"
                  onClick={() => { saveProfile({ ...profile, name: draftName.trim() }); setCustomizing(false); }}>
                  {t("auth.save")}
                </button>
              </div>
            )}


            {linked && (
              <div className="mt-3 rounded-2xl border border-[#273247] bg-white/[.02] p-3.5">
                <p className="text-xs font-bold text-[#F1F5F9]">{t("auth.linkedAccounts")}</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[#A5B1C2]">{t("auth.linkNote")}</p>
                <ul className="mt-2.5 space-y-2">
                  {([
                    ["google", "Google", linked.google],
                    ["email", "Email", linked.email],
                    ["twitter", "X", linked.twitter],
                  ] as const).map(([provider, label, value]) => (
                    <li key={provider} className="flex items-center gap-2.5">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#273247] bg-[#0B1020] text-xs font-extrabold text-white">
                        {provider === "google" ? "G" : provider === "email" ? "✉" : "𝕏"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-bold text-[#F1F5F9]">{label}</span>
                        {value && <span className="block truncate text-[12.5px] text-[#A5B1C2]">{value}</span>}
                      </span>
                      {value ? (
                        <span className="shrink-0 rounded-full border border-[#2DD4A7]/40 bg-[#2DD4A7]/10 px-2 py-1 text-[12.5px] font-extrabold uppercase tracking-wider text-[#2DD4A7]">✓ {t("auth.linked")}</span>
                      ) : (
                        <button onClick={() => linked.onLink(provider)}
                          className="shrink-0 rounded-full bg-[#8B7CF6] px-3 py-1.5 text-[12.5px] font-extrabold uppercase tracking-wider text-white transition-colors hover:bg-[#7C6CF0]">
                          {t("auth.link")}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {linked.message && (
                  <p role="status" className={`mt-2.5 rounded-2xl border px-3 py-2 text-[12.5px] leading-relaxed ${linked.messageOk ? "border-[#2DD4A7]/40 bg-[#2DD4A7]/10 text-emerald-200" : "border-amber-400/30 bg-amber-400/10 text-amber-200"}`}>
                    {linked.message}
                  </p>
                )}
              </div>
            )}

            <span className="sr-only">{short}</span>
          </div>
          <div className="shrink-0 border-t border-[#273247] px-4 py-2">
            <button className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold text-rose-300 transition-colors hover:bg-rose-400/10"
              onClick={() => { setMenu(false); onExit(); }}>
              <span aria-hidden>⏻</span>{exitLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Header chip for an external wallet connected without social login:
 *  shortened address, copy, switch-network prompt, disconnect. */
function WalletChip({ address, chainId }: { address: string; chainId?: number }) {
  const { t } = useLang();
  const { disconnect } = useDisconnect();
  return (
    <AccountMenu
      key={`wallet:${address.toLowerCase()}`}
      profileKey={`wallet:${address.toLowerCase()}`}
      displayName={`${address.slice(0, 6)}…${address.slice(-4)}`}
      subLabel={t("auth.viaWallet")}
      wallet={address}
      embedded={false}
      chainId={chainId}
      exitLabel={t("wallet.disconnect")}
      onExit={() => disconnect()}
    />
  );
}

/** Shown until NEXT_PUBLIC_PRIVY_APP_ID is configured in Vercel env. */
function FallbackAuth() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const { address, isConnected, chainId } = useAccount();
  if (isConnected && address) return <WalletChip address={address} chainId={chainId} />;
  return (
    <>
      <button onClick={() => setOpen(true)} className={triggerCls} title={t("auth.login")}>
        <span className="truncate">{t("auth.login")}</span>
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)}>
          <p className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 text-sm text-amber-200">{t("auth.notReady")}</p>
          <div className="mt-3 grid gap-2.5">
            <button disabled className={btnCls}><span aria-hidden className="font-extrabold">G</span>{t("auth.google")}</button>
            <button disabled className={btnCls}><span aria-hidden>✉️</span>{t("auth.email")}</button>
            <button disabled className={btnCls}><span aria-hidden className="font-extrabold">𝕏</span>{t("auth.x")}</button>
            <ExternalWalletOption onDone={() => setOpen(false)} onError={setError} />
            {error && <p className="rounded-2xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-sm text-rose-200">{error}</p>}
          </div>
        </Modal>
      )}
    </>
  );
}

function PrivyAuth() {
  // Static imports only: a lazy require() loads a second copy of the Privy
  // module, whose React context never sees PrivyProvider — `ready` then
  // stays false forever and the button is stuck on "Please wait…".
  const { t } = useLang();
  const { ready, authenticated, user, logout } = usePrivy();
  const { initOAuth } = useLoginWithOAuth();
  const { sendCode, loginWithCode } = useLoginWithEmail();
  const { address, isConnected, chainId } = useAccount();
  const { wallets } = useWallets();
  const { createWallet } = useCreateWallet();
  const { switchChain } = useSwitchChain();
  // External wallets (MetaMask…) connect through Privy's own modal: the
  // @privy-io/wagmi config strips injected connectors, so wagmi connect()
  // silently did nothing. Privy syncs the connected wallet into wagmi.
  const { connectWallet } = useConnectWallet({
    onSuccess: ({ wallet: w }) => {
      setOpen(false); setBusy(false);
      if ("chainId" in w && w.chainId !== `eip155:${bscTestnet.id}`) {
        try { switchChain({ chainId: bscTestnet.id }); } catch {}
      }
    },
    onError: () => { setBusy(false); setError(t("auth.walletError")); },
  });
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"choose" | "email" | "code">("choose");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [linkMessage, setLinkMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [walletCreating, setWalletCreating] = useState(false);
  const [walletCreateError, setWalletCreateError] = useState("");
  const [walletRetryNonce, setWalletRetryNonce] = useState(0);
  const walletAttemptRef = useRef("");
  const { linkGoogle, linkEmail, linkTwitter } = useLinkAccount({
    onSuccess: () => setLinkMessage({ text: t("auth.linkSuccess"), ok: true }),
    onError: () => setLinkMessage({ text: t("auth.linkError"), ok: false }),
  });
  const [readyTimedOut, setReadyTimedOut] = useState(false);
  useEffect(() => {
    if (ready) return;
    const id = setTimeout(() => setReadyTimedOut(true), 8000);
    return () => clearTimeout(id);
  }, [ready]);
  useEffect(() => { if (authenticated) setOpen(false); }, [authenticated]);

  // Resolve the real embedded wallet from every source Privy exposes:
  // wagmi address alone is empty until the embedded wallet syncs, and
  // user.wallet can be absent when several accounts are linked — that is
  // why the menu showed "—" and copy produced nothing.
  const isEmbedded = (w?: { walletClientType?: string; connectorType?: string }) =>
    w?.walletClientType === "privy" || w?.walletClientType === "privy-v2" || w?.connectorType === "embedded";
  const embeddedWallet = wallets.find(isEmbedded);
  const linkedWallets = user?.linkedAccounts?.filter(
    (a): a is Extract<typeof a, { type: "wallet" }> => a.type === "wallet",
  ) || [];
  const linkedEmbedded = linkedWallets.find(isEmbedded);
  const hasEmbedded = Boolean(embeddedWallet || linkedEmbedded || isEmbedded(user?.wallet || undefined));
  const wallet = embeddedWallet?.address || linkedEmbedded?.address
    || (isEmbedded(user?.wallet || undefined) ? user?.wallet?.address : "")
    || "";
  const accountEmail = user?.email?.address || user?.google?.email || "";
  const label = user?.twitter?.username ? `@${user.twitter.username}`
    : user?.google?.name || (accountEmail ? accountEmail.split("@")[0] : "")
    || (wallet ? `${wallet.slice(0, 6)}…${wallet.slice(-4)}` : t("auth.account"));
  const subLabel = user?.twitter?.username ? t("auth.viaX")
    : user?.google?.email ? `${t("auth.viaGoogle")} · ${user.google.email}`
    : accountEmail ? `${t("auth.viaEmail")} · ${accountEmail}` : t("auth.account");

  // Embedded-wallet creation must never spin forever. Root causes of the
  // stuck "being created…" state fixed here:
  //  1. createOnLogin was "users-without-wallets": accounts that already
  //     had any wallet associated (e.g. a linked MetaMask) never got an
  //     embedded wallet automatically. Providers now uses "all-users".
  //  2. The old effect depended on the whole `user` object and marked the
  //     attempt as done BEFORE its 2.5s timer fired; any Privy state
  //     update re-ran the effect, cleanup cancelled the timer, and the
  //     attempt guard then blocked every retry — spinner forever.
  //  3. If createWallet() resolved but the wallet had not synced into
  //     useWallets/user yet, nothing re-checked, so the menu kept showing
  //     "being created…" with no error and no retry.
  //  4. The effect was gated on walletsReady; if that never flipped, the
  //     creation attempt never even started.
  const hasEmbeddedRef = useRef(false);
  hasEmbeddedRef.current = hasEmbedded;
  const userId = user?.id || "";
  useEffect(() => {
    if (!ready || !authenticated || !userId || hasEmbedded) return;
    const attemptKey = `${userId}:${walletRetryNonce}`;
    if (walletAttemptRef.current === attemptKey) return;
    walletAttemptRef.current = attemptKey;
    let started = false;
    // Brief grace period for Privy's automatic createOnLogin + wallet sync
    // so the manual call does not race it ("already exists" is also handled).
    const timer = setTimeout(async () => {
      started = true;
      if (hasEmbeddedRef.current) return;
      setWalletCreating(true); setWalletCreateError("");
      try {
        await Promise.race([
          createWallet(),
          new Promise((_, reject) => setTimeout(() => reject(new Error("Timed out after 20s waiting for Privy to create the wallet.")), 20000)),
        ]);
        // Creation resolved: wait for the wallet to sync into state. If it
        // does not appear, surface a retry instead of spinning forever.
        const deadline = Date.now() + 12000;
        while (!hasEmbeddedRef.current && Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 500));
        }
        if (!hasEmbeddedRef.current && walletAttemptRef.current === attemptKey) {
          setWalletCreateError("Wallet was created but has not synced yet. Tap retry, or reload the page.");
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        // Lost the race with automatic creation: wallet exists / is syncing.
        if (!/already (has|exists)/i.test(msg) && walletAttemptRef.current === attemptKey) {
          setWalletCreateError(msg.slice(0, 240));
        }
      } finally {
        if (walletAttemptRef.current === attemptKey) setWalletCreating(false);
      }
    }, walletRetryNonce === 0 ? 3000 : 0);
    return () => {
      clearTimeout(timer);
      // Timer never fired (effect re-ran first): release the attempt guard
      // so the next run can actually schedule creation.
      if (!started && walletAttemptRef.current === attemptKey) walletAttemptRef.current = "";
    };
  }, [ready, authenticated, userId, hasEmbedded, walletRetryNonce, createWallet]);

  async function oauth(provider: "google" | "twitter") {
    setBusy(true); setError("");
    try { await initOAuth({ provider }); } catch { setError(t("auth.error")); setBusy(false); }
  }
  async function emailSend() {
    setBusy(true); setError("");
    try { await sendCode({ email }); setStage("code"); } catch { setError(t("auth.error")); }
    setBusy(false);
  }
  async function emailVerify() {
    setBusy(true); setError("");
    try { await loginWithCode({ code }); } catch { setError(t("auth.error")); }
    setBusy(false);
  }

  if (!ready && !readyTimedOut) return <button disabled className={triggerCls} title={t("auth.loading")}><span className="truncate">{t("auth.loading")}</span></button>;

  if (authenticated) {
    return (
      <AccountMenu
        key={user?.id ? `privy:${user.id}` : "privy:pending"}
        profileKey={user?.id ? `privy:${user.id}` : "privy:pending"}
        displayName={label}
        subLabel={subLabel}
        wallet={wallet}
        embedded
        chainId={chainId}
        exitLabel={t("auth.logout")}
        onExit={() => logout()}
        walletError={walletCreateError}
        walletCreating={walletCreating}
        onRetryWallet={() => { walletAttemptRef.current = ""; setWalletCreateError(""); setWalletRetryNonce((n) => n + 1); }}
        linked={{
          google: user?.google?.email || undefined,
          email: user?.email?.address || undefined,
          twitter: user?.twitter?.username ? `@${user.twitter.username}` : undefined,
          onLink: (p) => {
            setLinkMessage(null);
            if (p === "google") linkGoogle();
            else if (p === "twitter") linkTwitter();
            else linkEmail();
          },
          message: linkMessage?.text,
          messageOk: linkMessage?.ok,
        }}
      />
    );
  }

  if (isConnected && address) {
    // Connected with an external wallet (MetaMask) without social login.
    const ext = wallets.find((w) => w.address.toLowerCase() === address.toLowerCase());
    return <WalletChip address={address} chainId={chainId} key={ext?.address || address} />;
  }

  return (
    <>
      <button onClick={() => { setOpen(true); setStage("choose"); setError(""); }}
        className={triggerCls} title={t("auth.login")}>
        <span className="truncate">{t("auth.login")}</span>
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)}>
          <div className="mt-4 grid gap-2.5">
            {!ready && <p className="rounded-2xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 text-sm text-amber-200">{t("auth.notReady")}</p>}
            {stage === "choose" && (<>
              <button disabled={busy} className={btnCls} onClick={() => oauth("google")}>
                <span aria-hidden className="font-extrabold">G</span>{t("auth.google")}</button>
              <button disabled={busy} className={btnCls} onClick={() => setStage("email")}>
                <span aria-hidden>✉️</span>{t("auth.email")}</button>
              <button disabled={busy} className={btnCls} onClick={() => oauth("twitter")}>
                <span aria-hidden className="font-extrabold">𝕏</span>{t("auth.x")}</button>
              <button disabled={busy} className={btnCls}
                onClick={() => { setError(""); connectWallet(); }}>
                <span aria-hidden>🦊</span>{t("auth.wallet")}</button>
            </>)}
            {stage === "email" && (<>
              <input type="email" inputMode="email" autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder={t("auth.emailPlaceholder")}
                className="w-full rounded-2xl border border-[#273247] bg-[#0B1020] px-4 py-3 text-sm text-[#F1F5F9] outline-none transition-colors placeholder:text-[#A5B1C2]/60 focus:border-[#8B7CF6]" />
              <button disabled={busy || !email.includes("@")} className={btnPrimaryCls} onClick={emailSend}>
                {busy ? t("auth.loading") : t("auth.sendCode")}</button>
            </>)}
            {stage === "code" && (<>
              <p className="text-sm text-[#A5B1C2]">{t("auth.codeSent")}</p>
              <input inputMode="numeric" autoComplete="one-time-code" value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder={t("auth.codePlaceholder")}
                className="w-full rounded-2xl border border-[#273247] bg-[#0B1020] px-4 py-3 text-center font-mono text-lg tracking-[.3em] text-[#F1F5F9] outline-none transition-colors placeholder:text-[#A5B1C2]/60 focus:border-[#8B7CF6]" />
              <button disabled={busy || code.length < 6} className={btnPrimaryCls} onClick={emailVerify}>
                {busy ? t("auth.loading") : t("auth.verify")}</button>
            </>)}
            {error && <p className="rounded-2xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-sm text-rose-200">{error}</p>}
          </div>
        </Modal>
      )}
    </>
  );
}

export default function AuthButton() {
  return PRIVY_APP_ID ? <PrivyAuth /> : <FallbackAuth />;
}
