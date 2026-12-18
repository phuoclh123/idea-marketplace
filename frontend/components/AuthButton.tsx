"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { useLang } from "@/lib/i18n";
import { usePrivy, useLoginWithOAuth, useLoginWithEmail, useConnectWallet, useWallets } from "@privy-io/react-auth";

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
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#273247] text-sm text-[#A5B1C2] transition-colors hover:border-[#8B7CF6]/60 hover:text-white">✕</button>
        </div>
        {children}
        <p className="mt-4 text-xs leading-relaxed text-[#A5B1C2]">{t("auth.privacy")}</p>
      </div>
    </div>, document.body);
}

const btnCls = "flex w-full items-center justify-center gap-2.5 rounded-[10px] border border-[#273247] bg-white/[.03] px-4 py-3 text-sm font-semibold text-[#F1F5F9] transition-colors hover:border-[#8B7CF6]/60 hover:bg-white/[.06] disabled:cursor-not-allowed disabled:opacity-50";
const btnPrimaryCls = "flex w-full items-center justify-center gap-2.5 rounded-[10px] bg-[#8B7CF6] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#7C6CF0] disabled:cursor-not-allowed disabled:opacity-50";
const triggerCls = "flex h-9 min-w-0 max-w-[84px] shrink-0 items-center justify-center gap-2 rounded-[10px] border border-[#273247] bg-white/[.03] px-2.5 text-xs font-semibold text-[#F1F5F9] transition-colors hover:border-[#8B7CF6]/60 hover:bg-white/[.06] disabled:cursor-not-allowed disabled:opacity-50 sm:max-w-[150px] sm:px-3.5 sm:text-[13px]";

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

/** Header chip for an external wallet connected without social login:
 *  shortened address, copy, switch-network prompt, disconnect. */
