"use client";
import { useEffect, useRef, useState } from "react";
import { usePublicClient } from "wagmi";
import { stringToHex } from "viem";
import { useLang } from "@/lib/i18n";
import { REGISTRY_ADDRESS, registryAbi } from "@/lib/contracts";
import { useWalletWrite, walletErrorKey } from "@/lib/walletWrite";
import { unwrapPayloadForBuyer, wrapPayloadForBuyer } from "@/lib/crypto";
import { isSeedListing } from "@/lib/seedListing";
import {
  exportKeystoreBackup, fetchCiphertextPackage, importKeystoreBackup, keystoreCounts,
  loadBuyerKeyPair, loadBuyerKeys, loadOrCreateBuyerKeyPair, loadSellerKeys, makeKeyRequest,
  parseKeyRequest, saveBuyerKeys, type KeyBundle,
} from "@/lib/keystore";

/** Wrapped-key delivery + recovery, on Idea Detail.
 *  Buyer: generates an ECDH keypair, sends the seller a key-request code,
 *  then unwraps the on-chain blob locally. Seller: pastes the code, wraps
 *  exactly the paid levels' keys, publishes only ciphertext on-chain. */
export default function KeyDeliveryPanel({ ideaId, contentHash, ciphertextURI, myLevel, isSeller, address }: {
  ideaId: string; contentHash: string; ciphertextURI: string;
  myLevel: number; isSeller: boolean; address?: string;
}) {
  const { t } = useLang();
  const publicClient = usePublicClient();
  const { write, isPending } = useWalletWrite();
  const [requestCode, setRequestCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [paste, setPaste] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [counts, setCounts] = useState({ seller: 0, buyer: 0, hasEcdh: false });
  // Delivery status timeline (V2.3): paid -> waiting seller -> ready -> done.
  const [keyState, setKeyState] = useState<"unknown" | "waiting" | "ready" | "done">("unknown");
  const fileRef = useRef<HTMLInputElement>(null);

  const seed = isSeedListing(ciphertextURI);
  useEffect(() => { setCounts(keystoreCounts()); }, []);
  useEffect(() => {
    if (seed || isSeller || myLevel === 0 || !address) return;
    let alive = true;
    loadOrCreateBuyerKeyPair().then((pair) => {
      if (alive) setRequestCode(makeKeyRequest(ideaId, address, pair.publicJwk));
    }).catch(() => {});
    return () => { alive = false; };
  }, [seed, ideaId, myLevel, isSeller, address]);

  useEffect(() => {
    if (seed || isSeller || myLevel === 0 || !address || !publicClient) return;
    let alive = true;
    const check = async () => {
      const local = loadBuyerKeys(ideaId);
      if (local && (local.doc || local.l2 || local.l3)) { if (alive) setKeyState("done"); return; }
      try {
        const blob = await publicClient.readContract({
          address: REGISTRY_ADDRESS!, abi: registryAbi, functionName: "wrappedKeyOf",
          args: [BigInt(ideaId), address as `0x${string}`],
        }) as string;
        if (alive) setKeyState(blob && blob !== "0x" ? "ready" : "waiting");
      } catch { if (alive) setKeyState((prev) => (prev === "unknown" ? "waiting" : prev)); }
    };
    void check();
    const id = setInterval(check, 20_000);
    return () => { alive = false; clearInterval(id); };
  }, [seed, ideaId, myLevel, isSeller, address, publicClient]);

  if (seed) return null;
  if (!isSeller && myLevel === 0) return null;

  async function copyRequest() {
    try { await navigator.clipboard.writeText(requestCode); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setStatus(requestCode); }
  }

  async function checkUnwrap() {
    if (!publicClient || !address) return;
    setBusy(true); setStatus(t("keys.checking"));
    try {
      const blob = await publicClient.readContract({
        address: REGISTRY_ADDRESS!, abi: registryAbi, functionName: "wrappedKeyOf",
        args: [BigInt(ideaId), address as `0x${string}`],
      }) as `0x${string}`;
      if (!blob || blob === "0x") { setStatus(t("keys.notPublished")); return; }
      const pair = loadBuyerKeyPair();
      if (!pair) { setStatus(t("keys.notPublished")); return; }
      const blobB64 = new TextDecoder().decode(
        Uint8Array.from(blob.slice(2).match(/.{2}/g) ?? [], (h) => parseInt(h, 16)),
      );
      const payload = JSON.parse(await unwrapPayloadForBuyer(blobB64, pair.privateJwk)) as KeyBundle;
      saveBuyerKeys(ideaId, payload);
      setCounts(keystoreCounts());
      setStatus(t("keys.unwrapped"));
      setTimeout(() => window.location.reload(), 1200);
    } catch (e) {
      setStatus(t("keys.unwrapFailed", { error: e instanceof Error ? e.message.slice(0, 120) : "unknown" }));
    } finally { setBusy(false); }
  }

  async function deliver() {
    const req = parseKeyRequest(paste);
    if (!req || req.ideaId !== ideaId) { setStatus(t("keys.badRequest")); return; }
    if (!publicClient) return;
    setBusy(true); setStatus(t("keys.delivering"));
    try {
      const level = await publicClient.readContract({
        address: REGISTRY_ADDRESS!, abi: registryAbi, functionName: "accessLevel",
        args: [BigInt(ideaId), req.buyer as `0x${string}`],
      }) as number;
      if (level === 0) { setStatus(t("keys.buyerNoAccess")); return; }
      let keys = loadSellerKeys(contentHash);
      if (!keys?.doc && !keys?.l2 && !keys?.l3) {
        const fetched = await fetchCiphertextPackage(ciphertextURI);
        keys = fetched?.legacyKeys ?? keys;
      }
      if (!keys || (!keys.doc && !keys.l2 && !keys.l3)) { setStatus(t("keys.noSellerKeys")); return; }
      // Only the paid levels' keys leave the seller browser, wrapped.
      const payload: KeyBundle = {};
      if (level >= 1 && keys.doc) { payload.doc = keys.doc; payload.saltB64 = keys.saltB64; }
      if (level >= 2 && keys.l2) payload.l2 = keys.l2;
      if (level >= 3 && keys.l3) payload.l3 = keys.l3;
      if (!payload.doc && !payload.l2 && !payload.l3) { setStatus(t("keys.noSellerKeys")); return; }
      const blob = await wrapPayloadForBuyer(JSON.stringify(payload), req.publicJwk);
      const hash = await write({
        address: REGISTRY_ADDRESS!, abi: registryAbi, functionName: "publishWrappedKey",
        args: [BigInt(ideaId), req.buyer as `0x${string}`, stringToHex(blob)],
      });
      setStatus(t("keys.delivered", { hash }));
    } catch (e) {
      const k = walletErrorKey(e);
      setStatus(k ? t(k) : e instanceof Error ? (e as { shortMessage?: string }).shortMessage ?? e.message : t("keys.unwrapFailed", { error: "unknown" }));
    } finally { setBusy(false); }
  }

  async function doExport() {
    if (passphrase.length < 8) { setStatus(t("keys.passphrase")); return; }
    const backup = await exportKeystoreBackup(passphrase);
    const url = URL.createObjectURL(new Blob([backup], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = "idea-marketplace-key-backup.json"; a.click();
    URL.revokeObjectURL(url);
    setStatus(t("keys.exported"));
  }

  async function doImport(file: File) {
    if (passphrase.length < 8) { setStatus(t("keys.passphrase")); return; }
    try {
      const result = await importKeystoreBackup(await file.text(), passphrase);
      setCounts(keystoreCounts());
      setStatus(t("keys.imported", result));
      setTimeout(() => window.location.reload(), 1200);
    } catch { setStatus(t("keys.importFailed")); }
  }

  return (
    <section className="glass mt-6 rounded-2xl p-6 sm:p-7" aria-label={t("keys.title")}>
      <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-mint" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="15" r="4.5" /><path d="m11.2 11.8 8.3-8.3M17 6l3 3M14 9l2.5 2.5" /></svg>
        {t("keys.title")}
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-slate-400">{t("keys.sub")}</p>
      <p className="mt-2 break-all font-mono text-[12.5px] text-slate-500">
        {ciphertextURI.startsWith("ipfs://") ? t("keys.storageIpfs", { uri: ciphertextURI }) : t("keys.storageLocal", { uri: ciphertextURI })}
      </p>

      {seed && <p className="mt-4 rounded-2xl border border-amber-300/30 bg-amber-400/[.08] px-4 py-3 text-[13px] leading-relaxed text-amber-100" role="alert">{t("keys.seedNotice")}</p>}
      {!seed && !isSeller && myLevel > 0 && (
        <div className="mt-5 rounded-2xl border border-white/[.08] bg-ink/50 p-4">
          <h3 className="text-sm font-extrabold text-white">{t("keys.buyerTitle", { level: myLevel })}</h3>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{t("keys.buyerStep1")}<br />{t("keys.buyerStep2")}</p>
          <ol className="mt-4 space-y-2" aria-label={t("keys.statusTitle")}>
            {([
              [t("keys.statusPaid", { level: myLevel }), true],
              [keyState === "ready" || keyState === "done" ? t("keys.statusReady") : t("keys.statusWaiting"), keyState === "ready" || keyState === "done"],
              [t("keys.statusDone"), keyState === "done"],
            ] as [string, boolean][]).map(([label, done], i) => (
              <li key={i} className="flex items-start gap-2.5 text-[13px]">
                <span aria-hidden className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[12.5px] font-bold ${done ? "bg-emerald-400/20 text-emerald-300" : "bg-white/[.07] text-slate-400"}`}>{done ? "✓" : i + 1}</span>
                <span className={done ? "font-semibold text-slate-100" : "text-slate-400"}>{label}</span>
              </li>
            ))}
          </ol>
          {keyState === "waiting" && <p className="mt-2 text-[12.5px] leading-relaxed text-amber-200/90">{t("keys.statusWaitingHint")}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={copyRequest} disabled={!requestCode} className="btn-ghost px-4 py-2 text-[13px]">
              {copied ? t("keys.copied") : t("keys.copyRequest")}
            </button>
            <button onClick={checkUnwrap} disabled={busy} className="btn-primary px-4 py-2 text-[13px]">
              {busy ? t("keys.checking") : t("keys.checkUnwrap")}
            </button>
          </div>
        </div>
      )}

      {!seed && isSeller && (
        <div className="mt-5 rounded-2xl border border-white/[.08] bg-ink/50 p-4">
          <h3 className="text-sm font-extrabold text-white">{t("keys.sellerTitle")}</h3>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-400">{t("keys.sellerSub")}</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-amber-200/90">{t("keys.statusSellerHint")}</p>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={3}
            placeholder={t("keys.pasteRequest")} aria-label={t("keys.pasteRequest")}
            className="input mt-3 resize-y font-mono text-[12.5px]" />
          <button onClick={deliver} disabled={busy || isPending || !paste.trim()} className="btn-primary mt-3 px-4 py-2 text-[13px]">
            {busy || isPending ? t("keys.delivering") : t("keys.deliver")}
          </button>
        </div>
      )}

      {!seed && <div className="mt-5 rounded-2xl border border-white/[.08] bg-ink/50 p-4">
        <h3 className="text-sm font-extrabold text-white">{t("keys.recoveryTitle")}</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-slate-400">{t("keys.recoverySub")}</p>
        <p className="mt-2 text-[12.5px] font-semibold text-slate-300">{t("keys.counts", { seller: counts.seller, buyer: counts.buyer })}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)}
            placeholder={t("keys.passphrase")} aria-label={t("keys.passphrase")}
            className="input min-w-0 flex-1 basis-56" autoComplete="new-password" />
          <button onClick={doExport} className="btn-ghost px-4 py-2 text-[13px]">{t("keys.export")}</button>
          <button onClick={() => fileRef.current?.click()} className="btn-ghost px-4 py-2 text-[13px]">{t("keys.import")}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label={t("keys.import")}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void doImport(f); e.target.value = ""; }} />
        </div>
      </div>}

      {status && <p className="mt-4 break-all rounded-2xl border border-white/10 bg-ink/60 px-3.5 py-2.5 text-[13px] text-slate-200" role="status">{status}</p>}
    </section>
  );
}
