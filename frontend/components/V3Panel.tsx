"use client";
// V3 confidential settlement panel (23/12/2026). Live flow against
// IdeaMarketplaceV3 listing #1: mint+shield mock cUSDC -> 1h operator ->
// openUnlock (encrypted amount) -> KMS public-decrypt -> finalizeUnlock
// (ACL key grant, seller offline) -> user-decrypt key chunks + document.
// Every step is a real BSC testnet transaction; nothing here is simulated.
import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { encodeAbiParameters, keccak256 } from "viem";
import { useLang } from "@/lib/i18n";
import { V3_ADDRESS, CUSDC_ADDRESS, USDC_MOCK_ADDRESS, v3Abi, cusdcAbi, usdcMockAbi } from "@/lib/contracts";
import { useWalletWrite, walletErrorKey } from "@/lib/walletWrite";
import { encryptUint64For, publicDecryptProof, userDecryptHandles } from "@/lib/fhe";
import { decryptDocument } from "@/lib/crypto";
import { fetchCiphertextPackage, loadBuyerKeys, openMediaBundle, saveBuyerKeys } from "@/lib/keystore";
import { formatBytes, type Attachment } from "@/lib/attachments";

const E2E_FINALIZE_TX = "0xe4f9dd6e68505b3e9b243a8f182b6ee16c995d4929ae05d11e2b287ee9e3c344";
const fmt = (base: bigint) => (Number(base) / 1e6).toLocaleString(undefined, { maximumFractionDigits: 6 });

