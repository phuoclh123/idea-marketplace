"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useReadContract } from "wagmi";
import IdeaCard from "@/components/IdeaCard";
import IdeaList, { ViewModeToggle, type ListSortColumn, type ViewMode } from "@/components/IdeaList";
import { CategoryIcon } from "@/components/CategoryArt";
import { CATEGORIES, categoryName } from "@/lib/categories";
import { useLang } from "@/lib/i18n";
import { useListings } from "@/components/useListings";
import { DEMO_IDEAS } from "@/lib/demoIdeas";
import { demoToListing } from "@/lib/listing";
import { SkeletonCard } from "@/components/ui";
import { AUCTION_ADDRESS, CONTRACTS_DEPLOYED, REGISTRY_ADDRESS, auctionAbi, registryAbi } from "@/lib/contracts";
import { ConfidentialCapital, FheEvidence, Onboarding } from "@/components/FinalSections";

const HERO_TREE_4K = "/hero-tree-16k-3x-feather.webp";

export default function Home() {
  const { lang, t } = useLang();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [view, setViewState] = useState<ViewMode>("grid-large");
  const [featSort, setFeatSort] = useState("newest");
  const [featLevel, setFeatLevel] = useState<"l1" | "l2" | "full">("l2");
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("idea-view");
      if (saved === "grid-large" || saved === "grid-small" || saved === "list") setViewState(saved);
    } catch {}
  }, []);
  const setView = (v: ViewMode) => {
    setViewState(v);
    try { window.localStorage.setItem("idea-view", v); } catch {}
  };
  const onFeatSortColumn = (col: ListSortColumn) => {
    if (col === "newest") { setFeatSort("newest"); return; }
    if (col === "quality") { setFeatSort("quality"); return; }
    if (featLevel === col && featSort === "price-asc") setFeatSort("price-desc");
    else { setFeatLevel(col); setFeatSort("price-asc"); }
  };
  const { listings, loading: listingsLoading, rpcError: listingsError } = useListings(50);
  const featured = useMemo(() => {
    // Real listings (on-chain prices/status; DEMO seed metadata labelled).
    // Default order is trending: quality score first, then newest.
    const source = listings.length ? listings : listingsError ? DEMO_IDEAS.map(demoToListing) : [];
    const rows = [...source].sort(
      (a, b) => (b.quality ?? -1) - (a.quality ?? -1) || (b.createdAt ?? b.id) - (a.createdAt ?? a.id),
    ).slice(0, 6);
    if (featSort === "quality") return [...rows].sort((a, b) => (b.quality ?? -1) - (a.quality ?? -1));
    if (featSort === "price-asc") return [...rows].sort((a, b) => a.price[featLevel] - b.price[featLevel]);
    if (featSort === "price-desc") return [...rows].sort((a, b) => b.price[featLevel] - a.price[featLevel]);
    return rows;
  }, [listings, listingsError, featSort, featLevel]);
  const { data: nextIdeaId, isError: ideaErr, dataUpdatedAt: ideaUpdatedAt, refetch: refetchIdeas } = useReadContract({
    address: REGISTRY_ADDRESS, abi: registryAbi, functionName: "nextIdeaId",
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const { data: nextAuctionId, isError: auctionErr, dataUpdatedAt: auctionUpdatedAt, refetch: refetchAuctions } = useReadContract({
    address: AUCTION_ADDRESS, abi: auctionAbi, functionName: "nextAuctionId",
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const statsUpdatedAt = Math.max(ideaUpdatedAt || 0, auctionUpdatedAt || 0);
  const statsError = ideaErr || auctionErr;
  const liveIdeas = CONTRACTS_DEPLOYED && !ideaErr && nextIdeaId !== undefined ? Number(nextIdeaId) - 1 : null;
  const liveAuctions = CONTRACTS_DEPLOYED && !auctionErr && nextAuctionId !== undefined ? Number(nextAuctionId) - 1 : null;

  const stats: [string, string, string][] = [
    [liveIdeas === null ? "—" : String(liveIdeas), t("home.statIdeas"), liveIdeas !== null ? t("home.statIdeasSub") : ideaErr ? t("home.statRpc") : t("home.statLoading")],
    [liveAuctions === null ? "—" : String(liveAuctions), t("home.statAuctions"), liveAuctions !== null ? t("home.statAuctionsSub") : auctionErr ? t("home.statRpc") : t("home.statLoading")],
    ["15", t("home.statCategories"), t("home.statCategoriesSub")],
    ["95 / 5", t("home.statEscrow"), t("home.statEscrowSub")],
  ];

  return (
    <div className="mx-auto w-full max-w-[1280px] min-w-0">
      {/* ---------- HERO ---------- */}
      <section className="relative overflow-hidden rounded-2xl border border-[#2C3A55] bg-[#050816] px-5 py-10 shadow-[0_24px_60px_-32px_rgba(124,92,255,.45)] sm:px-10 sm:py-14">
        <div className="grid-pattern pointer-events-none absolute inset-0 opacity-[.07]" aria-hidden />
        <div className="pointer-events-none absolute -right-24 -top-32 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(124,92,255,.22),transparent_65%)]" aria-hidden />
        <div className="pointer-events-none absolute -bottom-40 right-40 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,.10),transparent_65%)]" aria-hidden />
        <div className="relative grid items-center gap-10 lg:grid-cols-[1.05fr_.95fr]">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#273247] bg-[#141B2B] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#A5B1C2]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7C5CFF]" aria-hidden /> {t("home.heroBadge")}
          </span>
          <h1 className="mt-6 text-4xl font-semibold leading-[1.1] tracking-tight text-white sm:text-5xl">
            {t("home.heroHeading")}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#A5B1C2] sm:text-lg">
            {t("home.heroSubPre")}<b className="font-semibold text-white">{t("home.heroSubBold")}</b>{t("home.heroSubPost")}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/explore" className="inline-flex h-11 items-center justify-center rounded-[10px] bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-6 text-sm font-semibold text-white shadow-[0_10px_28px_-10px_rgba(124,92,255,.85)] transition duration-200 hover:from-[#8B6CFF] hover:to-[#22A8C9]">{t("home.ctaExplore")}</Link>
            <Link href="/submit" className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#344158] px-6 text-sm font-semibold text-white transition duration-200 hover:border-[#46587A] hover:bg-[#1A2338]">{t("home.sellIdea")}</Link>
          </div>
          <form
            className="mt-6 flex max-w-xl items-center gap-2 rounded-xl border border-[#273247] bg-[#141B2B] p-1.5"
            onSubmit={(e) => { e.preventDefault(); router.push(q.trim() ? `/explore?q=${encodeURIComponent(q.trim())}` : "/explore"); }}
          >
            <span className="pl-3 text-[#7E8CA3]" aria-hidden>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
            </span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("home.searchPlaceholder")}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-white placeholder:text-[#7E8CA3] outline-none sm:text-base" aria-label={t("home.searchAria")} />
            <button type="submit" className="inline-flex h-10 items-center justify-center rounded-[10px] bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-5 text-sm font-semibold text-white shadow-[0_8px_22px_-8px_rgba(124,92,255,.85)] transition duration-200 hover:from-[#8B6CFF] hover:to-[#22A8C9] shrink-0">{t("home.search")}</button>
          </form>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#7E8CA3]">
            <span className="font-semibold uppercase tracking-wider">{t("home.popular")}</span>
            {([["Gaming", "home.popGaming"], ["Finance", "home.popFinance"], ["Crazy Ideas", "home.popCrazy"]] as const).map(([qTerm, labelKey]) => (
              <Link key={qTerm} href={`/explore?q=${encodeURIComponent(qTerm)}`} className="rounded-full border border-[#273247] bg-[#141B2B] px-3 py-1.5 font-medium text-[#A5B1C2] transition duration-200 hover:border-[#344158] hover:text-white">{t(labelKey)}</Link>
            ))}
            <Link href="/submit" className="ml-1 font-semibold text-[#B7A6FF] underline-offset-4 transition hover:text-white hover:underline">{t("home.sealOwn")}</Link>
          </div>
        </div>

        {/* Idea-tree visual (4K asset) + glass fact cards (real mechanics) */}
        <div className="relative mx-auto aspect-[1.08] w-full max-w-[520px] select-none overflow-visible">
          <div className="pointer-events-none absolute inset-[8%] z-0 rounded-full bg-[radial-gradient(circle_at_50%_55%,rgba(46,80,180,.16),transparent_62%)]" aria-hidden />
          <svg viewBox="0 0 520 500" className="pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible" aria-hidden>
            <defs>
              <linearGradient id="orbitRing" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#8B7CF6" /><stop offset="55%" stopColor="#7C5CFF" /><stop offset="100%" stopColor="#22D3EE" />
              </linearGradient>
            </defs>
            <ellipse cx="270" cy="250" rx="258" ry="168" fill="none" stroke="#8B7CF6" strokeWidth="1.2" strokeDasharray="3 7" opacity=".45" transform="rotate(-20 270 250)" />
            <ellipse cx="270" cy="250" rx="245" ry="150" fill="none" stroke="url(#orbitRing)" strokeWidth="1.5" opacity=".6" transform="rotate(-20 270 250)" />
            <circle cx="478" cy="205" r="5" fill="#2EE6FF" />
            <circle cx="62" cy="300" r="4.5" fill="#7C5CFF" />
            <circle cx="140" cy="92" r="3.5" fill="#2DD4A7" />
            <circle cx="420" cy="392" r="3.5" fill="#EABF62" />
          </svg>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={HERO_TREE_4K}
            width={1350}
            height={1832}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute left-1/2 top-[47%] z-[2] block h-[97%] w-auto max-w-none -translate-x-1/2 -translate-y-1/2 mix-blend-screen [mask-image:radial-gradient(ellipse_74%_80%_at_50%_50%,black_58%,transparent_94%)]"
          />
          {([
            ["left-0 top-[6%]", "text-[#22D3EE]", t("home.vaultSealedBid"), "•••••• euint64", true],
            ["right-0 top-[10%]", "text-[#EABF62]", t("home.vaultLosingBids"), t("home.vaultNeverRevealed"), false],
            ["bottom-[1%] left-0", "text-[#2DD4A7]", t("home.vaultUnlock"), t("home.vaultUnlockSub"), false],
            ["bottom-[1%] right-0", "text-[#B7A6FF]", t("home.vaultHash"), t("home.vaultOnChain"), true],
          ] as const).map(([pos, tone, label, sub, mono]) => (
            <div key={label} className={`absolute z-[3] ${pos} max-w-[49%] rounded-xl sm:max-w-[52%] border border-white/15 bg-[#111827]/85 px-3 py-2.5 shadow-[0_14px_34px_-14px_rgba(0,0,0,.8)] transition-colors duration-200 ease-out hover:border-[#8B7CF6]/70 sm:px-3.5`}>
              <p className={`text-[10px] font-bold uppercase tracking-[.12em] sm:text-[11px] sm:tracking-widest ${tone} [-webkit-font-smoothing:antialiased]`}>{label}</p>
              <p className={`mt-0.5 text-xs font-semibold leading-snug text-white [-webkit-font-smoothing:antialiased] sm:text-sm ${mono ? "font-mono" : ""}`}>{sub}</p>
            </div>
          ))}
        </div>
        </div>
      </section>

      <Onboarding />
      <ConfidentialCapital />

      {/* ---------- FEATURED ---------- */}
      <section className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("home.trendingEyebrow")}</p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{t("home.trendingTitle")}</h2>
            <p className="mt-1.5 text-sm text-[#A5B1C2]">
              {listingsError ? t("home.trendingError") : t("home.trendingSub")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ViewModeToggle value={view} onChange={setView} />
            <Link href="/explore" className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#344158] px-5 text-sm font-semibold text-white transition duration-200 hover:border-[#46587A] hover:bg-[#1A2338]">{t("home.browseAll")}</Link>
          </div>
        </div>
        {listingsLoading ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3 xl:gap-6 2xl:grid-cols-4" aria-label={t("home.trendingLoading")}>
            {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : view === "list" ? (
          <div className="mt-6"><IdeaList listings={featured} sort={featSort} level={featLevel} onSortColumn={onFeatSortColumn} /></div>
        ) : view === "grid-small" ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {featured.map((l) => <IdeaCard key={l.id} listing={l} compact />)}
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3 xl:gap-6 2xl:grid-cols-4">
            {featured.map((l) => <IdeaCard key={l.id} listing={l} />)}
          </div>
        )}
      </section>

      {/* ---------- CATEGORIES ---------- */}
      <section className="mt-16">
        <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("home.categoriesEyebrow")}</p>
        <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{t("home.categoriesTitle")}</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {CATEGORIES.map((c, i) => (
            <Link key={c} href={`/explore?cat=${i}`}
              className="group min-w-0 rounded-2xl border border-[#273247] bg-[#141B2B] p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[#344158]">
              <span className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-[#273247] bg-[#1A2338] text-[#B7A6FF]">
                <CategoryIcon index={i} className="h-6 w-6" />
              </span>
              <span className="mt-3 block text-sm font-semibold leading-snug text-white">{categoryName(i, lang)}</span>
              <span className="mt-1 block text-xs font-medium text-[#B7A6FF] opacity-0 transition duration-200 group-hover:opacity-100">{t("home.categoryExplore")}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- HOW IT WORKS + LAYERS ---------- */}
      <section className="mt-16 grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
        <div className="rounded-2xl border border-[#273247] bg-[#141B2B] p-6 sm:p-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("home.howEyebrow")}</p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white">{t("home.howTitle")}</h2>
            <ol className="relative mt-8 space-y-7 before:absolute before:bottom-2 before:left-[21px] before:top-2 before:w-px before:bg-[#273247]">
              {([
                ["home.step1Title", "home.step1Body"],
                ["home.step2Title", "home.step2Body"],
                ["home.step3Title", "home.step3Body"],
              ] as const).map(([titleKey, bodyKey], i) => (
                <li key={titleKey} className="relative flex gap-4 pl-1">
                  <span className="z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#7C5CFF] text-base font-semibold text-white">{i + 1}</span>
                  <div className="min-w-0 pt-1"><h3 className="font-semibold text-white">{t(titleKey)}</h3><p className="mt-1 text-sm leading-relaxed text-[#A5B1C2]">{t(bodyKey)}</p></div>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/submit" className="inline-flex h-11 items-center justify-center rounded-[10px] bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-6 text-sm font-semibold text-white shadow-[0_10px_28px_-10px_rgba(124,92,255,.85)] transition duration-200 hover:from-[#8B6CFF] hover:to-[#22A8C9]">{t("home.sealYourIdea")}</Link>
              <Link href="/auctions" className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#344158] px-6 text-sm font-semibold text-white transition duration-200 hover:border-[#46587A] hover:bg-[#1A2338]">{t("home.seeAuctions")}</Link>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#273247] bg-[#141B2B] p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("home.layersEyebrow")}</p>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white">{t("home.layersTitle")}</h2>
          <div className="mt-6 space-y-3">
            {([
              ["home.level0", "home.level0What", t("home.free"), "border-[#273247] bg-[#1A2338]"],
              ["home.level1", "home.level1What", "≈ $0.10", "border-[#273247] bg-[#1A2338]"],
              ["home.level2", "home.level2What", "$1 – $5", "border-[#273247] bg-[#1A2338]"],
              ["home.level3", "home.level3What", t("home.sealedBidPrice"), "border-[#273247] bg-[#1A2338]"],
            ] as const).map(([lvlKey, whatKey, price, cls]) => (
              <div key={lvlKey} className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 transition duration-300 hover:-translate-y-0.5 ${cls}`}>
                <span className="shrink-0 rounded-lg border border-[#273247] bg-[#0D1322] px-2.5 py-1 font-mono text-xs font-semibold text-white">{t(lvlKey)}</span>
                <span className="min-w-0 flex-1 text-sm leading-snug text-[#D6DEE9]">{t(whatKey)}</span>
                <span className="shrink-0 font-semibold text-white">{price}</span>
              </div>
            ))}
          </div>
          <p className="mt-5 text-[13px] leading-relaxed text-[#A5B1C2]">{t("home.layersNote")}</p>
        </div>
      </section>


      {/* ---------- WHY CREATORS / BUYERS ---------- */}
      <section className="mt-16">
        <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("home.whyEyebrow")}</p>
        <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{t("home.whyTitle")}</h2>
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {([
            ["home.whyCreatorsTitle", ["home.whyCreators1", "home.whyCreators2", "home.whyCreators3"], "/submit", "home.sellIdea"],
            ["home.whyBuyersTitle", ["home.whyBuyers1", "home.whyBuyers2", "home.whyBuyers3"], "/hunter", "home.hunterCta"],
          ] as const).map(([titleKey, bullets, href, ctaKey]) => (
            <div key={titleKey} className="min-w-0 rounded-2xl border border-[#273247] bg-[#141B2B] p-6 transition duration-200 hover:border-[#344158] sm:p-7">
              <h3 className="text-lg font-semibold text-white">{t(titleKey)}</h3>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#A5B1C2]">
                {bullets.map((b) => (
                  <li key={b} className="flex gap-2.5">
                    <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#7C5CFF]" />
                    <span className="min-w-0">{t(b)}</span>
                  </li>
                ))}
              </ul>
              <Link href={href} className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#344158] px-5 text-sm font-semibold text-white transition duration-200 hover:border-[#46587A] hover:bg-[#1A2338] mt-5">{t(ctaKey)}</Link>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- PRIVACY DIAGRAM ---------- */}
      <section className="mt-16">
        <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("home.privacyEyebrow")}</p>
        <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{t("home.privacyTitle")}</h2>
        <p className="mt-1.5 max-w-2xl text-sm text-[#A5B1C2]">{t("home.privacySub")}</p>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {([
            ["home.privPublicTitle", "home.privPublicBody", "border-[#273247] bg-[#141B2B]", "text-white"],
            ["home.privRestrictedTitle", "home.privRestrictedBody", "border-[#273247] bg-[#141B2B]", "text-white"],
            ["home.privConfidentialTitle", "home.privConfidentialBody", "border-[#273247] bg-[#141B2B]", "text-white"],
          ] as const).map(([titleKey, bodyKey, cls, tone]) => (
            <div key={titleKey} className={`min-w-0 rounded-2xl border p-5 sm:p-6 ${cls}`}>
              <h3 className={`font-semibold ${tone}`}>{t(titleKey)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#A5B1C2]">{t(bodyKey)}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {([
            ["home.privOnchainTitle", "home.privOnchainBody"],
            ["home.privOffchainTitle", "home.privOffchainBody"],
          ] as const).map(([titleKey, bodyKey]) => (
            <div key={titleKey} className="min-w-0 rounded-2xl border border-[#273247] bg-[#141B2B] p-5 sm:p-6">
              <h3 className="font-mono text-sm font-semibold uppercase tracking-widest text-white">{t(titleKey)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#A5B1C2]">{t(bodyKey)}</p>
            </div>
          ))}
        </div>
      </section>

      <FheEvidence />

      {/* ---------- LIVE STATS ---------- */}
      <section className="mt-16">
        <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("home.statsEyebrow")}</p>
        <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{t("home.statsTitle")}</h2>
        <p className="mt-1.5 max-w-2xl text-sm text-[#A5B1C2]">{t("home.statsSub")}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#718096]">
          {statsUpdatedAt > 0 && <span>{t("home.statsUpdated", { time: new Date(statsUpdatedAt).toLocaleTimeString() })}</span>}
          {statsError && <button onClick={() => { refetchIdeas(); refetchAuctions(); }} className="font-semibold text-[#B7A6FF] underline-offset-4 hover:underline">{t("home.statsRetry")}</button>}
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(([v, k, sub]) => (
            <div key={k} className="rounded-2xl border border-[#273247] bg-[#141B2B] px-4 py-4 transition duration-200 hover:border-[#344158]">
              <dd className="text-3xl font-semibold text-white">{v}</dd>
              <dt className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#A5B1C2]">{k}</dt>
              <p className="text-[11px] text-[#7E8CA3]">{sub}</p>
            </div>
          ))}
        </dl>
      </section>

      {/* ---------- ROADMAP (PLANNED) ---------- */}
      <section className="mt-16">
        <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("home.roadmapEyebrow")}</p>
        <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{t("home.roadmapTitle")}</h2>
        <p className="mt-1.5 max-w-2xl text-sm text-[#A5B1C2]">{t("home.roadmapSub")}</p>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {([
            ["home.roadmapDealRoomTitle", "home.roadmapDealRoomBody"],
            ["home.roadmapBountyTitle", "home.roadmapBountyBody"],
            ["home.roadmapJournalTitle", "home.roadmapJournalBody"],
          ] as const).map(([titleKey, bodyKey]) => (
            <div key={titleKey} className="min-w-0 rounded-2xl border border-dashed border-[#344158] bg-[#141B2B] p-5 sm:p-6">
              <span className="inline-flex rounded-full border border-[#344158] bg-[#1A2338] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[#A5B1C2]">
                {t("home.planned")}
              </span>
              <h3 className="mt-3 font-semibold text-white">{t(titleKey)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#A5B1C2]">{t(bodyKey)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- TRUST STRIP ---------- */}
      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label={t("home.trustAria")}>
        {([
          ["home.trust1Title", "home.trust1Body"],
          ["home.trust2Title", "home.trust2Body"],
          ["home.trust3Title", "home.trust3Body"],
          ["home.trust4Title", "home.trust4Body"],
        ] as const).map(([titleKey, bodyKey]) => (
          <div key={titleKey} className="flex gap-3.5 rounded-2xl border border-[#273247] bg-[#141B2B] p-4 transition duration-200 hover:border-[#344158]">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[#273247] bg-[#1A2338] text-[#B7A6FF]">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6zM9 12l2 2 4-4" /></svg>
            </span>
            <div className="min-w-0"><h3 className="font-semibold text-white">{t(titleKey)}</h3><p className="mt-1 text-[13px] leading-relaxed text-[#A5B1C2]">{t(bodyKey)}</p></div>
          </div>
        ))}
      </section>

      {/* ---------- CTA ---------- */}
      <section className="mt-16 rounded-2xl border border-[#273247] bg-[#141B2B] px-6 py-12 text-center sm:px-10">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">{t("home.ctaTitlePre")}<br className="hidden sm:block" /> {t("home.ctaTitlePost")}</h2>
          <p className="mt-4 text-[#D6DEE9]/90">{t("home.ctaBody")}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/submit" className="inline-flex h-11 items-center justify-center rounded-[10px] bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-6 text-sm font-semibold text-white shadow-[0_10px_28px_-10px_rgba(124,92,255,.85)] transition duration-200 hover:from-[#8B6CFF] hover:to-[#22A8C9]">{t("home.ctaSubmit")}</Link>
            <Link href="/explore" className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#344158] px-6 text-sm font-semibold text-white transition duration-200 hover:border-[#46587A] hover:bg-[#1A2338]">{t("home.ctaExplore")}</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
