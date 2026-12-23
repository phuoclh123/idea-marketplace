"use client";
// V3 confidential settlement panel (23/12/2026). Live flow against
// IdeaMarketplaceV3 listing #1: mint+shield mock cUSDC -> 1h operator ->
// openUnlock (encrypted amount) -> KMS public-decrypt -> finalizeUnlock
// (ACL key grant, seller offline) -> user-decrypt key chunks + document.
// Every step is a real BSC testnet transaction; nothing here is simulated.
import { useCallback, useEffect, useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { keccak256 } from "viem";
import { useLang } from "@/lib/i18n";
import { V3_ADDRESS, CUSDC_ADDRESS, USDC_MOCK_ADDRESS, v3Abi, cusdcAbi, usdcMockAbi } from "@/lib/contracts";
import { useWalletWrite, walletErrorKey } from "@/lib/walletWrite";
import { encryptUint64For, publicDecryptProof, userDecryptHandles } from "@/lib/fhe";
import { decryptDocument } from "@/lib/crypto";
import { fetchCiphertextPackage } from "@/lib/keystore";

const IDEA_ID = 1n;
const E2E_FINALIZE_TX = "0xe4f9dd6e68505b3e9b243a8f182b6ee16c995d4929ae05d11e2b287ee9e3c344";
const fmt = (base: bigint) => (Number(base) / 1e6).toLocaleString(undefined, { maximumFractionDigits: 6 });

export default function V3Panel() {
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

  const refresh = useCallback(async () => {
    if (!publicClient) return;
    try {
      const idea = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "getIdea", args: [IDEA_ID] });
      setPrices([...idea.prices]);
      if (address) {
        const lvl = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "accessLevel", args: [IDEA_ID, address] });
        setAccess(Number(lvl));
      } else setAccess(null);
    } catch { /* RPC hiccup: panel still renders static evidence */ }
  }, [publicClient, address]);
  useEffect(() => { refresh(); }, [refresh]);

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

  async function decryptMyDocument() {
    if (!address || !publicClient) return;
    setBusy(t("v3.stepKeys")); setError("");
    try {
      const idea = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "getIdea", args: [IDEA_ID] });
      const handles: `0x${string}`[] = [];
      for (let i = 0; i < 4; i++) {
        handles.push(await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "keyChunk", args: [IDEA_ID, 1, i] }));
      }
      const words = await userDecryptHandles(handles, V3_ADDRESS, address);
      const keyBytes = new Uint8Array(32);
      words.forEach((w, i) => {
        const hex = w.toString(16).padStart(16, "0");
        for (let j = 0; j < 8; j++) keyBytes[i * 8 + j] = parseInt(hex.slice(j * 2, j * 2 + 2), 16);
      });
      if (keccak256(keyBytes).toLowerCase() !== idea.keyCommitments[0].toLowerCase())
        throw new Error("key commitment mismatch");
      const keyB64 = btoa(String.fromCharCode(...keyBytes));
      const pkg = await fetchCiphertextPackage(idea.ciphertextURI);
      if (!pkg) throw new Error("ciphertext package not reachable");
      setDoc(await decryptDocument(pkg.pkg.doc.ciphertextB64, pkg.pkg.doc.ivB64, keyB64));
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
      // 2) Short operator grant so the escrow can pull the encrypted amount.
      setBusy(t("v3.stepOperator"));
      const until = Math.floor(Date.now() / 1000) + 3600;
      await waitReceipt(await write({ address: CUSDC_ADDRESS, abi: cusdcAbi, functionName: "setOperator", args: [V3_ADDRESS, until] }, address));
      // 3) Open escrow with the amount encrypted for the v3 contract.
      setBusy(t("v3.stepOpen"));
      const escrowId = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "nextEscrowId", args: [] });
      const enc = await encryptUint64For(prices[level - 1], V3_ADDRESS, address);
      await waitReceipt(await write({ address: V3_ADDRESS, abi: v3Abi, functionName: "openUnlock", args: [IDEA_ID, level, enc.encryptedValue, enc.inputProof] }, address));
      // 4) KMS reveal of the paid-enough boolean + finalize (ACL key grant).
      setBusy(t("v3.stepFinalize"));
      const esc = await publicClient.readContract({ address: V3_ADDRESS, abi: v3Abi, functionName: "getEscrow", args: [escrowId] });
      const proof = await publicDecryptProof(esc[11], address);
      if (!proof.clearValue) throw new Error("paid-enough=false (insufficient cUSDC)");
      await waitReceipt(await write({ address: V3_ADDRESS, abi: v3Abi, functionName: "finalizeUnlock", args: [escrowId, proof.abiEncodedCleartexts, proof.decryptionProof] }, address));
      setDoneLevel(level);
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
              <button type="button" disabled={Boolean(busy) || !prices || (access ?? 0) >= level}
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
      {busy && <p role="status" className="mt-4 text-sm font-semibold text-[#B7A6FF]">{busy}</p>}
      {doneLevel !== null && <p role="status" className="mt-4 text-sm font-semibold text-emerald-300">✓ {t("v3.done", { n: doneLevel })}</p>}
      {error && <p role="alert" className="mt-4 text-sm font-semibold leading-relaxed text-rose-300">{error}</p>}
      {doc && (
        <div className="mt-5 rounded-2xl border border-emerald-400/25 bg-emerald-400/[.06] p-4">
          <p className="font-semibold text-emerald-200">{t("v3.docTitle")}</p>
          <p className="mt-1 break-words text-sm leading-relaxed text-[#A5B1C2]">{doc}</p>
        </div>
      )}
      <p className="mt-5 text-xs leading-relaxed text-[#7E8CA3]">{t("v3.limits")}</p>
    </div>
  );
}
