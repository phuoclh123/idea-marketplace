"use client";
import { useEffect, useRef, useState } from "react";
import { useAccount, useConnect } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { useLang } from "@/lib/i18n";

export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID || "";

function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const { t } = useLang();
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}
        className="glass-strong max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-3xl p-5 shadow-lift sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white">{t("auth.title")}</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">{t("auth.sub")}</p>
          </div>
          <button onClick={onClose} aria-label={t("auth.close")}
            className="shrink-0 rounded-full border border-white/15 px-2.5 py-1 text-sm text-slate-300 hover:text-white">✕</button>
        </div>
        {children}
        <p className="mt-4 text-xs leading-relaxed text-slate-400">{t("auth.privacy")}</p>
      </div>
    </div>
  );
}

const btnCls = "flex w-full items-center justify-center gap-2.5 rounded-2xl border border-white/15 bg-white/[.06] px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/[.12] disabled:opacity-50";

function ExternalWalletOption({ onDone }: { onDone: () => void }) {
  const { t } = useLang();
  const { connect, connectors, isPending } = useConnect();
  return (
    <button disabled={isPending} className={btnCls}
      onClick={() => { connect({ connector: connectors[0], chainId: bscTestnet.id }); onDone(); }}>
      <span aria-hidden>🦊</span>{isPending ? t("auth.loading") : t("auth.wallet")}
    </button>
  );
}

/** Shown until NEXT_PUBLIC_PRIVY_APP_ID is configured in Vercel env. */
function FallbackAuth() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-ghost shrink-0 px-3.5 py-2 text-[13px] font-semibold sm:px-4 sm:text-sm">
        {t("auth.login")}
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)}>
          <p className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 text-sm text-amber-200">{t("auth.notReady")}</p>
          <div className="mt-3 grid gap-2.5">
            <button disabled className={btnCls}><span aria-hidden className="font-extrabold">G</span>{t("auth.google")}</button>
            <button disabled className={btnCls}><span aria-hidden>✉️</span>{t("auth.email")}</button>
            <button disabled className={btnCls}><span aria-hidden className="font-extrabold">𝕏</span>{t("auth.x")}</button>
            <ExternalWalletOption onDone={() => setOpen(false)} />
          </div>
        </Modal>
      )}
    </>
  );
}

function PrivyAuth() {
  // Lazy require so hooks only run inside PrivyProvider (mounted when app id exists).
  const { usePrivy, useLoginWithOAuth, useLoginWithEmail } = require("@privy-io/react-auth");
  const { t } = useLang();
  const { ready, authenticated, user, logout } = usePrivy();
  const { initOAuth } = useLoginWithOAuth();
  const { sendCode, loginWithCode } = useLoginWithEmail();
  const { address } = useAccount();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"choose" | "email" | "code">("choose");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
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

  if (!ready) return <button disabled className="btn-ghost shrink-0 px-3.5 py-2 text-[13px] sm:px-4 sm:text-sm">{t("auth.loading")}</button>;

  if (authenticated) {
    return (
      <div className="relative shrink-0" ref={menuRef}>
        <button onClick={() => setMenu(!menu)} className="btn-ghost flex items-center gap-2 px-3.5 py-2 text-[13px] font-semibold sm:px-4 sm:text-sm">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-violet2 to-rose2 text-[11px] font-extrabold text-white">
            {label.replace("@", "").slice(0, 1).toUpperCase()}
          </span>
          <span className="max-w-[110px] truncate">{label}</span>
        </button>
        {menu && (
          <div className="glass-strong absolute right-0 top-full z-[70] mt-2 w-64 rounded-2xl p-4 shadow-lift">
            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">{t("auth.embeddedWallet")}</p>
            <p className="mt-1 break-all font-mono text-xs text-white">{wallet || "—"}</p>
            <button className={`${btnCls} mt-3`} onClick={async () => {
              try { await navigator.clipboard.writeText(wallet); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {}
            }}>{copied ? t("auth.copied") : t("auth.copy")}</button>
            <button className={`${btnCls} mt-2`} onClick={() => { setMenu(false); logout(); }}>{t("auth.logout")}</button>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <button onClick={() => { setOpen(true); setStage("choose"); setError(""); }}
        className="btn-ghost shrink-0 px-3.5 py-2 text-[13px] font-semibold sm:px-4 sm:text-sm">
        {t("auth.login")}
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)}>
          <div className="mt-4 grid gap-2.5">
            {stage === "choose" && (<>
              <button disabled={busy} className={btnCls} onClick={() => oauth("google")}>
                <span aria-hidden className="font-extrabold">G</span>{t("auth.google")}</button>
              <button disabled={busy} className={btnCls} onClick={() => setStage("email")}>
                <span aria-hidden>✉️</span>{t("auth.email")}</button>
              <button disabled={busy} className={btnCls} onClick={() => oauth("twitter")}>
                <span aria-hidden className="font-extrabold">𝕏</span>{t("auth.x")}</button>
              <ExternalWalletOption onDone={() => setOpen(false)} />
            </>)}
            {stage === "email" && (<>
              <input type="email" inputMode="email" autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder={t("auth.emailPlaceholder")}
                className="w-full rounded-2xl border border-white/15 bg-white/[.06] px-4 py-3 text-sm text-white placeholder:text-slate-500" />
              <button disabled={busy || !email.includes("@")} className={btnCls} onClick={emailSend}>
                {busy ? t("auth.loading") : t("auth.sendCode")}</button>
            </>)}
            {stage === "code" && (<>
              <p className="text-sm text-slate-300">{t("auth.codeSent")}</p>
              <input inputMode="numeric" autoComplete="one-time-code" value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder={t("auth.codePlaceholder")}
                className="w-full rounded-2xl border border-white/15 bg-white/[.06] px-4 py-3 text-center font-mono text-lg tracking-[.3em] text-white placeholder:text-slate-500" />
              <button disabled={busy || code.length < 6} className={btnCls} onClick={emailVerify}>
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
