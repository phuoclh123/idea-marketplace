"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useAccount, usePublicClient, useReadContract } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { useWalletWrite, walletErrorKey } from "@/lib/walletWrite";
import { formatEther } from "viem";
import { categoryName } from "@/lib/categories";
import { DEMO_IDEAS, demoById } from "@/lib/demoIdeas";
import { applyPublicMetadata, demoToListing, type Listing } from "@/lib/listing";
import { fetchPublicMetadata, parsePublicPointer, type PublicMetadata } from "@/lib/publicMetadata";
import ScorePanel from "@/components/ScorePanel";
import AttachmentGallery from "@/components/AttachmentGallery";
import KeyDeliveryPanel from "@/components/KeyDeliveryPanel";
import V3Panel from "@/components/V3Panel";
import CategoryArt, { categoryArt } from "@/components/CategoryArt";
import IdeaCard from "@/components/IdeaCard";
import { DemoBadge, EmptyState, ErrorState, PublicScoreBar, SellerAvatar, SkeletonCard, StatusBadge, shortAddr } from "@/components/ui";
import { CONTRACTS_DEPLOYED, ESCROW_ADDRESS, REGISTRY_ADDRESS, V3_ADDRESS, escrowAbi, registryAbi, v3Abi } from "@/lib/contracts";
import { useLang } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import { isSeedListing } from "@/lib/seedListing";

const ZERO = "0x0000000000000000000000000000000000000000";
const trimNum = (v: string) => (v.includes(".") ? v.replace(/0+$/, "").replace(/\.$/, "") : v);