export default function V3Panel({ ideaId = 1n, onAccessChange }: {
  ideaId?: bigint; onAccessChange?: (level: number) => void;
} = {}) {
  const IDEA_ID = ideaId;
  const { t } = useLang();
  const { address } = useAccount();
  const publicClient = usePublicClient({ chainId: bscTestnet.id });
  const { write } = useWalletWrite();
  const [prices, setPrices] = useState<bigint[] | null>(null);
  const [access, setAccess] = useState<number | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [doneLevel, setDoneLevel] = useState<number | null>(null);
  const [doc, setDoc] = useState("");
  const [media, setMedia] = useState<Attachment[]>([]);
  // Paid escrow waiting on the Zama relayer reveal (e.g. relayer 503
  // readiness): money is in escrow, buyer must be able to resume
  // finalize or refund after the deadline instead of hitting PendingExists.
  const [pending, setPending] = useState<{ id: bigint; level: number; deadline: number } | null>(null);

  const refresh = useCallback(async () => {
    if (!publicClient) return;
    try {
      const idea = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "getIdea", args: [IDEA_ID] });
      setPrices([...idea.prices]);
      if (address) {
        const lvl = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "accessLevel", args: [IDEA_ID, address] });
        setAccess(Number(lvl)); onAccessChange?.(Number(lvl));
        let found: { id: bigint; level: number; deadline: number } | null = null;
        for (const level of [1, 2, 3]) {
          const key = keccak256(encodeAbiParameters(
            [{ type: "address" }, { type: "uint256" }, { type: "uint8" }], [address, IDEA_ID, level]));
          const id = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "pendingEscrowOf", args: [key] });
          if (id !== 0n) {
            const esc = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "getEscrow", args: [id] });
            found = { id, level, deadline: Number(esc[7]) };
            break;
          }
        }
        setPending(found);
      } else { setAccess(null); setPending(null); }
    } catch { /* RPC hiccup: panel still renders static evidence */ }
  }, [publicClient, address, IDEA_ID, onAccessChange]);
  useEffect(() => { refresh(); }, [refresh]);

  // F5 / revisit: if this browser already holds the buyer keys from the
  // purchase, reopen the document + media automatically — no extra click,
  // no seller online. (First open on a new device still needs one wallet
  // signature via the decrypt button to user-decrypt the FHE key chunks.)
  const autoOpened = useRef(false);
  useEffect(() => {
    if (autoOpened.current || !address || (access ?? 0) < 1 || doc) return;
    const keys = loadBuyerKeys(`v3-${IDEA_ID.toString()}`);
    if (!keys?.doc) return;
    autoOpened.current = true;
    (async () => {
      try {
        const idea = await publicClient!.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "getIdea", args: [IDEA_ID] });
        const pkg = await fetchCiphertextPackage(idea.ciphertextURI);
        if (!pkg) return;
        setDoc(await decryptDocument(pkg.pkg.doc.ciphertextB64, pkg.pkg.doc.ivB64, keys.doc!));
        const opened: Attachment[] = [];
        if ((access ?? 0) >= 2 && keys.l2) opened.push(...await openMediaBundle(pkg.pkg.media.l2, keys.l2));
        if ((access ?? 0) >= 3 && keys.l3) opened.push(...await openMediaBundle(pkg.pkg.media.l3, keys.l3));
        setMedia(opened);
      } catch { /* saved keys stale: manual decrypt button remains */ }
    })();
  }, [access, address, doc, publicClient, IDEA_ID]);

  async function waitReceipt(hash: `0x${string}`) {
    const deadline = Date.now() + 180_000;
    for (;;) {
      try {
        const r = await publicClient?.getTransactionReceipt({ hash });
        if (r) {
          if (r.status !== "success") throw new Error("reverted");
          return r;
        }
      } catch (e) {
        if (e instanceof Error && e.message === "reverted") throw e;
      }
      if (Date.now() > deadline) throw new Error("receipt timeout");
      await new Promise((r) => setTimeout(r, 2500));
    }
  }

  async function decryptLevelKey(level: number, commitments: readonly `0x${string}`[]) {
    const handles: `0x${string}`[] = [];
    for (let i = 0; i < 4; i++) {
      handles.push(await publicClient!.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "keyChunk", args: [IDEA_ID, level, i] }));
    }
    const words = await userDecryptHandles(handles, V3_ADDRESS, address!);
    const keyBytes = new Uint8Array(32);
    words.forEach((w, i) => {
      const hex = w.toString(16).padStart(16, "0");
      for (let j = 0; j < 8; j++) keyBytes[i * 8 + j] = parseInt(hex.slice(j * 2, j * 2 + 2), 16);
    });
    if (keccak256(keyBytes).toLowerCase() !== commitments[level - 1].toLowerCase())
      throw new Error(`level ${level} key commitment mismatch`);
    return btoa(String.fromCharCode(...keyBytes));
  }

  async function decryptMyDocument() {
    if (!address || !publicClient) return;
    setBusy(t("v3.stepKeys")); setError("");
    try {
      const idea = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "getIdea", args: [IDEA_ID] });
      const lvl = Number(await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "accessLevel", args: [IDEA_ID, address] }));
      if (lvl < 1) throw new Error("no access level yet");
      // Key mapping (submit): L1 = document key, L2 = media image #1 key,
      // L3 = media images #2-5 + files key. Decrypt only granted levels;
      // higher chunks stay ACL-blocked by the contract/relayer.
      const keys: { doc?: string; l2?: string; l3?: string } = {};
      keys.doc = await decryptLevelKey(1, idea.keyCommitments);
      if (lvl >= 2) keys.l2 = await decryptLevelKey(2, idea.keyCommitments);
      if (lvl >= 3) keys.l3 = await decryptLevelKey(3, idea.keyCommitments);
      saveBuyerKeys(`v3-${IDEA_ID.toString()}`, keys);
      const pkg = await fetchCiphertextPackage(idea.ciphertextURI);
      if (!pkg) throw new Error("ciphertext package not reachable");
      setDoc(await decryptDocument(pkg.pkg.doc.ciphertextB64, pkg.pkg.doc.ivB64, keys.doc));
      const opened: Attachment[] = [];
      if (lvl >= 2) opened.push(...await openMediaBundle(pkg.pkg.media.l2, keys.l2));
      if (lvl >= 3) opened.push(...await openMediaBundle(pkg.pkg.media.l3, keys.l3));
      setMedia(opened);
      onAccessChange?.(lvl);
    } catch (e) {
      const key = walletErrorKey(e);
      setError(t("v3.error", { msg: key ? t(key) : (e instanceof Error ? e.message.slice(0, 160) : "") }));
    } finally { setBusy(""); }
  }

  async function resumePending() {
    if (!address || !publicClient || !pending) return;
    setError(""); setBusy(t("v3.stepFinalize"));
    try {
      const esc = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "getEscrow", args: [pending.id] });
      const proof = await publicDecryptProof(esc[11], address);
      await waitReceipt(await write({ address: V3_ADDRESS, abi: v3Abi, functionName: "finalizeUnlock", args: [pending.id, proof.abiEncodedCleartexts, proof.decryptionProof] }, address));
      if (!proof.clearValue) throw new Error("paid-enough=false — refunded in full on-chain, top up and buy again");
      setDoneLevel(pending.level); setPending(null);
      await refresh(); await decryptMyDocument();
    } catch (e) {
      const key = walletErrorKey(e);
      setError(t("v3.error", { msg: key ? t(key) : (e instanceof Error ? e.message.slice(0, 160) : "") }));
    } finally { setBusy(""); }
  }

  async function refundPending() {
    if (!address || !pending) return;
    setError(""); setBusy(t("v3.refund"));
    try {
      await waitReceipt(await write({ address: V3_ADDRESS, abi: v3Abi, functionName: "refundOnRevealTimeout", args: [pending.id] }, address));
      setPending(null); await refresh();
    } catch (e) {
      const key = walletErrorKey(e);
      setError(t("v3.error", { msg: key ? t(key) : (e instanceof Error ? e.message.slice(0, 160) : "") }));
    } finally { setBusy(""); }
  }

  async function buy(level: number) {
    if (!address || !publicClient || !prices) return;
    setError(""); setDoneLevel(null);
    try {
      // 1) Fund: mint + shield 100 mock cUSDC (free, resume-friendly).
      setBusy(t("v3.stepShield"));
      const amount = 100_000_000n;
      const bal = await publicClient.readContract({ address: USDC_MOCK_ADDRESS, abi: usdcMockAbi, functionName: "balanceOf", args: [address] });
      if (bal < amount) await waitReceipt(await write({ address: USDC_MOCK_ADDRESS, abi: usdcMockAbi, functionName: "mint", args: [address, amount] }, address));
      const allowance = await publicClient.readContract({ address: USDC_MOCK_ADDRESS, abi: usdcMockAbi, functionName: "allowance", args: [address, CUSDC_ADDRESS] });
      if (allowance < amount) await waitReceipt(await write({ address: USDC_MOCK_ADDRESS, abi: usdcMockAbi, functionName: "approve", args: [CUSDC_ADDRESS, amount] }, address));
      await waitReceipt(await write({ address: CUSDC_ADDRESS, abi: cusdcAbi, functionName: "wrap", args: [address, amount] }, address));
      // 2) Operator grant so the escrow can pull the encrypted amount.
      // Skip the extra signature while a previous grant is still valid;
      // an expired grant is the NotOperator revert buyers used to hit.
      const isOp = await publicClient.readContract({ address: CUSDC_ADDRESS, abi: cusdcAbi, functionName: "isOperator", args: [address, V3_ADDRESS] }).catch(() => false);
      if (!isOp) {
        setBusy(t("v3.stepOperator"));
        const until = Math.floor(Date.now() / 1000) + 7200;
        await waitReceipt(await write({ address: CUSDC_ADDRESS, abi: cusdcAbi, functionName: "setOperator", args: [V3_ADDRESS, until] }, address));
      }
      // 3) Open escrow with the amount encrypted for the v3 contract.
      setBusy(t("v3.stepOpen"));
      const escrowId = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "nextEscrowId", args: [] });
      const enc = await encryptUint64For(prices[level - 1], V3_ADDRESS, address);
      await waitReceipt(await write({ address: V3_ADDRESS, abi: v3Abi, functionName: "openUnlock", args: [IDEA_ID, level, enc.encryptedValue, enc.inputProof] }, address));
      // 4) KMS reveal of the paid-enough boolean + finalize (ACL key grant).
      setBusy(t("v3.stepFinalize"));
      const esc = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "getEscrow", args: [escrowId] });
      setPending({ id: escrowId, level, deadline: Number(esc[7]) });
      setPending({ id: escrowId, level, deadline: Number(esc[7]) });
      const proof = await publicDecryptProof(esc[11], address);
      // Always finalize on-chain: a short payment is refunded in full by
      // the contract and the buyer may retry — never leave it stuck pending.
      await waitReceipt(await write({ address: V3_ADDRESS, abi: v3Abi, functionName: "finalizeUnlock", args: [escrowId, proof.abiEncodedCleartexts, proof.decryptionProof] }, address));
      if (!proof.clearValue) throw new Error("paid-enough=false — refunded in full on-chain, top up and buy again");
      setDoneLevel(level); setPending(null);
      await refresh();
      await decryptMyDocument();
    } catch (e) {
      const key = walletErrorKey(e);
      setError(t("v3.error", { msg: key ? t(key) : (e instanceof Error ? e.message.slice(0, 160) : "") }));
    } finally { setBusy(""); }
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("v3.eyebrow")}</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">{t("v3.title")}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#A5B1C2] sm:text-base">{t("v3.body")}</p>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <a href={`https://testnet.bscscan.com/address/${V3_ADDRESS}`} target="_blank" rel="noreferrer" className="text-[#B7A6FF] underline-offset-4 transition hover:underline">{t("v3.contract")}: {V3_ADDRESS.slice(0, 10)}…</a>
        <a href={`https://testnet.bscscan.com/tx/${E2E_FINALIZE_TX}`} target="_blank" rel="noreferrer" className="text-[#B7A6FF] underline-offset-4 transition hover:underline">{t("v3.evidenceTx")}</a>
      </div>
      {access !== null && <p className="mt-4 text-sm font-semibold text-emerald-300">{t("v3.yourAccess", { n: access })}</p>}
      {!address ? (
        <p className="mt-4 rounded-2xl border border-[#344158] bg-[#111827] px-4 py-3 text-sm leading-relaxed text-[#A5B1C2]">{t("v3.connect")}</p>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {[1, 2, 3].map((level) => (
            <div key={level} className="rounded-2xl border border-[#344158] bg-[#111827] px-4 py-4">
              <p className="text-sm font-semibold text-white">{t("v3.level", { n: level })}</p>
              <p className="mt-1 font-mono text-lg text-[#B7A6FF]">{prices ? t("v3.price", { p: fmt(prices[level - 1]) }) : "…"}</p>
              <button type="button" disabled={Boolean(busy) || !prices || (access ?? 0) >= level || pending?.level === level}
                onClick={() => buy(level)}
                className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-4 text-sm font-semibold text-white transition hover:from-[#8B6CFF] hover:to-[#22A8C9] disabled:opacity-50">
                {(access ?? 0) >= level ? t("v3.already") : t("v3.buy")}
              </button>
            </div>
          ))}
        </div>
      )}
      {address && (access ?? 0) >= 1 && !doc && (
        <button type="button" disabled={Boolean(busy)} onClick={decryptMyDocument}
          className="mt-4 inline-flex h-11 items-center justify-center rounded-2xl border border-[#344158] px-6 text-sm font-semibold text-white transition hover:border-[#46587A] hover:bg-[#1A2338] disabled:opacity-50">
          {t("v3.decrypt")}
        </button>
      )}
      {pending && (
        <div role="status" className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/[.06] px-4 py-3">
          <p className="text-sm leading-relaxed text-amber-200">{t("v3.pending", { id: pending.id.toString(), n: pending.level, time: new Date(pending.deadline * 1000).toLocaleString() })}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" disabled={Boolean(busy)} onClick={resumePending}
              className="inline-flex h-11 items-center justify-center rounded-2xl bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-6 text-sm font-semibold text-white disabled:opacity-50">{t("v3.resume")}</button>
            <button type="button" disabled={Boolean(busy) || Date.now() / 1000 <= pending.deadline} onClick={refundPending}
              className="inline-flex h-11 items-center justify-center rounded-2xl border border-[#344158] px-6 text-sm font-semibold text-white disabled:opacity-50">{t("v3.refund")}</button>
          </div>
        </div>
      )}
      {busy && <p role="status" className="mt-4 text-sm font-semibold text-[#B7A6FF]">{busy}</p>}
      {doneLevel !== null && <p role="status" className="mt-4 text-sm font-semibold text-emerald-300">✓ {t("v3.done", { n: doneLevel })}</p>}
      {error && <p role="alert" className="mt-4 text-sm font-semibold leading-relaxed text-rose-300">{error}</p>}
      {doc && (
        <div className="mt-5 rounded-2xl border border-emerald-400/25 bg-emerald-400/[.06] p-4">
          <p className="font-semibold text-emerald-200">{t("v3.docTitle")}</p>
          <p className="mt-1 break-words text-sm leading-relaxed text-[#A5B1C2]">{doc}</p>
        </div>
      )}
      {media.length > 0 && (
        <div className="mt-5">
          <p className="font-semibold text-emerald-200">{t("media.detailTitle")} · {media.length}</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {media.filter((a) => a.kind === "image").map((a) => (
              <figure key={a.id} className="overflow-hidden rounded-2xl border border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`data:${a.mime};base64,${a.dataB64}`} alt={a.name} className="h-40 w-full object-cover" />
                <figcaption className="truncate px-3 py-2 text-[12.5px] text-[#A5B1C2]" title={a.name}>{a.name} · {formatBytes(a.size)}</figcaption>
              </figure>
            ))}
          </div>
          <ul className="mt-3 space-y-2">
            {media.filter((a) => a.kind === "file").map((a) => (
              <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#111827] px-3.5 py-3">
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-100" title={a.name}>{a.name}</span>
                <span className="font-mono text-[12.5px] text-slate-500">{formatBytes(a.size)}</span>
                <a href={`data:${a.mime};base64,${a.dataB64}`} download={a.name} className="btn-ghost shrink-0 px-3.5 py-2 text-[12.5px]">{t("media.download")}</a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-5 text-xs leading-relaxed text-[#7E8CA3]">{t("v3.limits")}</p>
    </div>
  );
}
