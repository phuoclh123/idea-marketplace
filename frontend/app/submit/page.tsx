"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useAccount, usePublicClient, useReadContract } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { useWalletSign, useWalletWrite, walletErrorKey } from "@/lib/walletWrite";
import { saveSellerKeys, storeCiphertextPackage, type SealedPackageV3 } from "@/lib/keystore";
import { formatEther, keccak256, parseEther, parseUnits } from "viem";
import { encryptKeyChunks } from "@/lib/fhe";
import { CATEGORIES, categoryName } from "@/lib/categories";
import { AUCTION_V3_ADDRESS, CONTRACTS_DEPLOYED, REGISTRY_ADDRESS, V3_ADDRESS, auctionV3Abi, registryAbi, v3Abi } from "@/lib/contracts";
import { encryptDocument, hookHash } from "@/lib/crypto";
import CategoryArt, { CategoryIcon, categoryArt } from "@/components/CategoryArt";
import { SellerAvatar, shortAddr } from "@/components/ui";
import { useLang } from "@/lib/i18n";
import MediaUploader from "@/components/MediaUploader";
import AuthButton from "@/components/AuthButton";
import { MAX_TOTAL_STORED, formatBytes, splitAttachments, totalStored, type Attachment } from "@/lib/attachments";
import { buildPublicMetadata, storePublicMetadata, withPublicPointer } from "@/lib/publicMetadata";

/**
 * 19 profile fields: category (picker) + 18 profile fields below.
 * Every field is encrypted together into the sealed document; only the
 * hash commitment and the hook hash go on-chain via listIdea.
 */
type FieldKey =
  | "title" | "hook" | "problem" | "targetUsers" | "solution" | "innovation"
  | "technicalReq" | "resources" | "businessModel" | "market" | "monetization"
  | "potentialBuyers" | "competitive" | "devCost" | "mvpTime" | "risks"
  | "commercialRights" | "evidence";

const FIELDS: { key: FieldKey; min: number; rows?: number; short?: boolean }[] = [
  { key: "title", min: 5, rows: 2 },
  { key: "hook", min: 20, rows: 2 },
  { key: "problem", min: 20 },
  { key: "targetUsers", min: 10 },
  { key: "solution", min: 20 },
  { key: "innovation", min: 0 },
  { key: "technicalReq", min: 0 },
  { key: "resources", min: 0 },
  { key: "businessModel", min: 10 },
  { key: "market", min: 0 },
  { key: "monetization", min: 0 },
  { key: "potentialBuyers", min: 0 },
  { key: "competitive", min: 0 },
  { key: "devCost", min: 0, short: true },
  { key: "mvpTime", min: 0, short: true },
  { key: "risks", min: 0 },
  { key: "commercialRights", min: 0, short: true },
  { key: "evidence", min: 0 },
];
const CORE_FIELDS = FIELDS.filter((f) => f.min > 0);
const TOTAL_FIELDS = CORE_FIELDS.length + 1; // category + 6 core fields; rest optional
const RIGHTS = ["exclusive", "license", "auction", "negotiable"] as const;

const STEPS: { nameKey: string; subKey: string; fields: FieldKey[] }[] = [
  { nameKey: "submit.qstep0", subKey: "submit.qstep0Sub", fields: ["title", "hook", "problem", "targetUsers"] },
  { nameKey: "submit.qstep1", subKey: "submit.qstep1Sub", fields: ["solution", "innovation", "technicalReq", "resources"] },
  { nameKey: "submit.qstep2", subKey: "submit.qstep2Sub", fields: ["businessModel", "market", "monetization", "potentialBuyers", "competitive"] },
  { nameKey: "submit.qstep3", subKey: "submit.qstep3Sub", fields: ["devCost", "mvpTime", "risks", "commercialRights", "evidence"] },
  { nameKey: "submit.qstep4", subKey: "submit.qstep4Sub", fields: [] },
];

type Status =
  | { key: string; vars?: Record<string, string | number>; missingLabels?: string[] }
  | { raw: string }
  | null;