export default function IdeaDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  const { lang, t } = useLang();
  const { fmt, currency } = useCurrency();
  const locale = lang === "zh" ? "zh-CN" : lang === "fr" ? "fr-FR" : lang === "vi" ? "vi-VN" : "en-US";
  const { id } = use(params);
  const { v } = use(searchParams);
  const isV3 = v === "3";
  const idValid = /^\d+$/.test(id) && BigInt(id) > 0n;
  const ideaId = idValid ? BigInt(id) : 0n;
  const { address, isConnected } = useAccount();
  const { write: writeContractAsync, isPending } = useWalletWrite();
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<1 | 2 | 3>(2);
  const [gallery, setGallery] = useState(0);
  const { data: idea, isLoading, isError, refetch } = useReadContract({
    address: REGISTRY_ADDRESS, abi: registryAbi, functionName: "getIdea", args: [ideaId],
    query: { enabled: CONTRACTS_DEPLOYED && idValid },
  });
  const publicClient = usePublicClient({ chainId: bscTestnet.id });
  const { data: level, refetch: refetchLevel } = useReadContract({
    address: REGISTRY_ADDRESS, abi: registryAbi, functionName: "accessLevel",
    args: [ideaId, address ?? ZERO],
    query: { enabled: CONTRACTS_DEPLOYED && idValid && isConnected },
  });
  const { data: v3Idea, isLoading: v3Loading } = useReadContract({
    address: V3_ADDRESS, abi: v3Abi, functionName: "getIdea", args: [ideaId],
    query: { enabled: CONTRACTS_DEPLOYED && idValid && isV3 },
  });
  const { data: v3Level } = useReadContract({
    address: V3_ADDRESS, abi: v3Abi, functionName: "accessLevel",
    args: [ideaId, address ?? ZERO],
    query: { enabled: CONTRACTS_DEPLOYED && idValid && isV3 && isConnected },
  });
  const [v3LevelOverride, setV3LevelOverride] = useState<number | null>(null);
  const demo = !isV3 && idValid ? demoById(Number(id)) : undefined;
  const [publicMeta, setPublicMeta] = useState<PublicMetadata | null>(null);
  useEffect(() => {
    if (isV3) {
      if (!v3Idea) return;
      const pointer = parsePublicPointer(v3Idea.ciphertextURI);
      if (!pointer) return;
      let cancelled = false;
      fetchPublicMetadata(pointer, v3Idea.contentHash).then((meta) => { if (!cancelled && meta) setPublicMeta(meta); });
      return () => { cancelled = true; };
    }
    if (!idea || demo) return;
    const pointer = parsePublicPointer(idea.ciphertextURI);
    if (!pointer) return;
    let cancelled = false;
    fetchPublicMetadata(pointer, idea.contentHash).then((meta) => {
      if (!cancelled && meta) setPublicMeta(meta);
    });
    return () => { cancelled = true; };
  }, [idea, demo, isV3, v3Idea]);
  const myLevel = level ?? 0;
  const seedListing = Boolean(idea && isSeedListing(idea.ciphertextURI));
  // Demo listings (ids 1-6) carry readable demo content in the bundle, so
  // payment can open it instantly: escrow records accessLevel on-chain and
  // this page reveals by that level — F5 re-reads the chain, no seller
  // online, no key-delivery wait. Pure seed/scale listings have no content
  // to reveal and legacy real V2 listings need seller key delivery, so
  // those stay disabled; new real listings are V3 (FHE-escrowed keys).
  const purchasable = Boolean(demo || seedListing);

  async function waitReceipt(hash: `0x${string}`) {
    const deadline = Date.now() + 180_000;
    for (;;) {
      try {
        const r = await publicClient?.getTransactionReceipt({ hash });
        if (r) { if (r.status !== "success") throw new Error("reverted"); return; }
      } catch (e) { if (e instanceof Error && e.message === "reverted") throw e; }
      if (Date.now() > deadline) throw new Error("receipt timeout");
      await new Promise((r) => setTimeout(r, 2500));
    }
  }

  async function pay(levelWanted: 1 | 2 | 3) {
    if (!purchasable || !idea) { setStatus(t(seedListing ? "keys.seedNotice" : "keys.legacyNotice")); return; }
    if (!isConnected || !address) { setStatus(t("detail.connectToUnlock")); return; }
    setStatus("");
    try {
      const hash = levelWanted === 3
        ? await writeContractAsync({ address: ESCROW_ADDRESS!, abi: escrowAbi, functionName: "buyFull", args: [ideaId], value: idea.fullPrice }, address)
        : await writeContractAsync({ address: ESCROW_ADDRESS!, abi: escrowAbi, functionName: "unlockLevel", args: [ideaId, levelWanted], value: levelWanted === 1 ? idea.level1Price : idea.level2Price }, address);
      await waitReceipt(hash);
      await refetchLevel();
      setStatus(t("keys.unlockSuccess", { level: levelWanted, hash }));
    } catch (e) {
      const key = walletErrorKey(e);
      setStatus(key ? t(key) : (e instanceof Error ? e.message.slice(0, 200) : String(e)));
    }
  }
  const buyFull = () => pay(3);
  const unlock = (lvl: 1 | 2) => pay(lvl);

  if (!idValid) return (
    <EmptyState title={t("detail.invalidIdTitle")} body={t("detail.invalidIdBody")}
      action={<Link href="/explore" className="btn-primary px-5 py-2.5 text-sm">{t("detail.backToExplore")}</Link>} />
  );
  if (isV3) {
    if (v3Loading) return <div className="grid gap-6 lg:grid-cols-2" aria-label={t("detail.loadingIdeaAria")}><SkeletonCard /><div className="space-y-4"><div className="skeleton h-10 w-2/3 rounded-2xl" /><div className="skeleton h-24 rounded-2xl" /></div></div>;
    if (!v3Idea || v3Idea.creator === ZERO) return (
      <EmptyState title={t("detail.notExistTitle", { id: `V3-${id}` })} body={t("detail.notExistBody")}
        action={<Link href="/explore" className="btn-primary px-5 py-2.5 text-sm">{t("detail.browseSealed")}</Link>} />
    );
    const prices = v3Idea.prices.map((x) => trimNum(String(Number(x) / 1e6)));
    return (
      <div className="mx-auto w-full max-w-[900px] min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">V3 · Confidential cUSDC · BSC testnet</span>
          <StatusBadge status={v3Idea.soldExclusive ? "sold" : v3Idea.active ? "active" : "inactive"} />
          <span className="text-sm text-[#7E8CA3]">{categoryName(v3Idea.category, lang)} · #V3-{id}</span>
        </div>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white">{publicMeta?.title ?? t("explore.sealedHook", { id: `V3-${id}` })}</h1>
        {publicMeta?.hook ? <p className="mt-3 text-base leading-relaxed text-[#A5B1C2]">{publicMeta.hook}</p> : null}
        {publicMeta?.problem ? <p className="mt-3 text-sm leading-relaxed text-[#A5B1C2]">{publicMeta.problem}</p> : null}
        <dl className="mt-6 grid gap-3 sm:grid-cols-3">
          {[["Level 1", prices[0]], ["Level 2", prices[1]], ["Full / reserve", prices[2]]].map(([name, price]) => (
            <div key={name} className="rounded-2xl border border-[#273247] bg-[#141B2B] p-4">
              <dt className="text-xs uppercase tracking-wider text-[#7E8CA3]">{name}</dt>
              <dd className="mt-1 text-xl font-extrabold text-white">{price} cUSDC</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-[#A5B1C2]">
          <span>Seller</span>
          <Link href={`/seller/${v3Idea.creator}`} className="font-mono text-[#B7A6FF] hover:underline">{shortAddr(v3Idea.creator)}</Link>
          {v3Idea.createdAt > 0n ? <span>· {new Date(Number(v3Idea.createdAt) * 1000).toLocaleString(locale)}</span> : null}
        </div>
        <p className="mt-4 text-sm leading-relaxed text-[#7E8CA3]">Keys were FHE-escrowed at listing; settlement is confidential cUSDC (ERC-7984) on BSC testnet — no real funds. Sealed images/files open by level: image #1 at Level 2, the rest at Level 3.</p>
        <AttachmentGallery ideaId={`v3-${id}`} contentHash={v3Idea.contentHash} ciphertextURI={v3Idea.ciphertextURI}
          myLevel={v3LevelOverride ?? v3Level ?? 0}
          isSeller={Boolean(address && address.toLowerCase() === v3Idea.creator.toLowerCase())} />
        <section className="glass mt-6 rounded-2xl p-6 sm:p-7">
          <V3Panel ideaId={ideaId} onAccessChange={setV3LevelOverride} />
        </section>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/track-record" className="btn-ghost px-5 py-2.5 text-sm">Track record</Link>
          <Link href="/explore" className="btn-ghost px-5 py-2.5 text-sm">{t("detail.backToExplore")}</Link>
        </div>
      </div>
    );
  }
  if (!CONTRACTS_DEPLOYED) return (
    <EmptyState title={t("detail.notDeployedTitle")} body={t("detail.notDeployedBody")}
      action={<Link href="/explore" className="btn-primary px-5 py-2.5 text-sm">{t("detail.backToExplore")}</Link>} />
  );
  if (isLoading) return (
    <div className="grid gap-6 lg:grid-cols-2" aria-label={t("detail.loadingIdeaAria")}>
      <SkeletonCard /><div className="space-y-4"><div className="skeleton h-10 w-2/3 rounded-2xl" /><div className="skeleton h-24 rounded-2xl" /><div className="skeleton h-48 rounded-2xl" /></div>
    </div>
  );
  if (isError || !idea) return (
    <ErrorState title={t("detail.readErrorTitle", { id })} body={t("detail.readErrorBody")}
      action={<button onClick={() => refetch()} className="btn-primary px-5 py-2.5 text-sm">{t("detail.retry")}</button>} />
  );
  if (idea.creator === ZERO) return (
    <EmptyState title={t("detail.notExistTitle", { id })} body={t("detail.notExistBody")}
      action={<Link href="/explore" className="btn-primary px-5 py-2.5 text-sm">{t("detail.browseSealed")}</Link>} />
  );

  const art = categoryArt(idea.category);
  const statusKey = idea.soldExclusive ? "sold" : idea.active ? "active" : "inactive";
  const created = idea.createdAt > 0n ? new Date(Number(idea.createdAt) * 1000) : null;
  const related = DEMO_IDEAS.filter((d) => d.id !== Number(id))
    .sort((a, b) => Number(b.categoryIndex === idea.category) - Number(a.categoryIndex === idea.category))
    .slice(0, 3);

  const priceLabel = {
    l1: fmt(Number(formatEther(idea.level1Price))),
    l2: fmt(Number(formatEther(idea.level2Price))),
    full: fmt(Number(formatEther(idea.fullPrice))),
  };
  // Scoring input: demo metadata when labelled DEMO, otherwise only what the
  // chain exposes (hook text is not on-chain, so it stays empty — scoring
  // then reports the gaps instead of inventing them).
  const baseListing: Listing = demo
    ? {
        ...demoToListing(demo),
        status: statusKey,
        sellerAddress: idea.creator,
        createdAt: Number(idea.createdAt),
        price: {
          l1: Number(formatEther(idea.level1Price)),
          l2: Number(formatEther(idea.level2Price)),
          full: Number(formatEther(idea.fullPrice)),
        },
        priceLabel,
      }
    : {
        id: Number(id),
        categoryIndex: idea.category,
        hook: "",
        isDemo: false,
        publicScore: null,
        sellerLabel: shortAddr(idea.creator),
        sellerAddress: idea.creator,
        deals: null,
        status: statusKey,
        createdAt: Number(idea.createdAt),
        price: {
          l1: Number(formatEther(idea.level1Price)),
          l2: Number(formatEther(idea.level2Price)),
          full: Number(formatEther(idea.fullPrice)),
        },
        priceLabel,
      };
  const listing: Listing = publicMeta && !demo ? applyPublicMetadata(baseListing, publicMeta) : baseListing;

  const profileSections: { title: string; body?: string }[] = [
    { title: t("detail.secProblem"), body: demo?.problem ?? publicMeta?.problem },
    { title: t("detail.secSolution"), body: demo?.sections.solution },
    { title: t("detail.secTarget"), body: demo?.targetMarket ?? publicMeta?.targetUsers },
    { title: t("detail.secBusiness"), body: demo?.businessModel ?? publicMeta?.businessModel },
    { title: t("detail.secCompetitive"), body: demo?.competitive },
    { title: t("detail.secCommercial"), body: demo?.commercial },
  ];
  const feasibility: [string, string | undefined][] = [
    [t("detail.feasComplexity"), demo ? t(`complexity.${demo.feasibility.complexity.toLowerCase()}`) : undefined],
    [t("detail.feasMvp"), demo?.feasibility.mvpTime ?? publicMeta?.mvpTime],
    [t("detail.feasCapital"), demo?.feasibility.capital],
    [t("detail.feasSkills"), demo?.feasibility.skills],
    [t("detail.feasRisks"), demo?.feasibility.risks],
    [t("detail.readiness"), demo?.readiness],
  ];

  const tiers = [
    { lvl: 1 as const, name: t("detail.tier1Name"), price: fmt(Number(formatEther(idea.level1Price))), blurb: t("detail.tier1Blurb"), owned: myLevel >= 1, reveal: demo && myLevel >= 1 ? demo.title : null, opens: t("detail.opensL1") },
    { lvl: 2 as const, name: t("detail.tier2Name"), price: fmt(Number(formatEther(idea.level2Price))), blurb: t("detail.tier2Blurb"), owned: myLevel >= 2, reveal: demo && myLevel >= 2 ? demo.preview : null, tag: t("detail.tagMostPopular"), opens: t("detail.opensL2") },
    { lvl: 3 as const, name: t("detail.tier3Name"), price: t("detail.reservePrice", { price: trimNum(formatEther(idea.fullPrice)) }), blurb: t("detail.tier3Blurb"), owned: myLevel >= 3, reveal: demo && myLevel >= 3 ? demo.sections.vision : null, tag: t("detail.tagSealedBid"), opens: t("detail.opensL3") },
  ];

  const timeline = [
    { t: t("detail.tl1Title"), b: created ? created.toLocaleString(locale) : t("detail.tl1Fallback"), done: true },
    { t: t("detail.tl2Title"), b: t("detail.tl2Body"), done: idea.active || idea.soldExclusive },
    { t: t("detail.tl3Title"), b: t("detail.tl3Body"), done: idea.soldExclusive },
    { t: t("detail.tl4Title"), b: t("detail.tl4Body"), done: idea.soldExclusive },
  ];

  const proof: [string, string, string?][] = [
    ["IdeaRegistry", REGISTRY_ADDRESS ?? "—", REGISTRY_ADDRESS ? `https://testnet.bscscan.com/address/${REGISTRY_ADDRESS}` : undefined],
    [t("detail.proofSeller"), idea.creator, `https://testnet.bscscan.com/address/${idea.creator}`],
    [t("detail.proofContentHash"), idea.contentHash],
    [t("detail.proofHookHash"), idea.hookHash],
    [t("detail.proofCiphertextUri"), idea.ciphertextURI],
    [t("detail.proofListedAt"), created ? t("detail.listedAtValue", { date: created.toLocaleString(locale), ts: idea.createdAt.toString() }) : "—"],
    ["EscrowManager", ESCROW_ADDRESS ?? "—", ESCROW_ADDRESS ? `https://testnet.bscscan.com/address/${ESCROW_ADDRESS}` : undefined],
  ];

  return (
    <div>
      <nav className="mb-5 flex flex-wrap items-center gap-1.5 text-sm text-slate-400" aria-label={t("detail.breadcrumbAria")}>
        <Link href="/" className="transition hover:text-white">{t("detail.home")}</Link><span aria-hidden>/</span>
        <Link href="/explore" className="transition hover:text-white">{t("detail.explore")}</Link><span aria-hidden>/</span>
        <Link href={`/explore?cat=${idea.category}`} className="transition hover:text-white">{categoryName(idea.category, lang)}</Link><span aria-hidden>/</span>
        <span className="font-semibold text-white">{t("detail.ideaCrumb", { id })}</span>
      </nav>

      <div className="grid items-start gap-8 lg:grid-cols-[1.05fr_.95fr]">
        {/* ------- gallery + document ------- */}
        <div className="min-w-0">
          <div className="group glass relative overflow-hidden rounded-2xl shadow-card">
            <CategoryArt index={idea.category} seed={Number(id)} variant={gallery} showCategory={false} large className="h-72 w-full sm:h-96" label={t("detail.artworkLabel", { id })} />
            <div className="absolute inset-x-4 top-4 flex flex-wrap items-start gap-1.5">
              <span className="max-w-[58%] truncate rounded-full border border-white/20 bg-ink/70 px-3 py-1 text-[12.5px] font-bold uppercase tracking-widest backdrop-blur" style={{ color: art.to }}>
                {categoryName(idea.category, lang)}
              </span>
              <span className="ml-auto shrink-0"><StatusBadge status={statusKey} /></span>
            </div>
            <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-ink/75 py-1.5 pl-3 pr-4 font-mono text-xs font-semibold text-slate-100 backdrop-blur">
              <span className="anim-pulse-ring h-2 w-2 rounded-full bg-mint" /> {t("detail.sealedOnBsc", { id })}
            </div>
          </div>
          {listing.publicScore !== null && <PublicScoreBar score={listing.publicScore} className="mt-4 rounded-2xl border border-white/[.08] bg-ink/50 px-4 py-3" />}
          <div className="mt-3 grid grid-cols-3 gap-3" role="tablist" aria-label={t("detail.galleryAria")}>
            {([[t("detail.galleryVault"), t("detail.galleryVaultSub")], [t("detail.galleryLayers"), t("detail.galleryLayersSub")], [t("detail.galleryProof"), t("detail.galleryProofSub")]] as const).map(([name, sub], i) => (
              <button key={name} role="tab" aria-selected={gallery === i} onClick={() => setGallery(i)}
                className={`group overflow-hidden rounded-2xl border text-left transition duration-300 hover:-translate-y-0.5 ${gallery === i ? "border-accent/70" : "border-white/10 hover:border-accent/40"}`}>
                <CategoryArt index={idea.category} seed={Number(id)} variant={i} compact className="h-16 w-full sm:h-20" />
                <span className="block bg-ink/70 px-3 py-2">
                  <span className="block text-xs font-bold text-white">{name}</span>
                  <span className="block truncate text-[12.5px] text-slate-500">{sub}</span>
                </span>
              </button>
            ))}
          </div>

          {/* document structure / sealed notice */}
          <section className="glass mt-6 rounded-2xl p-6 sm:p-7">
            <h2 className="text-lg font-extrabold text-white">{demo ? t("detail.demoDocTitle") : t("detail.sealedDocTitle")}</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-400">
              {demo
                ? t("detail.demoDocBody")
                : t("detail.sealedDocBody")}
            </p>
            {demo ? (
              <div className="mt-5 space-y-4">
                {([[t("detail.sectionSituation"), demo.sections.situation, 1], [t("detail.sectionConsequences"), demo.sections.consequences, 1],
                   [t("detail.sectionRootCause"), demo.sections.rootCause, 2], [t("detail.sectionSolution"), demo.sections.solution, 2],
                   [t("detail.sectionVision"), demo.sections.vision, 3]] as const).map(([h, body, need], i) => (
                  <div key={h} className="flex gap-3.5">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-2xl border border-white/12 bg-white/[.04] font-mono text-xs font-bold" style={{ color: art.to }}>{i + 1}</span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white">{h}</h3>
                      {myLevel >= need
                        ? <p className="mt-1 text-sm leading-relaxed text-slate-300">{body}</p>
                        : <p className="mt-1 text-sm italic leading-relaxed text-slate-500">🔒 {t("keys.lockedUntil", { level: need })}</p>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                {[t("detail.sectionSituation"), t("detail.sectionConsequences"), t("detail.sectionRootCause"), t("detail.sectionSolution"), t("detail.sectionHowItWorks"), t("detail.sectionMarketRoadmap")].map((s) => (
                  <div key={s} className="flex items-center gap-2.5 rounded-2xl border border-white/[.08] bg-ink/50 px-3.5 py-3 text-sm text-slate-300">
                    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-gold" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                    {s}<span className="ml-auto font-mono text-[12.5px] text-slate-600">••••</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* opportunity profile */}
          <section className="glass mt-6 rounded-2xl p-6 sm:p-7">
            <h2 className="text-lg font-extrabold text-white">{t("detail.oppTitle")}</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-400">{t("detail.oppSub")}</p>
            <div className="mt-5 space-y-5">
              {profileSections.slice(0, 4).map((sec) => (
                <div key={sec.title} className="min-w-0">
                  <h3 className="text-xs font-bold uppercase tracking-[.16em]" style={{ color: art.to }}>{sec.title}</h3>
                  <p className={`mt-1.5 text-sm leading-relaxed ${sec.body ? "text-slate-200" : "italic text-slate-500"}`}>
                    {sec.body ?? t("detail.notProvided")}
                  </p>
                </div>
              ))}
              <div className="min-w-0">
                <h3 className="text-xs font-bold uppercase tracking-[.16em]" style={{ color: art.to }}>{t("detail.secFeasibility")}</h3>
                <dl className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                  {feasibility.map(([k, v]) => (
                    <div key={k} className="min-w-0 rounded-2xl border border-white/[.08] bg-ink/50 px-3.5 py-3">
                      <dt className="text-[12.5px] font-bold uppercase tracking-wider text-slate-500">{k}</dt>
                      <dd className={`mt-1 text-sm leading-relaxed ${v ? "font-semibold text-slate-100" : "italic text-slate-500"}`}>
                        {v ?? t("detail.notProvided")}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              {profileSections.slice(4).map((sec) => (
                <div key={sec.title} className="min-w-0">
                  <h3 className="text-xs font-bold uppercase tracking-[.16em]" style={{ color: art.to }}>{sec.title}</h3>
                  <p className={`mt-1.5 text-sm leading-relaxed ${sec.body ? "text-slate-200" : "italic text-slate-500"}`}>
                    {sec.body ?? t("detail.notProvided")}
                  </p>
                </div>
              ))}
              {(demo || publicMeta) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[12.5px] font-bold uppercase tracking-wider text-slate-500">{t("detail.keywords")}:</span>
                  {(demo ? demo.keywords : publicMeta!.keywords).map((k) => (
                    <span key={k} className="rounded-full border border-white/12 bg-white/[.04] px-2 py-0.5 text-[12.5px] font-semibold text-slate-300">{k}</span>
                  ))}
                </div>
              )}
            </div>
          </section>

          <AttachmentGallery ideaId={id} contentHash={idea.contentHash} ciphertextURI={idea.ciphertextURI} myLevel={myLevel} isSeller={Boolean(address && address.toLowerCase() === idea.creator.toLowerCase())} />

          <KeyDeliveryPanel ideaId={id} contentHash={idea.contentHash} ciphertextURI={idea.ciphertextURI} myLevel={myLevel} isSeller={Boolean(address && address.toLowerCase() === idea.creator.toLowerCase())} address={address} />

          {publicMeta && !demo && (
            <section className="glass mt-6 rounded-2xl p-6 sm:p-7">
              <h2 className="text-lg font-extrabold text-white">{t("detail.publicSummaryTitle")}</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-400">{t("detail.publicSummaryNote")}</p>
              <p className="mt-3 break-all font-mono text-[12.5px] text-slate-500">{idea.ciphertextURI}</p>
            </section>
          )}

          <ScorePanel listing={listing} />

          {/* on-chain proof */}
          <section className="glass mt-6 rounded-2xl p-6 sm:p-7">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-mint" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6zM9 12l2 2 4-4" /></svg>
              {t("detail.proofTitle")}
            </h2>
            <dl className="mt-4 divide-y divide-white/[.06]">
              {proof.map(([k, v, href]) => (
                <div key={k} className="grid gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
                  <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">{k}</dt>
                  <dd className="min-w-0 break-all font-mono text-[13px] text-slate-200">
                    {href ? <a href={href} target="_blank" rel="noreferrer" className="text-accent transition hover:text-white hover:underline">{v} ↗</a> : v}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 rounded-2xl border border-amber-300/25 bg-amber-400/[.06] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-amber-200/90">
              {t("detail.verifiedNote")}
            </p>
          </section>
        </div>

        {/* ------- buy column (first on mobile: price + unlock early) ------- */}
        <div className="order-first min-w-0 lg:order-none">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-[.2em]" style={{ color: art.to }}>{categoryName(idea.category, lang)}</span>
            {(demo || seedListing) && <DemoBadge />}
            <StatusBadge status={statusKey} />
          </div>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight text-white sm:text-4xl">
            {demo && myLevel >= 1 ? demo.title : publicMeta?.title ? publicMeta.title : t("detail.sealedIdeaTitle", { id })}
          </h1>
          <p className="mt-3 leading-relaxed text-slate-300">
            {demo ? demo.hook : publicMeta?.hook ? publicMeta.hook : t("detail.hookFallback")}
          </p>

          {/* opportunity header: status / access / deal / prices / seller */}
          <dl className="glass mt-5 grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl p-4 text-sm sm:grid-cols-3">
            <div className="min-w-0">
              <dt className="text-[12.5px] font-bold uppercase tracking-wider text-slate-500">{t("detail.listingStatus")}</dt>
              <dd className="mt-1 flex flex-wrap items-center gap-1.5"><StatusBadge status={statusKey} />{(demo || seedListing) && <DemoBadge />}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12.5px] font-bold uppercase tracking-wider text-slate-500">{t("detail.accessLevel")}</dt>
              <dd className="mt-1 font-extrabold text-white">{isConnected ? t("detail.accessLevelValue", { level: myLevel }) : t("detail.walletNotConnected")}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12.5px] font-bold uppercase tracking-wider text-slate-500">{t("detail.dealType")}</dt>
              <dd className={`mt-1 font-extrabold ${demo || listing.dealType ? "text-white" : "italic text-slate-500"}`}>
                {demo ? t(`deal.${demo.dealType}`) : listing.dealType ? t(`deal.${listing.dealType}`) : t("card.notProvided")}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12.5px] font-bold uppercase tracking-wider text-slate-500">{t("detail.priceL1")} / {t("detail.priceL2")}</dt>
              <dd className="mt-1 truncate font-extrabold text-white">{priceLabel.l1} · {priceLabel.l2}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12.5px] font-bold uppercase tracking-wider text-slate-500">{t("detail.priceFull")}</dt>
              <dd className="mt-1 truncate font-extrabold text-white">{priceLabel.full}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12.5px] font-bold uppercase tracking-wider text-slate-500">{t("detail.seller")}</dt>
              <dd className="mt-1">
                <Link href={`/seller/${idea.creator}`} className="font-mono font-bold text-accent transition hover:text-white hover:underline">
                  {shortAddr(idea.creator)} →
                </Link>
              </dd>
            </div>
          </dl>

          {/* access progress */}
          <div className="glass mt-5 rounded-2xl p-4" aria-label={t("detail.accessAria", { level: myLevel })}>
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
              <span className="text-slate-400">{t("detail.yourAccess")}</span>
              <span className="text-white">{isConnected ? t("detail.accessLevelValue", { level: myLevel }) : t("detail.walletNotConnected")}</span>
            </div>
            <div className="mt-3 flex gap-1.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-2 flex-1 rounded-full transition-all duration-500"
                  style={{ background: isConnected && myLevel >= i ? `linear-gradient(90deg, ${art.from}, ${art.to})` : "rgba(255,255,255,.08)" }} />
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[12.5px] font-semibold text-slate-500">
              <span>{t("detail.l0Hook")}</span><span>{t("detail.l1Title")}</span><span>{t("detail.l2Preview")}</span><span>{t("detail.l3Full")}</span>
            </div>
          </div>

          {/* configurator */}
          <section id="unlock" className="glass-strong mt-5 scroll-mt-36 rounded-2xl p-5 sm:p-6">
            <h2 className="font-extrabold text-white">{t("detail.chooseLevel")}</h2>
            <p className="mt-1 text-[13px] text-slate-400">{t("detail.chooseLevelSub")}</p>
            {purchasable
              ? <p className="mt-3 rounded-2xl border border-mint/30 bg-mint/[.08] px-4 py-3 text-[13px] leading-relaxed text-emerald-100">{t("keys.instantNotice")}</p>
              : <p className="mt-3 rounded-2xl border border-amber-300/30 bg-amber-400/[.08] px-4 py-3 text-[13px] leading-relaxed text-amber-100" role="alert">{t(seedListing ? "keys.seedNotice" : "keys.legacyNotice")}</p>}
            <div className="mt-4 space-y-3" role="radiogroup" aria-label={t("detail.revealLevelAria")}>
              {tiers.map((tier) => {
                const on = selected === tier.lvl;
                return (
                  <button key={tier.lvl} role="radio" aria-checked={on} onClick={() => setSelected(tier.lvl)}
                    className={`relative block w-full rounded-2xl border p-4 text-left transition duration-300 hover:-translate-y-0.5 ${on ? "border-accent/80 bg-accent/[.13]" : "border-white/10 bg-white/[.03] hover:border-accent/40"}`}>
                    {tier.tag && <span className="absolute -top-2.5 right-4 rounded-full bg-accent px-2.5 py-0.5 text-[12.5px] font-extrabold uppercase tracking-widest text-white">{tier.tag}</span>}
                    <span className="flex items-start gap-3">
                      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${on ? "border-accent" : "border-slate-600"}`}>
                        {on && <span className="h-2.5 w-2.5 rounded-full bg-accent" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                          <span className="font-bold text-white">{t("detail.levelTierName", { lvl: tier.lvl, name: tier.name })}</span>
                          <span className="font-extrabold text-white">{tier.price}</span>
                        </span>
                        <span className="mt-1 block text-[13px] leading-relaxed text-slate-400">{tier.blurb}</span>
                        <span className="mt-1 block text-[12.5px] font-semibold leading-relaxed text-slate-300">{tier.opens}</span>
                        {tier.owned && <span className="mt-2 inline-flex rounded-full border border-mint/40 bg-mint/10 px-2 py-0.5 text-[12.5px] font-bold uppercase tracking-wider text-mint">{t("detail.unlockedForWallet")}</span>}
                        {tier.reveal && <span className="mt-2 block rounded-2xl bg-ink/60 px-3 py-2 text-[13px] leading-relaxed text-slate-200">{tier.reveal}</span>}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {selected === 3 ? (
              <div className="mt-5">
                <button onClick={buyFull} disabled={!purchasable || isPending || myLevel >= 3 || !idea.active}
                  className="btn-primary w-full px-6 py-3.5">
                  {myLevel >= 3
                    ? t("detail.alreadyFull")
                    : !idea.active
                      ? t("detail.listingNotActive")
                      : isPending
                        ? t("detail.buyingFull")
                        : t("detail.buyFull", { price: trimNum(formatEther(idea.fullPrice)) })}
                </button>
                <p className="mt-3 text-center text-xs text-slate-500">{t("detail.orAuction")}</p>
                <Link href="/auctions" className="btn-ghost mt-2 w-full px-6 py-3 text-sm">
                  {t("detail.joinAuction")}
                </Link>
              </div>
            ) : (
              <button onClick={() => unlock(selected)} disabled={!purchasable || isPending || myLevel >= selected || !idea.active}
                className="btn-primary mt-5 w-full px-6 py-3.5">
                {myLevel >= selected
                  ? t("detail.alreadyUnlocked", { lvl: selected })
                  : !idea.active
                    ? t("detail.listingNotActive")
                    : isPending
                      ? t("detail.unlocking")
                      : t("detail.unlockButton", { lvl: selected, price: tiers[selected - 1].price })}
              </button>
            )}
            <p className="mt-3 text-center text-xs text-slate-500">
              {isConnected ? <>{t("detail.payingFrom")} <span className="font-mono text-slate-300">{shortAddr(address)}</span> {t("detail.payingSuffix")}</> : t("detail.connectToUnlock")}
            </p>
            {status && <p className="mt-3 break-all rounded-2xl border border-white/10 bg-ink/60 px-3.5 py-2.5 text-[13px] text-slate-200" role="status">{status}</p>}
          </section>

          {seedListing && !demo && myLevel >= 1 && (
            <section className="glass mt-5 rounded-2xl border border-mint/25 p-5 sm:p-6" aria-label={t("keys.unlockedTitle", { level: myLevel })}>
              <h2 className="font-extrabold text-emerald-200">✓ {t("keys.unlockedTitle", { level: myLevel })}</h2>
              <div className="mt-3 space-y-2 break-all text-sm leading-relaxed text-slate-200">
                <p><strong className="text-white">{categoryName(idea.category, lang)} · #{id}</strong></p>
                <p>{t("detail.proofSeller")}: <span className="font-mono">{idea.creator}</span></p>
                {myLevel >= 2 && <><p>{t("detail.proofContentHash")}: <span className="font-mono">{idea.contentHash}</span></p><p>{t("detail.proofHookHash")}: <span className="font-mono">{idea.hookHash}</span></p></>}
                {myLevel >= 3 && <p>{t("detail.proofCiphertextUri")}: <span className="font-mono">{idea.ciphertextURI}</span></p>}
              </div>
            </section>
          )}

          {demo && myLevel >= 1 && (
            <section className="glass mt-5 rounded-2xl border border-mint/25 p-5 sm:p-6" aria-label={t("keys.unlockedTitle", { level: myLevel })}>
              <h2 className="font-extrabold text-emerald-200">✓ {t("keys.unlockedTitle", { level: myLevel })}</h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-200">
                <p><strong className="text-white">{demo.title}</strong></p>
                <p>{demo.problem}</p>
                {myLevel >= 2 && <><p>{demo.preview}</p><p>{demo.sections.solution}</p></>}
                {myLevel >= 3 && <><p>{demo.sections.vision}</p><p>{demo.competitive}</p><p>{demo.commercial}</p></>}
              </div>
            </section>
          )}

          {/* seller card */}
          <section className="glass mt-5 rounded-2xl p-5 sm:p-6">
            <h2 className="text-xs font-bold uppercase tracking-[.2em] text-slate-400">{t("detail.seller")}</h2>
            <div className="mt-3.5 flex items-center gap-3.5">
              <SellerAvatar label={idea.creator} size={52} />
              <div className="min-w-0">
                <p className="truncate font-extrabold text-white">{demo ? demo.seller : t("detail.pseudonymousCreator")}</p>
                <a href={`https://testnet.bscscan.com/address/${idea.creator}`} target="_blank" rel="noreferrer"
                  className="break-all font-mono text-xs text-accent transition hover:text-white hover:underline">{shortAddr(idea.creator)} ↗</a>
              </div>
              {listing.publicScore !== null && <PublicScoreBar score={listing.publicScore} className="ml-auto w-28 shrink-0" />}
            </div>
            <dl className="mt-4 grid grid-cols-3 divide-x divide-white/[.07] rounded-2xl border border-white/[.08] bg-ink/50 py-3 text-center">
              <div><dd className="font-extrabold text-white">{demo ? demo.deals : "—"}</dd><dt className="text-[12.5px] font-semibold uppercase tracking-wider text-slate-500">{t("detail.dealsClosed")}</dt></div>
              <div><dd className="font-extrabold text-white">{listing.publicScore !== null ? `${listing.publicScore}/100` : "—"}</dd><dt className="text-[12.5px] font-semibold uppercase tracking-wider text-slate-500">{t("detail.publicScore")}</dt></div>
              <div><dd className="font-extrabold text-white">{t(statusKey === "sold" ? "detail.statusSold" : statusKey === "active" ? "detail.statusActive" : "detail.statusInactive")}</dd><dt className="text-[12.5px] font-semibold uppercase tracking-wider text-slate-500">{t("detail.listingStatus")}</dt></div>
            </dl>
            <p className="mt-3 text-[12.5px] leading-relaxed text-slate-500">
              {demo
                ? t("detail.demoSellerNote")
                : t("detail.realSellerNote")}
            </p>
            <Link href={`/seller/${idea.creator}`} className="btn-ghost mt-4 w-full px-5 py-2.5 text-sm">
              {t("detail.viewSeller")} · {shortAddr(idea.creator)}
            </Link>
          </section>

          {/* auction timeline */}
          <section className="glass mt-5 rounded-2xl p-5 sm:p-6">
            <h2 className="text-xs font-bold uppercase tracking-[.2em] text-slate-400">{t("detail.dealTimeline")}</h2>
            <ol className="relative mt-5 space-y-5 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-[#273247]">
              {timeline.map((s) => (
                <li key={s.t} className="relative flex gap-3.5">
                  <span className={`z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-extrabold ${s.done ? "border-mint/60 bg-mint/15 text-mint" : "border-white/15 bg-ink text-slate-500"}`}>
                    {s.done ? "✓" : "·"}
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <p className={`text-sm font-bold ${s.done ? "text-white" : "text-slate-400"}`}>{s.t}</p>
                    <p className="text-[13px] text-slate-500">{s.b}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Link href="/auctions" className="btn-ghost mt-5 w-full px-5 py-2.5 text-sm">{t("detail.openAuctions")}</Link>
          </section>

          <p className="mt-5 text-xs leading-relaxed text-slate-500">
            {t("detail.fheNote")}
          </p>
        </div>
      </div>

      {/* related */}
      <section className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.22em] text-accent">{t("detail.keepBrowsing")}</p>
            <h2 className="mt-1.5 text-2xl font-extrabold text-white">{t("detail.moreSealed")}</h2>
          </div>
          <Link href="/explore" className="btn-ghost px-5 py-2.5 text-sm">{t("detail.viewAll")}</Link>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {related.map((d) => <IdeaCard key={d.id} listing={demoToListing(d)} />)}
        </div>
      </section>
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-[#273247] bg-[#111827]/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-semibold text-slate-400">{t("detail.priceL1")}</p>
          <p className="truncate font-extrabold text-white">{priceLabel.l1}</p>
        </div>
        <a href="#unlock" className="btn-primary shrink-0 px-5 text-sm">{t("detail.chooseLevel")}</a>
      </div>

    </div>
  );
}