function WalletChip({ address, chainId }: { address: string; chainId?: number }) {
  const { t } = useLang();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: switching } = useSwitchChain();
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const wrongNet = chainId !== undefined && chainId !== bscTestnet.id;
  const short = `${address.slice(0, 6)}…${address.slice(-4)}`;
  return (
    <div className="relative shrink-0" ref={ref}>
      <button onClick={() => setMenu(!menu)} aria-expanded={menu} className={triggerCls} title={short}>
        <span className={`h-2 w-2 shrink-0 rounded-full ${wrongNet ? "bg-amber-400" : "bg-[#2DD4A7]"}`} aria-hidden />
        <span className="min-w-0 truncate font-mono">{short}</span>
      </button>
      {menu && (
        <div className="absolute left-1/2 top-full z-[70] mt-2 w-[min(16rem,calc(100vw-1.5rem))] -translate-x-1/2 rounded-xl border border-[#273247] bg-[#111827] p-4 shadow-[0_18px_40px_-16px_rgba(0,0,0,.75)] sm:left-auto sm:right-0 sm:translate-x-0">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#A5B1C2]">{t("auth.yourWallet")}</p>
          <p className="mt-1 break-all font-mono text-xs text-[#F1F5F9]">{address}</p>
          {wrongNet && (
            <button disabled={switching} className="mt-3 flex w-full items-center justify-center gap-2.5 rounded-[10px] border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm font-semibold text-amber-200 transition-colors hover:bg-amber-400/15 disabled:opacity-50"
              onClick={() => switchChain({ chainId: bscTestnet.id })}>
              {switching ? t("auth.loading") : t("wallet.switch")}
            </button>
          )}
          <button className={`${btnCls} mt-3`} onClick={async () => {
            try { await navigator.clipboard.writeText(address); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {}
          }}>{copied ? t("auth.copied") : t("auth.copy")}</button>
          <button className={`${btnCls} mt-2`} onClick={() => { setMenu(false); disconnect(); }}>{t("wallet.disconnect")}</button>
        </div>
      )}
    </div>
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
          <p className="mt-4 rounded-[10px] border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 text-sm text-amber-200">{t("auth.notReady")}</p>
          <div className="mt-3 grid gap-2.5">
            <button disabled className={btnCls}><span aria-hidden className="font-extrabold">G</span>{t("auth.google")}</button>
            <button disabled className={btnCls}><span aria-hidden>✉️</span>{t("auth.email")}</button>
            <button disabled className={btnCls}><span aria-hidden className="font-extrabold">𝕏</span>{t("auth.x")}</button>
            <ExternalWalletOption onDone={() => setOpen(false)} onError={setError} />
            {error && <p className="rounded-[10px] border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-sm text-rose-200">{error}</p>}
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
  const [menu, setMenu] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"choose" | "email" | "code">("choose");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [readyTimedOut, setReadyTimedOut] = useState(false);
  useEffect(() => {
    if (ready) return;
    const id = setTimeout(() => setReadyTimedOut(true), 8000);
    return () => clearTimeout(id);
  }, [ready]);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  useEffect(() => { if (authenticated) setOpen(false); }, [authenticated]);

  const wallet = address || user?.wallet?.address || "";
  const label = user?.twitter?.username ? `@${user.twitter.username}`
    : wallet ? `${wallet.slice(0, 6)}…${wallet.slice(-4)}` : t("auth.account");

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
      <div className="relative shrink-0" ref={menuRef}>
        <button onClick={() => setMenu(!menu)} aria-expanded={menu} className={triggerCls} title={label}>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8B7CF6] text-[11px] font-extrabold text-white">
            {label.replace("@", "").slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0 truncate">{label}</span>
        </button>
        {menu && (
          <div className="absolute left-1/2 top-full z-[70] mt-2 w-[min(16rem,calc(100vw-1.5rem))] -translate-x-1/2 rounded-xl border border-[#273247] bg-[#111827] p-4 shadow-[0_18px_40px_-16px_rgba(0,0,0,.75)] sm:left-auto sm:right-0 sm:translate-x-0">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#A5B1C2]">{t("auth.embeddedWallet")}</p>
            <p className="mt-1 break-all font-mono text-xs text-[#F1F5F9]">{wallet || "—"}</p>
            <button className={`${btnCls} mt-3`} onClick={async () => {
              try { await navigator.clipboard.writeText(wallet); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {}
            }}>{copied ? t("auth.copied") : t("auth.copy")}</button>
            <button className={`${btnCls} mt-2`} onClick={() => { setMenu(false); logout(); }}>{t("auth.logout")}</button>
          </div>
        )}
      </div>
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
            {!ready && <p className="rounded-[10px] border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 text-sm text-amber-200">{t("auth.notReady")}</p>}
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
                className="w-full rounded-[10px] border border-[#273247] bg-[#0B1020] px-4 py-3 text-sm text-[#F1F5F9] outline-none transition-colors placeholder:text-[#A5B1C2]/60 focus:border-[#8B7CF6]" />
              <button disabled={busy || !email.includes("@")} className={btnPrimaryCls} onClick={emailSend}>
                {busy ? t("auth.loading") : t("auth.sendCode")}</button>
            </>)}
            {stage === "code" && (<>
              <p className="text-sm text-[#A5B1C2]">{t("auth.codeSent")}</p>
              <input inputMode="numeric" autoComplete="one-time-code" value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder={t("auth.codePlaceholder")}
                className="w-full rounded-[10px] border border-[#273247] bg-[#0B1020] px-4 py-3 text-center font-mono text-lg tracking-[.3em] text-[#F1F5F9] outline-none transition-colors placeholder:text-[#A5B1C2]/60 focus:border-[#8B7CF6]" />
              <button disabled={busy || code.length < 6} className={btnPrimaryCls} onClick={emailVerify}>
                {busy ? t("auth.loading") : t("auth.verify")}</button>
            </>)}
            {error && <p className="rounded-[10px] border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-sm text-rose-200">{error}</p>}
          </div>
        </Modal>
      )}
    </>
  );
}

export default function AuthButton() {
  return PRIVY_APP_ID ? <PrivyAuth /> : <FallbackAuth />;
}