export default function Submit() {
  const { lang, t } = useLang();
  const fieldLabel = (k: FieldKey) => t(`qf.${k}`);
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: bscTestnet.id });
  const { write: writeContractAsync, isPending } = useWalletWrite();
  const { sign } = useWalletSign();
  const { data: listingFee } = useReadContract({
    address: REGISTRY_ADDRESS, abi: registryAbi, functionName: "listingFee",
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState<number | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [prices, setPrices] = useState({ l1: "", l2: "", full: "" });
  const [status, setStatus] = useState<Status>(null);
  const [phase, setPhase] = useState<0 | 1 | 2 | 3>(0);
  const [attempted, setAttempted] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [images, setImages] = useState<Attachment[]>([]);
  const [publishPublic, setPublishPublic] = useState(false);
  const [settleV3] = useState(true); // V3 only: paid = open immediately, seller offline
  const [saleMode, setSaleMode] = useState<"layer" | "auction">("layer");
  const [auctionForm, setAuctionForm] = useState({ duration: "86400", reserve: "", collateral: "" });
  const [createdAuctionId, setCreatedAuctionId] = useState<string | null>(null);
  const [listedHash, setListedHash] = useState<string | null>(null);
  const [publicKeywords, setPublicKeywords] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const formRef = useRef<HTMLElement | null>(null);
  // Hard lock against double-click / re-listing the same idea: set before
  // the first await, released only on failure — never after success.
  const submitLock = useRef(false);
  const [pendingDraft, setPendingDraft] = useState<null | { savedAt: string; step: number; category: number | null; values: Record<string, string>; prices: { l1: string; l2: string; full: string }; publishPublic?: boolean; publicKeywords?: string }>(null);
  const draftLoaded = useRef(false);
  const DRAFT_KEY = "idea-submit-draft-v1";
  // Offer resume once on mount; never silently overwrite the form.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d === "object" && d.values && Object.values(d.values).some((v) => typeof v === "string" && v.trim())) setPendingDraft(d);
      }
    } catch {}
    draftLoaded.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const saveDraft = (silent = false) => {
    const savedAt = new Date().toISOString();
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ savedAt, step, category, values, prices, publishPublic, publicKeywords }));
      setDraftSavedAt(savedAt);
      if (!silent) setStatus({ key: "submit.draftSaved", vars: { time: new Date(savedAt).toLocaleTimeString() } });
    } catch {}
  };
  // Auto-save (debounced) once the user has typed something.
  useEffect(() => {
    if (!draftLoaded.current || pendingDraft) return;
    if (!Object.values(values).some((v) => v.trim())) return;
    const id = setTimeout(() => saveDraft(true), 1200);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, prices, category, step, publishPublic, publicKeywords]);

  const isValid = (k: FieldKey) => {
    const f = FIELDS.find((x) => x.key === k)!;
    return (values[k] ?? "").trim().length >= f.min;
  };
  const invalidIn = (s: number) => STEPS[s].fields.filter((k) => !isValid(k));
  const allInvalid = FIELDS.filter((f) => !isValid(f.key)).map((f) => f.key);
  const filled = (category !== null ? 1 : 0) + CORE_FIELDS.filter((f) => isValid(f.key)).length;
  const progress = Math.round((filled / TOTAL_FIELDS) * 100);
  const pricesValid = useMemo(() => {
    try {
      return [prices.l1, prices.l2, prices.full].every((p) => p.trim() !== "" && parseEther(p) > 0n && (!settleV3 || parseUnits(p, 6) > 0n));
    } catch { return false; }
  }, [prices, settleV3]);
  const auctionValid = useMemo(() => {
    try {
      const duration = Number(auctionForm.duration);
      const reserve = parseUnits(auctionForm.reserve, 6);
      const collateral = parseUnits(auctionForm.collateral, 6);
      const MAX_BID = 1_000_000_000_000_000n;
      return Number.isInteger(duration) && duration >= 60 && duration <= 90 * 24 * 3600
        && reserve > 0n && reserve <= MAX_BID && collateral > 0n && collateral <= MAX_BID;
    } catch { return false; }
  }, [auctionForm]);
  const art = categoryArt(category ?? 0);
  const hook = (values.hook ?? "").trim();

  const scrollToForm = () => requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  const focusField = (k: FieldKey) => requestAnimationFrame(() => {
    const el = document.getElementById(`submit-field-${k}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    (el as HTMLElement | null)?.focus({ preventScroll: true });
  });
  function goNext() {
    if (step === 0 && category === null) {
      setAttempted(true);
      setStatus({ key: "submit.categoryMissing" });
      requestAnimationFrame(() => document.getElementById("submit-category")?.scrollIntoView({ behavior: "smooth", block: "center" }));
      return;
    }
    const bad = invalidIn(step);
    if (bad.length) {
      setAttempted(true);
      setStatus({ key: "submit.stepIncomplete", missingLabels: bad.map(fieldLabel) });
      focusField(bad[0]);
      return;
    }
    setAttempted(false);
    setStatus(null);
    setStep(Math.min(STEPS.length - 1, step + 1));
    scrollToForm();
  }

  const publicPreview = category === null ? null : buildPublicMetadata({
    contentHash: "0x" + "0".repeat(64), seller: address ?? "0x" + "0".repeat(40),
    categoryIndex: category, category: CATEGORIES[category],
    title: values.title ?? "", hook: values.hook ?? "", problem: values.problem ?? "",
    targetUsers: values.targetUsers ?? "", businessModel: values.businessModel ?? "",
    keywordsRaw: publicKeywords, mvpTime: values.mvpTime ?? "",
    commercialRights: values.commercialRights ?? "",
  });

  async function submit() {
    try {
      if (!CONTRACTS_DEPLOYED) { setStatus({ key: "submit.statusNotDeployed" }); return; }
      if (!isConnected) { setStatus({ key: "submit.statusConnect" }); return; }
      if (allInvalid.length) {
        setAttempted(true);
        const firstBadStep = STEPS.findIndex((s) => s.fields.some((k) => allInvalid.includes(k)));
        if (firstBadStep >= 0) setStep(firstBadStep);
        setStatus({ key: "submit.statusMissing", missingLabels: allInvalid.map(fieldLabel) });
        return;
      }
      if (category === null) { setStep(0); setStatus({ key: "submit.categoryMissing" }); return; }
      if (saleMode === "layer" && !pricesValid) { setStatus({ key: "submit.statusPrices" }); return; }
      if (saleMode === "auction" && !auctionValid) { setStatus({ key: "submit.auctionInvalid" }); return; }
      if (!settleV3 && listingFee === undefined) { setStatus({ key: "submit.statusFeeLoading" }); return; }
      if (submitLock.current || phase === 3) return;
      submitLock.current = true;
      // Sealed document: all 19 fields, structured + readable.
      const profile: Record<string, string> = { category: CATEGORIES[category] };
      for (const f of FIELDS) profile[f.key] = (values[f.key] ?? "").trim();
      const document = [
        `Category:\n${CATEGORIES[category]}`,
        ...FIELDS.map((f) => `${f.key}:\n${profile[f.key]}`),
        `---\n${JSON.stringify(profile, null, 2)}`,
      ].join("\n\n");
      setPhase(1);
      setStatus({ key: "submit.statusEncrypting" });
      const enc = await encryptDocument(document);
      // Sealed media: image #1 -> Level 2 bundle; images #2-5 + files ->
      // Level 3 bundle. Each bundle has its own AES-256-GCM key.
      const split = splitAttachments(images, files);
      const l2Bundle = split.l2.length ? await encryptDocument(JSON.stringify(split.l2)) : null;
      const l3Bundle = split.l3.length ? await encryptDocument(JSON.stringify(split.l3)) : null;
      // Ciphertext package v3 contains NO keys. Keys go to the seller
      // keystore (separate localStorage namespace, recovery-exportable);
      // the package goes to IPFS via the signed upload API when storage is
      // configured, else the local vault fallback — labelled in status.
      // Opt-in public Level-1 metadata: pinned separately (plaintext the
      // seller previewed), hash bound into the package manifest and the
      // on-chain URI fragment. Off = nothing public beyond category/prices.
      let publicPointer: { uri: string; sha256: string } | null = null;
      if (publishPublic && address) {
        const meta = buildPublicMetadata({
          contentHash: enc.contentHash, seller: address,
          categoryIndex: category, category: CATEGORIES[category],
          title: values.title ?? "", hook: values.hook ?? "", problem: values.problem ?? "",
          targetUsers: values.targetUsers ?? "", businessModel: values.businessModel ?? "",
          keywordsRaw: publicKeywords, mvpTime: values.mvpTime ?? "",
          commercialRights: values.commercialRights ?? "",
        });
        const storedMeta = await storePublicMetadata(meta, sign);
        publicPointer = { uri: storedMeta.uri, sha256: storedMeta.sha256 };
        setStatus({ key: storedMeta.provider === "ipfs" ? "submit.publishStoredIpfs" : "submit.publishStoredLocal", vars: { uri: storedMeta.uri } });
      }
      const pkg: SealedPackageV3 = {
        v: 3,
        contentHash: enc.contentHash,
        manifest: {
          ...split.manifest,
          ...(publicPointer ? { publicMetadataUri: publicPointer.uri, publicMetadataSha256: publicPointer.sha256 } : {}),
        },
        doc: { ciphertextB64: enc.ciphertextB64, ivB64: enc.ivB64, saltB64: enc.saltB64 },
        media: {
          l2: l2Bundle ? { ciphertextB64: l2Bundle.ciphertextB64, ivB64: l2Bundle.ivB64 } : null,
          l3: l3Bundle ? { ciphertextB64: l3Bundle.ciphertextB64, ivB64: l3Bundle.ivB64 } : null,
        },
      };
      let uri: string;
      try {
        saveSellerKeys(enc.contentHash, {
          doc: enc.keyB64, l2: l2Bundle?.keyB64, l3: l3Bundle?.keyB64, saltB64: enc.saltB64,
        });
        const stored = await storeCiphertextPackage(pkg, sign);
        uri = publicPointer ? withPublicPointer(stored.uri, publicPointer.uri, publicPointer.sha256) : stored.uri;
        setStatus({ key: stored.provider === "ipfs" ? "keys.storageIpfs" : "keys.storageLocal", vars: { uri } });
      } catch (e) {
        setPhase(0);
        // Only a storage-quota failure is a size problem; signing/upload
        // errors must say what actually happened, not "attachments too big".
        const msg = e instanceof Error ? e.message : String(e);
        if (/quota|exceeded|too large|413/i.test(msg)) {
          setStatus({ key: "media.errTotal", vars: { max: formatBytes(MAX_TOTAL_STORED) } });
        } else {
          const k = walletErrorKey(e);
          setStatus(k ? { key: k } : { raw: msg.slice(0, 200) });
        }
        submitLock.current = false;
        return;
      }
      setPhase(2);
      let hash: `0x${string}`;
      let newAuctionId: string | null = null;
      if (saleMode === "auction") {
        // Sealed auction (T4): same sealed document/media flow, but the 12
        // key chunks are FHE-escrowed to the auction contract.
        setStatus({ key: "submit.statusEncryptingKeys" });
        const dummy = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
        const levelKeys: [string, string, string] = [enc.keyB64, l2Bundle?.keyB64 ?? dummy(), l3Bundle?.keyB64 ?? dummy()];
        const commitments = levelKeys.map((k) =>
          keccak256(Uint8Array.from(atob(k), (c) => c.charCodeAt(0)))) as [`0x${string}`, `0x${string}`, `0x${string}`];
        const encKeys = await encryptKeyChunks(levelKeys, AUCTION_V3_ADDRESS, address!);
        setStatus({ key: "submit.statusListing" });
        hash = await writeContractAsync({
          address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "createAuction",
          args: [enc.contentHash, hookHash(values.hook ?? ""), uri, category,
            BigInt(auctionForm.duration), parseUnits(auctionForm.reserve, 6),
            parseUnits(auctionForm.collateral, 6), commitments,
            encKeys.encryptedValues as [`0x${string}`, ...`0x${string}`[]] as never, encKeys.inputProof],
        });
        // Read the real auction id from the AuctionCreatedV3 log.
        try {
          const receipt = await publicClient?.waitForTransactionReceipt({ hash });
          const topic = keccak256(new TextEncoder().encode("AuctionCreatedV3(uint256,address,uint64,uint64,uint64)"));
          const log = receipt?.logs.find((l) => l.topics[0] === topic);
          if (log?.topics[1]) { newAuctionId = BigInt(log.topics[1]).toString(); setCreatedAuctionId(newAuctionId); }
        } catch { /* hash link below still proves creation */ }
      } else if (settleV3) {
        // V3: FHE-escrow the 3 level keys at listing (dummy keys for tiers
        // without media, uniform deposit per contract design).
        setStatus({ key: "submit.statusEncryptingKeys" });
        const dummy = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
        const levelKeys: [string, string, string] = [enc.keyB64, l2Bundle?.keyB64 ?? dummy(), l3Bundle?.keyB64 ?? dummy()];
        const commitments = levelKeys.map((k) =>
          keccak256(Uint8Array.from(atob(k), (c) => c.charCodeAt(0)))) as [`0x${string}`, `0x${string}`, `0x${string}`];
        const encKeys = await encryptKeyChunks(levelKeys, V3_ADDRESS, address!);
        setStatus({ key: "submit.statusListing" });
        hash = await writeContractAsync({
          address: V3_ADDRESS, abi: v3Abi, functionName: "listIdea",
          args: [enc.contentHash, hookHash(values.hook ?? ""), uri, category,
            [parseUnits(prices.l1, 6), parseUnits(prices.l2, 6), parseUnits(prices.full, 6)],
            commitments, encKeys.encryptedValues as [`0x${string}`, ...`0x${string}`[]] as never, encKeys.inputProof],
        });
      } else {
        setStatus({ key: "submit.statusListing" });
        hash = await writeContractAsync({
          address: REGISTRY_ADDRESS!, abi: registryAbi, functionName: "listIdea",
          args: [enc.contentHash, hookHash(values.hook ?? ""), uri, category, parseEther(prices.l1), parseEther(prices.l2), parseEther(prices.full)],
          value: listingFee,
        });
      }
      setPhase(3); setListedHash(hash);
      setStatus(saleMode === "auction"
        ? { key: "submit.auctionCreated", vars: { id: newAuctionId ?? createdAuctionId ?? "?", hash } }
        : { key: "submit.statusListed", vars: { hash } });
      try { window.localStorage.removeItem(DRAFT_KEY); } catch {}
    } catch (e) {
      submitLock.current = false;
      setPhase(0);
      const k = walletErrorKey(e); setStatus(k ? { key: k } : e instanceof Error ? { raw: (e as { shortMessage?: string }).shortMessage ?? e.message } : { key: "submit.statusFailed" });
    }
  }

  const field = (k: FieldKey) => {
    const f = FIELDS.find((x) => x.key === k)!;
    const v = values[k] ?? "";
    const ok = isValid(k);
    const showError = attempted && !ok;
    return (
      <label key={k} className="block">
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-sm font-bold text-slate-100">{fieldLabel(k)}</span>
          <span className={`text-[12.5px] font-semibold ${ok ? "text-mint" : showError ? "text-rose2" : "text-slate-500"}`}>
            {f.min === 0 ? t("submit.optional") : ok ? t("submit.done") : `${t("submit.required")} · ${t("submit.fieldTooShort", { min: f.min })}`}
            {k !== "commercialRights" && <> · {t("submit.chars", { count: v.length })}</>}
          </span>
        </span>
        <span className="mt-0.5 block text-[12.5px] text-slate-500">{t(`qf.${k}Hint`)}</span>
        {k === "commercialRights" ? (
          <select
            value={v}
            onChange={(e) => setValues({ ...values, [k]: e.target.value })}
            id={`submit-field-${k}`}
            aria-label={t("submit.selectRightsAria")}
            className="input mt-2"
          >
            <option value="" disabled>{t("submit.rightsPlaceholder")}</option>
              {RIGHTS.map((r) => (
              <option key={r} value={r}>{t(`rights.${r}`)}</option>
            ))}
          </select>
        ) : f.short ? (
          <input
            value={v}
            onChange={(e) => setValues({ ...values, [k]: e.target.value })}
            id={`submit-field-${k}`}
            aria-invalid={showError}
            className={`input mt-2 ${showError ? "!border-rose2/70" : ""}`}
          />
        ) : (
          <textarea
            rows={f.rows ?? 4}
            value={v}
            onChange={(e) => setValues({ ...values, [k]: e.target.value })}
            placeholder={k === "hook" ? t("submit.hookPlaceholder") : ""}
            id={`submit-field-${k}`}
            aria-invalid={showError}
            className={`input mt-2 resize-y leading-relaxed ${showError ? "!border-rose2/70" : ""}`}
          />
        )}
        {showError && f.min > 0 && <span className="mt-1.5 block text-[12.5px] font-semibold text-rose2">{t("submit.fieldTooShort", { min: f.min })}</span>}
      </label>
    );
  };

  const previewValue = (k: FieldKey) => {
    const v = (values[k] ?? "").trim();
    if (!v) return null;
    return k === "commercialRights" ? t(`rights.${v}`) : v;
  };

  return (
    <div>
      <section className="relative overflow-hidden rounded-2xl border border-[#273247] bg-[#111827] px-5 py-5 shadow-card sm:px-8 sm:py-9">
        <div className="grid-pattern absolute inset-0" />
        <div className="absolute -right-20 -top-28 h-72 w-72 rounded-full bg-mint/20 blur-3xl" />
        <div className="relative">
          <span className="chip chip-on font-bold uppercase tracking-widest">{t("submit.kicker")}</span>
          <h1 className="mt-3 text-2xl font-extrabold text-white sm:mt-4 sm:text-5xl">{t("submit.title")}</h1>
          <p className="mt-2 line-clamp-2 max-w-2xl text-sm leading-relaxed text-slate-300 sm:mt-3 sm:line-clamp-none sm:text-base">{t("submit.subtitle")}</p>
          <p className="mt-2 hidden max-w-2xl text-[13px] leading-relaxed text-slate-400 sm:block">{t("submit.docNote")}</p>
          <div className="mt-4 max-w-2xl sm:mt-6">
            <div className="flex justify-between text-xs font-bold uppercase tracking-wider">
              <span className="text-slate-400">{t("submit.completeness")}</span>
              <span className="text-white">{t("submit.fieldsProgress", { filled, total: TOTAL_FIELDS, progress })}</span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/[.08]">
              <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
      </section>

      {!isConnected && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-300/30 bg-amber-400/[.07] px-4 py-3" role="alert">
          <p className="min-w-0 flex-1 text-sm font-semibold text-amber-200">{t("submit.walletWarn")}</p>
          <AuthButton />
        </div>
      )}

      {pendingDraft && (
        <div className="glass mt-6 flex flex-wrap items-center gap-3 rounded-2xl px-5 py-4" role="status">
          <p className="min-w-0 flex-1 text-sm text-slate-200">{t("submit.draftFound", { time: new Date(pendingDraft.savedAt).toLocaleString() })}</p>
          <button className="btn-primary px-4 py-2 text-sm" onClick={() => {
            setValues(pendingDraft.values); setPrices(pendingDraft.prices);
            setCategory(pendingDraft.category); setStep(Math.min(4, Math.max(0, pendingDraft.step))); setPublishPublic(Boolean(pendingDraft.publishPublic)); setPublicKeywords(pendingDraft.publicKeywords ?? "");
            setPendingDraft(null);
          }}>{t("submit.resumeDraft")}</button>
          <button className="btn-ghost px-4 py-2 text-sm" onClick={() => { try { window.localStorage.removeItem(DRAFT_KEY); } catch {} setPendingDraft(null); }}>{t("submit.discardDraft")}</button>
        </div>
      )}

      {/* stepper */}
      <ol className="mt-4 flex snap-x gap-2 overflow-x-auto pb-1 sm:mt-6 lg:grid lg:grid-cols-5 lg:overflow-visible" aria-label={t("submit.stepsAria")}>
        {STEPS.map((s, i) => {
          const done = i === 0 ? category !== null && invalidIn(0).length === 0 : i < 4 ? invalidIn(i).length === 0 : pricesValid && allInvalid.length === 0 && category !== null;
          const on = step === i;
          return (
            <li key={s.nameKey} className="w-[168px] shrink-0 snap-start lg:w-auto">
              <button onClick={() => { setStep(i); setAttempted(false); scrollToForm(); }} aria-current={on ? "step" : undefined}
                className={`flex w-full items-center gap-2.5 rounded-2xl border px-3 py-3 text-left sm:gap-3 sm:px-4 transition duration-300 hover:-translate-y-0.5 ${on ? "border-accent/80 bg-accent/[.14]" : "glass hover:border-accent/40"}`}>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold sm:h-9 sm:w-9 ${done ? "bg-mint/20 text-mint" : on ? "bg-accent text-white" : "bg-white/[.06] text-slate-400"}`}>
                  {done ? "✓" : i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-white sm:text-sm">{t(s.nameKey)}</span>
                  <span className="block text-[12.5px] text-slate-500">
                    {i < 4
                      ? t("submit.stepFields", { done: s.fields.length - invalidIn(i).length + (i === 0 && category !== null ? 1 : 0), total: s.fields.length + (i === 0 ? 1 : 0) })
                      : t("submit.stepReview")}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 grid items-start gap-6 [&>*]:min-w-0 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* ------- form column ------- */}
        <section ref={formRef} className="glass scroll-mt-24 rounded-2xl p-5 pb-24 shadow-card sm:p-7 lg:pb-7">
          {step < 4 && (
            <div className="anim-rise" key={step}>
              <h2 className="text-lg font-extrabold text-white">{t(STEPS[step].nameKey)}</h2>
              <p className="mt-1 text-sm text-slate-400">{t(STEPS[step].subKey)}</p>
              {step === 0 && (
                <>
                  <h3 id="submit-category" className="mt-5 scroll-mt-32 text-sm font-bold text-slate-100">{t("submit.categoryLabel")}</h3>
                  <div className="mt-2.5 flex snap-x gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible" role="radiogroup" aria-label={t("submit.categoryAria")}>
                    {CATEGORIES.map((c, i) => {
                      const a = categoryArt(i);
                      const on = category === i;
                      return (
                        <button key={c} role="radio" aria-checked={on} onClick={() => setCategory(i)}
                          className={`relative w-[132px] shrink-0 snap-start overflow-hidden rounded-2xl border p-3 text-left sm:w-auto transition duration-200 hover:-translate-y-0.5 ${on ? "border-accent/80 bg-accent/[.14]" : "border-white/[.08] bg-white/[.03] hover:border-accent/40"}`}>
                          <span style={{ color: a.to }}><CategoryIcon index={i} className="h-6 w-6" /></span>
                          <span className="mt-2 block text-[13px] font-bold leading-snug text-slate-100">{categoryName(i, lang)}</span>
                          {on && <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[12.5px] font-extrabold text-white">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
              <div className="mt-6 space-y-5">{STEPS[step].fields.map(field)}</div>
              {step === 3 && <MediaUploader images={images} files={files} setImages={setImages} setFiles={setFiles} />}
            </div>
          )}

          {step === 4 && (
            <div className="anim-rise">
              <h2 className="text-lg font-extrabold text-white">{t("submit.step4Title")}</h2>
              <p className="mt-1 text-sm text-slate-400">{t(settleV3 ? "submit.step4SubV3" : "submit.step4Sub")}</p>
              <h3 className="mt-6 text-sm font-extrabold text-white">{t("submit.modeTitle")}</h3>
              <div className="mt-2 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={t("submit.modeTitle")}>
                {([["layer", "submit.modeLayer"], ["auction", "submit.modeAuction"]] as const).map(([v, lk]) => (
                  <button key={v} type="button" role="radio" aria-checked={saleMode === v}
                    onClick={() => { if (phase === 0) setSaleMode(v); }} disabled={phase !== 0}
                    className={`rounded-2xl border p-4 text-left transition disabled:opacity-50 ${saleMode === v ? "border-accent/80 bg-accent/[.14]" : "border-white/[.09] bg-ink/50 hover:border-accent/40"}`}>
                    <span className="block text-sm font-extrabold text-white">{t(lk)}</span>
                  </button>
                ))}
              </div>
              {saleMode === "auction" && (
                <div className="mt-4 rounded-2xl border border-white/[.09] bg-ink/50 p-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    {([["duration", "submit.auctionDuration"], ["reserve", "submit.auctionReserve"], ["collateral", "submit.auctionCollateral"]] as const).map(([k, lk]) => (
                      <label key={k} className="block">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{t(lk)}</span>
                        <input value={auctionForm[k]} inputMode="decimal" aria-label={t(lk)}
                          onChange={(e) => setAuctionForm({ ...auctionForm, [k]: e.target.value })}
                          className="input mt-2" placeholder={k === "duration" ? "86400" : k === "reserve" ? "10" : "2"} />
                      </label>
                    ))}
                  </div>
                  <p className="mt-3 text-[13px] leading-relaxed text-slate-400">{t("submit.auctionNote")}</p>
                  {!auctionValid && <p className="mt-2 text-sm text-amber-300">{t("submit.auctionInvalid")}</p>}
                </div>
              )}
              <h3 className="mt-6 text-sm font-extrabold text-white">{t("submit.settleTitle")}</h3>
              <div className="mt-2 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={t("submit.settleTitle")}>
                {([[true, "submit.settleV3", "submit.settleV3Sub"]] as const).map(([v, lk, sk]) => (
                  <button key={lk} type="button" role="radio" aria-checked={settleV3 === v} onClick={() => {}}
                    className={`rounded-2xl border p-4 text-left transition ${settleV3 === v ? "border-accent/80 bg-accent/[.14]" : "border-white/[.09] bg-ink/50 hover:border-accent/40"}`}>
                    <span className="block text-sm font-extrabold text-white">{t(lk)}</span>
                    <span className="mt-1 block text-[12.5px] leading-relaxed text-slate-400">{t(sk)}</span>
                  </button>
                ))}
              </div>
              {saleMode === "layer" && (<>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {([
                  ["l1", t("submit.priceL1Label"), t("submit.priceL1Sub")],
                  ["l2", t("submit.priceL2Label"), t("submit.priceL2Sub")],
                  ["full", t("submit.priceFullLabel"), t("submit.priceFullSub")],
                ] as const).map(([k, label, sub]) => (
                  <label key={k} className="block rounded-2xl border border-white/[.09] bg-ink/50 p-4 transition focus-within:border-accent/60">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</span>
                    <span className="mt-2 flex items-baseline gap-1.5">
                      <input value={prices[k]} placeholder={settleV3 ? (k === "l1" ? "1" : k === "l2" ? "5" : "25") : (k === "l1" ? "0.001" : k === "l2" ? "0.01" : "0.5")} onChange={(e) => setPrices({ ...prices, [k]: e.target.value })} inputMode="decimal"
                        className="w-full min-w-0 bg-transparent text-xl font-extrabold text-white outline-none" aria-label={t("submit.priceAria", { label })} />
                      <span className="shrink-0 text-xs font-bold text-slate-500">{settleV3 ? "cUSDC" : "tBNB"}</span>
                    </span>
                    <span className="mt-1 block text-[12.5px] text-slate-500">{sub}</span>
                  </label>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] font-bold text-slate-400">{t("submit.pricePresets")}:</span>
                {(settleV3 ? ([
                  ["submit.priceStarter", { l1: "1", l2: "5", full: "25" }],
                  ["submit.priceStandard", { l1: "5", l2: "25", full: "100" }],
                  ["submit.pricePremium", { l1: "25", l2: "100", full: "500" }],
                ] as const) : ([
                  ["submit.priceStarter", { l1: "0.001", l2: "0.01", full: "0.1" }],
                  ["submit.priceStandard", { l1: "0.01", l2: "0.05", full: "0.5" }],
                  ["submit.pricePremium", { l1: "0.05", l2: "0.25", full: "2" }],
                ] as const)).map(([labelKey, preset]) => (
                  <button key={labelKey} type="button" onClick={() => setPrices({ ...preset })} className="rounded-full border border-white/12 bg-white/[.04] px-3 py-1.5 text-[12.5px] font-bold text-slate-200 transition hover:border-accent/60 hover:text-white">{t(labelKey)}</button>
                ))}
                <span className="text-[12.5px] text-slate-500">{t(settleV3 ? "submit.priceNoteV3" : "submit.priceUsdNote")}</span>
              </div>
              {!pricesValid && <p className="mt-3 text-sm text-amber-300">{t(settleV3 ? "submit.pricesInvalidV3" : "submit.pricesInvalid")}</p>}
              </>)}

              {/* full 19-field preview */}
              <h3 className="mt-6 text-sm font-extrabold text-white">{t("submit.previewFieldsTitle")}</h3>
              <dl className="mt-3 divide-y divide-white/[.06] rounded-2xl border border-white/[.08] bg-ink/50 px-4">
                <div className="grid gap-1 py-3 sm:grid-cols-[190px_minmax(0,1fr)] sm:gap-4">
                  <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">{t("submit.categoryLabel")}</dt>
                  <dd className={`min-w-0 text-sm font-semibold ${category === null ? "italic text-rose2" : "text-slate-100"}`}>{category === null ? t("submit.previewNotChosen") : categoryName(category, lang)}</dd>
                </div>
                {FIELDS.map((f) => {
                  const v = previewValue(f.key);
                  return (
                    <div key={f.key} className="grid gap-1 py-3 sm:grid-cols-[190px_minmax(0,1fr)] sm:gap-4">
                      <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">{fieldLabel(f.key)}</dt>
                      <dd className={`min-w-0 whitespace-pre-wrap break-words text-sm leading-relaxed ${v ? "text-slate-200" : "italic text-slate-500"}`}>
                        {v ?? t("submit.previewEmpty")}
                      </dd>
                    </div>
                  );
                })}
              </dl>

              {/* opt-in public Level-1 metadata for scoring */}
              <div className="mt-5 rounded-2xl border border-accent/30 bg-accent/[.05] px-4 py-4">
                <h3 className="text-sm font-extrabold text-white">{t("submit.publishTitle")}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-300">{t("submit.publishSub")}</p>
                <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-2xl border border-white/[.09] bg-ink/50 px-3.5 py-3">
                  <input type="checkbox" checked={publishPublic} onChange={(e) => setPublishPublic(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-400" aria-label={t("submit.publishToggle")} />
                  <span className="min-w-0 text-sm font-bold text-slate-100">{t("submit.publishToggle")}</span>
                </label>
                {publishPublic && publicPreview ? (
                  <div className="mt-3">
                    <label className="block">
                      <span className="text-sm font-bold text-slate-100">{t("submit.publishKeywords")}</span>
                      <span className="mt-0.5 block text-[12.5px] text-slate-500">{t("submit.publishKeywordsHint")}</span>
                      <input value={publicKeywords} onChange={(e) => setPublicKeywords(e.target.value)}
                        placeholder="sealed bid, FHE, IP licensing" className="input mt-2" />
                    </label>
                    <h4 className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-400">{t("submit.publishPreviewTitle")}</h4>
                    <dl className="mt-2 divide-y divide-white/[.06] rounded-2xl border border-white/[.08] bg-ink/60 px-4">
                      {([
                        [t("submit.categoryLabel"), categoryName(publicPreview.categoryIndex, lang)],
                        [fieldLabel("title"), publicPreview.title],
                        [fieldLabel("hook"), publicPreview.hook],
                        [fieldLabel("problem"), publicPreview.problem],
                        [fieldLabel("targetUsers"), publicPreview.targetUsers],
                        [fieldLabel("businessModel"), publicPreview.businessModel],
                        [t("submit.publishKeywords"), publicPreview.keywords.join(", ")],
                        [fieldLabel("mvpTime"), publicPreview.mvpTime],
                        [fieldLabel("commercialRights"), publicPreview.commercialRights ? t(`rights.${publicPreview.commercialRights}`) : ""],
                      ] as const).map(([k, v]) => (
                        <div key={k} className="grid gap-1 py-2.5 sm:grid-cols-[190px_minmax(0,1fr)] sm:gap-4">
                          <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">{k}</dt>
                          <dd className="min-w-0 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-200">{v || "—"}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className="mt-2 text-[12.5px] leading-relaxed text-slate-500">{t("submit.publishTruncated")}</p>
                    <p className="mt-2 rounded-2xl border border-amber-300/30 bg-amber-400/[.07] px-3.5 py-2.5 text-[13px] text-amber-200">{t("submit.publishWarn")}</p>
                  </div>
                ) : (
                  <p className="mt-3 text-[13px] text-slate-400">{t("submit.publishOff")}</p>
                )}
              </div>

              <div className="mt-5 rounded-2xl border border-white/[.08] bg-ink/50 px-4 py-3.5 text-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{t("media.reviewTitle")}</p>
                <p className="mt-1 font-semibold text-slate-100">
                  {images.length + files.length === 0
                    ? t("media.reviewNone")
                    : t("media.reviewLine", { images: images.length, files: files.length, size: formatBytes(totalStored([...images, ...files])) })}
                </p>
                {(images.length > 0 || files.length > 0) && (
                  <button type="button" onClick={() => setStep(3)} className="mt-2 text-[12.5px] font-bold text-accent transition hover:text-white hover:underline">
                    {t("media.title")} →
                  </button>
                )}
              </div>

              <dl className="mt-5 space-y-2 rounded-2xl border border-white/[.08] bg-ink/50 px-4 py-3.5 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("submit.feeLabel")}</dt>
                  <dd className="font-mono font-bold text-white">{settleV3 ? t("submit.feeNoneV3") : listingFee !== undefined ? `${formatEther(listingFee)} tBNB` : t("submit.feeLoading")}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("submit.encryptionLabel")}</dt><dd className="font-semibold text-white">{t("submit.encryptionValue")}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("submit.onchainLabel")}</dt><dd className="font-semibold text-white">{t("submit.onchainValue")}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("submit.sealedLabel")}</dt><dd className="font-semibold text-mint">{t("submit.sealedValue")}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("submit.sellerLabel")}</dt>
                  <dd className="font-mono font-bold text-white">{isConnected ? shortAddr(address) : t("submit.walletNotConnected")}</dd></div>
              </dl>

              {allInvalid.length > 0 && (
                <p className="mt-4 rounded-2xl border border-amber-300/30 bg-amber-400/[.07] px-3.5 py-2.5 text-[13px] text-amber-200">
                  {t("submit.stillMissing", { fields: allInvalid.map(fieldLabel).join(", ") })}
                </p>
              )}

              <ol className="mt-5 flex items-center gap-1.5 text-[12.5px] font-bold uppercase tracking-wider" aria-label={t("submit.sealingAria")}>
                {[t("submit.phaseEncrypt"), t("submit.phaseConfirm"), t("submit.phaseListed")].map((label, i) => (
                  <li key={label} className="flex-1">
                    <span className={`block rounded-full px-2 py-1.5 text-center transition duration-300 ${phase > i ? "bg-accent text-white" : "bg-white/[.05] text-slate-500"}`}>{label}</span>
                  </li>
                ))}
              </ol>
              <button onClick={submit} disabled={isPending || phase !== 0} aria-disabled={isPending || phase !== 0}
                className={`btn-primary mt-4 w-full px-6 py-3.5 ${phase === 3 ? "!opacity-40 saturate-50 shadow-none" : ""}`}>
                {phase === 3 ? t(saleMode === "auction" ? "submit.btnAuctionCreated" : "submit.btnListed") : phase === 1 ? t("submit.btnEncrypting") : isPending || phase === 2 ? t("submit.btnListing") : t(saleMode === "auction" ? "submit.btnCreateAuction" : "submit.btnSubmit")}
              </button>
              {phase === 3 && listedHash && (
                <a href={`https://testnet.bscscan.com/tx/${listedHash}`} target="_blank" rel="noreferrer" className="mt-3 block break-all text-center text-[13px] font-semibold text-accent hover:underline">BscScan: {listedHash}</a>
              )}
              {phase === 3 && (
                <Link href={saleMode === "auction" ? "/auctions" : "/explore"} className="btn-ghost mt-3 w-full px-6 py-3 text-sm">{t(saleMode === "auction" ? "submit.viewAuction" : "submit.seeExplore")}</Link>
              )}
            </div>
          )}

          {status && <p className="mt-5 break-all rounded-2xl border border-white/10 bg-ink/60 px-3.5 py-2.5 text-[13px] text-slate-200" role="status">{"raw" in status ? status.raw : t(status.key, { ...status.vars, ...(status.missingLabels ? { fields: status.missingLabels.join(", ") } : {}) })}</p>}

          <div className="mt-7 flex items-center justify-between gap-3 border-t border-white/[.07] pt-5">
            <button onClick={() => { setStep(Math.max(0, step - 1)); scrollToForm(); }} disabled={step === 0} className="btn-ghost px-5 py-2.5 text-sm">{t("submit.back")}</button>
            <span className="flex flex-wrap items-center justify-center gap-2">
              <button onClick={() => saveDraft(false)} className="btn-ghost px-4 py-2 text-[13px]">{t("submit.saveDraft")}</button>
              {draftSavedAt && <span className="text-[12.5px] text-slate-500">{t("submit.draftAuto", { time: new Date(draftSavedAt).toLocaleTimeString() })}</span>}
              <span className="text-xs font-semibold text-slate-500">{t("submit.stepOf", { step: step + 1 })}</span>
            </span>
            {step < 4
              ? <button onClick={goNext} className="btn-primary px-5 py-2.5 text-sm">{t("submit.continue")}</button>
              : <span className="text-xs font-semibold text-slate-500">{t("submit.finalStep")}</span>}
          </div>
          <div className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-2 rounded-2xl border border-white/12 bg-[#111827]/95 p-2 shadow-card backdrop-blur lg:hidden">
            <button onClick={() => { setStep(Math.max(0, step - 1)); scrollToForm(); }} disabled={step === 0} className="btn-ghost px-4 py-2.5 text-sm disabled:opacity-40">{t("submit.back")}</button>
            <button onClick={() => saveDraft(false)} className="btn-ghost flex-1 px-3 py-2.5 text-[13px]">{t("submit.saveDraft")}</button>
            {step < 4
              ? <button onClick={goNext} className="btn-primary flex-1 px-4 py-2.5 text-sm">{t("submit.continue")}</button>
              : <span className="flex-1 text-center text-xs font-semibold text-slate-400">{t("submit.finalStep")}</span>}
          </div>
        </section>

        {/* ------- live preview ------- */}
        <aside className="order-first lg:order-none lg:sticky lg:top-32" aria-label={t("submit.previewAria")}>
          <button type="button" onClick={() => setPreviewOpen(!previewOpen)} aria-expanded={previewOpen} className="mb-3 flex w-full items-center gap-2 text-left text-xs font-bold uppercase tracking-[.2em] text-slate-400 lg:pointer-events-none">
            <span className="anim-pulse-ring h-2 w-2 rounded-full bg-mint" /> {t("submit.previewTitle")}
            <span className="ml-auto lg:hidden">{previewOpen ? "▴" : "▾"}</span>
          </button>
          <div className={previewOpen ? "block" : "hidden lg:block"}>
          <article className="group glass overflow-hidden rounded-2xl shadow-card">
            <div className="relative">
              <CategoryArt index={category ?? 0} seed={7} showCategory={false} className="h-40 w-full" />
              <span className="absolute left-3 top-3 max-w-[70%] truncate rounded-full border border-white/20 bg-ink/70 px-2.5 py-1 text-[12.5px] font-bold uppercase tracking-widest backdrop-blur" style={{ color: art.to }}>
                {category === null ? t("submit.previewNotChosen") : categoryName(category, lang)}
              </span>
              <span className="absolute right-3 top-3 rounded-full border border-mint/40 bg-mint/10 px-2 py-0.5 text-[12.5px] font-bold uppercase tracking-widest text-mint">{t("submit.active")}</span>
              <span className="absolute bottom-3 left-3 rounded-full bg-ink/70 px-2.5 py-1 font-mono text-[12.5px] font-semibold text-slate-200 backdrop-blur">{t("submit.ideaNew")}</span>
            </div>
            <div className="p-5">
              <p className={`line-clamp-3 min-h-[4.5rem] font-medium leading-relaxed ${hook ? "text-slate-100" : "italic text-slate-500"}`}>
                {hook || t("submit.hookFallback")}
              </p>
              {(values.problem ?? "").trim() && (
                <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-slate-400">
                  <span className="font-bold text-slate-300">{t("card.problem")}: </span>{values.problem.trim()}
                </p>
              )}
              {((values.targetUsers ?? "").trim() || (values.businessModel ?? "").trim()) && (
                <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-slate-400">
                  {(values.targetUsers ?? "").trim() && (
                    <><span className="font-bold text-slate-300">{t("card.target")}: </span>{values.targetUsers.trim()}</>
                  )}
                  {(values.targetUsers ?? "").trim() && (values.businessModel ?? "").trim() && <span className="text-slate-600"> · </span>}
                  {(values.businessModel ?? "").trim() && (
                    <><span className="font-bold text-slate-300">{t("card.businessModel")}: </span>{values.businessModel.trim()}</>
                  )}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-full border border-violet2/40 bg-violet2/10 px-2 py-0.5 text-[12.5px] font-bold uppercase tracking-wider text-violet-300">
                  {values.commercialRights ? t(`rights.${values.commercialRights}`) : t("submit.previewNotChosen")}
                </span>
                {(values.mvpTime ?? "").trim() && (
                  <span className="rounded-full border border-white/12 bg-white/[.04] px-2 py-0.5 text-[12.5px] font-bold uppercase tracking-wider text-slate-300">
                    {t("card.mvp")}: {values.mvpTime.trim()}
                  </span>
                )}
              </div>
              <div className="mt-4 flex min-w-0 items-center gap-2.5">
                <SellerAvatar label={address ?? "you"} size={32} />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-sm font-semibold text-slate-100">{t("submit.youPseudo")}</p>
                  <p className="truncate font-mono text-[12.5px] text-slate-500">{isConnected ? shortAddr(address) : t("submit.connectToList")}</p>
                </div>
                <span className="ml-auto shrink-0 rounded-full border border-mint/30 bg-mint/10 px-2 py-0.5 text-[12.5px] font-bold uppercase tracking-wider text-mint">{t("submit.sealedBadge")}</span>
              </div>
              <div className="mt-4 grid grid-cols-3 divide-x divide-white/[.07] rounded-2xl border border-white/[.08] bg-ink/50 py-2.5 text-center">
                {([[t("submit.previewL1"), prices.l1], [t("submit.previewL2"), prices.l2], [t("submit.previewReserve"), prices.full]] as const).map(([k, v]) => (
                  <div key={k} className="min-w-0 px-1">
                    <p className="truncate text-[12.5px] font-semibold uppercase tracking-wider text-slate-500">{k}</p>
                    <p className="truncate text-sm font-extrabold text-white">{v || "—"} tBNB</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[12.5px] leading-relaxed text-slate-500">{t("submit.previewNote")}</p>
            </div>
          </article>

          <div className="glass mt-4 rounded-2xl p-5 text-[13px] leading-relaxed text-slate-400">
            <h3 className="text-sm font-extrabold text-white">{t("submit.visibilityTitle")}</h3>
            <ul className="mt-2.5 space-y-1.5">
              <li><span className="font-bold text-mint">{t("submit.publicLabel")}</span> {t("submit.publicText")}</li>
              <li><span className="font-bold text-gold">{t("submit.level12Label")}</span> {t("submit.level12Text")}</li>
              <li><span className="font-bold text-rose2">{t("submit.level3Label")}</span> {t("submit.level3Text")}</li>
            </ul>
            <h3 className="mt-5 text-sm font-extrabold text-white">{t("submit.rightsExplainTitle")}</h3>
            <ul className="mt-2.5 space-y-1.5">
              <li>{t("submit.rightsPublic")}</li>
              <li>{t("submit.rightsPaid")}</li>
              <li>{t("submit.rightsSealed")}</li>
            </ul>
            <h3 className="mt-5 text-sm font-extrabold text-white">{t("submit.licensingTitle")}</h3>
            <p className="mt-2">{t("submit.licensingBody")}</p>
          </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
