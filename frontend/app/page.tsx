"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useReadContract } from "wagmi";
import IdeaCard from "@/components/IdeaCard";
import IdeaList, { ViewModeToggle, type ListSortColumn, type ViewMode } from "@/components/IdeaList";
import { CategoryIcon, categoryArt } from "@/components/CategoryArt";
import { CATEGORIES, categoryName } from "@/lib/categories";
import { useLang } from "@/lib/i18n";
import { useListings } from "@/components/useListings";
import { DEMO_IDEAS } from "@/lib/demoIdeas";
import { demoToListing } from "@/lib/listing";
import { SkeletonCard } from "@/components/ui";
import { AUCTION_ADDRESS, CONTRACTS_DEPLOYED, REGISTRY_ADDRESS, auctionAbi, registryAbi } from "@/lib/contracts";

function VaultArt() {
  const { t } = useLang();
  return (
    <div className="relative mx-auto w-full max-w-[520px]" aria-hidden>
      <div className="grid-pattern absolute -inset-8" />
      <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet2/25 blur-3xl" />
      <svg viewBox="0 0 520 420" className="relative w-full drop-shadow-2xl">
        <defs>
          <linearGradient id="vaultBody" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#26336b" /><stop offset="55%" stopColor="#141d42" /><stop offset="100%" stopColor="#0c1230" />
          </linearGradient>
          <linearGradient id="vaultRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8ea2ff" /><stop offset="55%" stopColor="#9b5cff" /><stop offset="100%" stopColor="#ff6b9d" />
          </linearGradient>
          <radialGradient id="vaultCore" cx="42%" cy="38%" r="75%">
            <stop offset="0%" stopColor="#3b4a96" /><stop offset="70%" stopColor="#182242" /><stop offset="100%" stopColor="#0b1026" />
          </radialGradient>
        </defs>
        <ellipse cx="260" cy="386" rx="190" ry="20" fill="rgba(0,0,0,.5)" />
        <g className="anim-spin-slow" style={{ transformOrigin: "260px 205px" }}>
          <circle cx="260" cy="205" r="196" fill="none" stroke="rgba(148,163,255,.28)" strokeWidth="1.4" strokeDasharray="4 10" />
          <circle cx="456" cy="205" r="6" fill="#2ee6a8" />
          <circle cx="64" cy="205" r="5" fill="#f5c451" />
          <circle cx="260" cy="9" r="4.5" fill="#ff6b9d" />
        </g>
        <rect x="105" y="52" width="310" height="306" rx="34" fill="url(#vaultBody)" stroke="rgba(148,163,255,.4)" strokeWidth="1.6" />
        <rect x="105" y="52" width="310" height="306" rx="34" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="10" />
        {[[128, 75], [392, 75], [128, 335], [392, 335]].map(([x, y]) => (
          <g key={`${x}-${y}`}><circle cx={x} cy={y} r="7" fill="#0b1026" stroke="rgba(148,163,255,.55)" strokeWidth="1.6" /><path d={`M${x - 4} ${y}h8`} stroke="rgba(226,232,240,.7)" strokeWidth="1.8" strokeLinecap="round" /></g>
        ))}
        <circle cx="260" cy="205" r="112" fill="url(#vaultCore)" stroke="url(#vaultRing)" strokeWidth="5" />
        <circle cx="260" cy="205" r="88" fill="none" stroke="rgba(148,163,255,.35)" strokeWidth="1.4" strokeDasharray="3 7" />
        <g stroke="url(#vaultRing)" strokeWidth="11" strokeLinecap="round">
          <path d="M260 205V138" /><path d="M260 205l58 34" /><path d="M260 205l-58 34" />
        </g>
        <circle cx="260" cy="205" r="27" fill="#0b1026" stroke="url(#vaultRing)" strokeWidth="4" />
        <g fill="none" stroke="#f5c451" strokeWidth="4" strokeLinecap="round">
          <rect x="248" y="203" width="24" height="19" rx="4" fill="#141d42" />
          <path d="M253 203v-5a7 7 0 0 1 14 0v5" />
        </g>
        <circle cx="260" cy="212" r="3.4" fill="#f5c451" />
        <path d="M150 96a120 120 0 0 1 66-34" fill="none" stroke="rgba(255,255,255,.5)" strokeWidth="5" strokeLinecap="round" opacity=".55" />
      </svg>
      <div className="anim-floaty glass-strong absolute left-0 top-8 z-10 sm:-left-8 rounded-2xl px-3.5 py-2.5 shadow-lift ">
        <p className="text-[10px] font-bold uppercase tracking-widest text-mint">{t("home.vaultSealedBid")}</p>
        <p className="font-mono text-sm font-bold text-white">•••••• <span className="text-slate-400">euint64</span></p>
      </div>
      <div className="anim-floaty2 glass-strong absolute right-0 top-14 rounded-2xl sm:top-24 px-3.5 py-2.5 shadow-lift sm:-right-6">
        <p className="text-[10px] font-bold uppercase tracking-widest text-gold">{t("home.vaultEscrowSplit")}</p>
        <p className="text-sm font-bold text-white">{t("home.vaultSellerPlatform")}</p>
      </div>
      <div className="anim-floaty glass-strong absolute left-0 bottom-10 rounded-2xl px-3.5 py-2.5 shadow-lift [animation-delay:1.4s] sm:-left-6">
        <p className="text-[10px] font-bold uppercase tracking-widest text-accent">{t("home.vaultHash")}</p>
        <p className="font-mono text-sm font-bold text-white">{t("home.vaultOnChain")}</p>
      </div>
      <div className="anim-floaty2 glass-strong absolute right-0 bottom-14 rounded-2xl sm:bottom-24 px-3.5 py-2.5 shadow-lift [animation-delay:.8s] sm:-right-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-rose2">{t("home.vaultLosingBids")}</p>
        <p className="text-sm font-bold text-white">{t("home.vaultNeverRevealed")}</p>
      </div>
    </div>
  );
}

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
  const { data: nextIdeaId, isError: ideaErr } = useReadContract({
    address: REGISTRY_ADDRESS, abi: registryAbi, functionName: "nextIdeaId",
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const { data: nextAuctionId, isError: auctionErr } = useReadContract({
    address: AUCTION_ADDRESS, abi: auctionAbi, functionName: "nextAuctionId",
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const liveIdeas = CONTRACTS_DEPLOYED && !ideaErr && nextIdeaId !== undefined ? Number(nextIdeaId) - 1 : null;
  const liveAuctions = CONTRACTS_DEPLOYED && !auctionErr && nextAuctionId !== undefined ? Number(nextAuctionId) - 1 : null;

  const stats: [string, string, string][] = [
    [liveIdeas === null ? "—" : String(liveIdeas), t("home.statIdeas"), liveIdeas === null ? t("home.statRpc") : t("home.statIdeasSub")],
    [liveAuctions === null ? "—" : String(liveAuctions), t("home.statAuctions"), liveAuctions === null ? t("home.statRpc") : t("home.statAuctionsSub")],
    ["15", t("home.statCategories"), t("home.statCategoriesSub")],
    ["95 / 5", t("home.statEscrow"), t("home.statEscrowSub")],
  ];

  return (
    <div>
      {/* ---------- HERO ---------- */}
      <section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-panel2/80 via-ink2 to-[#160f33] px-5 py-10 shadow-card sm:px-10 sm:py-14">
        <div className="grid-pattern absolute inset-0" />
        <div className="absolute -right-24 -top-32 h-96 w-96 rounded-full bg-violet2/25 blur-3xl" />
        <div className="absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative grid items-center gap-12 [&>*]:min-w-0 lg:grid-cols-[1.05fr_.95fr]">
          <div className="anim-rise">
            <span className="chip chip-on !px-3.5 !py-1.5 font-bold uppercase tracking-widest">
              <span className="anim-pulse-ring h-2 w-2 rounded-full bg-mint" /> {t("home.heroBadge")}
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl xl:text-[4.2rem]">
              {t("home.heroTitlePre")}<br />{t("home.heroTitleMid")}{t("home.heroTitleMid") ? " " : ""}<span className="text-gradient">{t("home.heroTitleAccent")}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              {t("home.heroSubPre")}<b className="text-white">{t("home.heroSubBold")}</b>{t("home.heroSubPost")}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/explore" className="btn-primary px-7 py-3.5">{t("home.ctaExplore")}</Link>
              <Link href="/submit" className="btn-ghost px-7 py-3.5">{t("home.sellIdea")}</Link>
              <Link href="/hunter" className="btn-ghost px-7 py-3.5">{t("nav.hunter")}</Link>
            </div>
            <form
              className="glass-strong mt-5 flex max-w-xl items-center gap-2 rounded-full p-1.5 shadow-glow"
              onSubmit={(e) => { e.preventDefault(); router.push(q.trim() ? `/explore?q=${encodeURIComponent(q.trim())}` : "/explore"); }}
            >
              <span className="pl-3 text-slate-400" aria-hidden>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
              </span>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("home.searchPlaceholder")}
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-white placeholder:text-slate-500 outline-none sm:text-base" aria-label={t("home.searchAria")} />
              <button type="submit" className="btn-primary shrink-0 px-5 py-2.5 text-sm">{t("home.search")}</button>
            </form>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="font-semibold uppercase tracking-wider">{t("home.popular")}</span>
              {([["Gaming", "home.popGaming"], ["Finance", "home.popFinance"], ["Crazy Ideas", "home.popCrazy"]] as const).map(([qTerm, labelKey]) => (
                <Link key={qTerm} href={`/explore?q=${encodeURIComponent(qTerm)}`} className="chip hover:!border-accent/60">{t(labelKey)}</Link>
              ))}
              <Link href="/submit" className="ml-1 font-semibold text-accent underline-offset-4 transition hover:text-white hover:underline">{t("home.sealOwn")}</Link>
            </div>
          </div>
          <VaultArt />
        </div>
      </section>

      {/* ---------- FEATURED ---------- */}
      <section className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.22em] text-accent">{t("home.trendingEyebrow")}</p>
            <h2 className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">{t("home.trendingTitle")}</h2>
            <p className="mt-1.5 text-sm text-slate-400">
              {listingsError ? t("home.trendingError") : t("home.trendingSub")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ViewModeToggle value={view} onChange={setView} />
            <Link href="/explore" className="btn-ghost px-5 py-2.5 text-sm">{t("home.browseAll")}</Link>
          </div>
        </div>
        {listingsLoading ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label={t("home.trendingLoading")}>
            {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : view === "list" ? (
          <div className="mt-6"><IdeaList listings={featured} sort={featSort} level={featLevel} onSortColumn={onFeatSortColumn} /></div>
        ) : view === "grid-small" ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {featured.map((l) => <IdeaCard key={l.id} listing={l} compact />)}
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {featured.map((l) => <IdeaCard key={l.id} listing={l} />)}
          </div>
        )}
      </section>

      {/* ---------- CATEGORIES ---------- */}
      <section className="mt-16">
        <p className="text-xs font-bold uppercase tracking-[.22em] text-accent">{t("home.categoriesEyebrow")}</p>
        <h2 className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">{t("home.categoriesTitle")}</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {CATEGORIES.map((c, i) => {
            const art = categoryArt(i);
            return (
              <Link key={c} href={`/explore?cat=${i}`}
                className="group glass card-hover relative overflow-hidden rounded-2xl p-4">
                <div className="absolute -right-8 -top-10 h-24 w-24 rounded-full blur-2xl transition duration-500 group-hover:scale-150" style={{ background: art.glow, opacity: 0.35 }} />
                <span className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110"
                  style={{ background: `linear-gradient(135deg, ${art.from}33, ${art.to}33)`, color: art.to }}>
                  <CategoryIcon index={i} className="h-6 w-6" />
                </span>
                <span className="relative mt-3 block text-sm font-bold leading-snug text-slate-100">{categoryName(i, lang)}</span>
                <span className="relative mt-1 block text-xs font-semibold text-accent opacity-0 transition duration-300 group-hover:opacity-100">{t("home.categoryExplore")}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ---------- HOW IT WORKS + LAYERS ---------- */}
      <section className="mt-16 grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
        <div className="glass relative overflow-hidden rounded-[1.8rem] p-6 sm:p-8">
          <div className="grid-pattern absolute inset-0 opacity-60" />
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[.22em] text-accent">{t("home.howEyebrow")}</p>
            <h2 className="mt-1.5 text-2xl font-extrabold text-white">{t("home.howTitle")}</h2>
            <ol className="relative mt-8 space-y-7 before:absolute before:bottom-2 before:left-[21px] before:top-2 before:w-px before:bg-gradient-to-b before:from-accent before:via-violet2 before:to-rose2 before:opacity-50">
              {([
                ["home.step1Title", "home.step1Body"],
                ["home.step2Title", "home.step2Body"],
                ["home.step3Title", "home.step3Body"],
              ] as const).map(([titleKey, bodyKey], i) => (
                <li key={titleKey} className="relative flex gap-4 pl-1">
                  <span className="z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-violet2 text-base font-extrabold text-white shadow-glow">{i + 1}</span>
                  <div className="min-w-0 pt-1"><h3 className="font-bold text-white">{t(titleKey)}</h3><p className="mt-1 text-sm leading-relaxed text-slate-400">{t(bodyKey)}</p></div>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/submit" className="btn-primary px-6 py-3 text-sm">{t("home.sealYourIdea")}</Link>
              <Link href="/auctions" className="btn-ghost px-6 py-3 text-sm">{t("home.seeAuctions")}</Link>
            </div>
          </div>
        </div>

        <div className="glass-strong relative overflow-hidden rounded-[1.8rem] p-6 shadow-glow sm:p-8">
          <div className="dots-pattern absolute right-0 top-0 h-36 w-48 opacity-40 [mask-image:radial-gradient(closest-side,black,transparent)]" />
          <p className="relative text-xs font-bold uppercase tracking-[.22em] text-gold">{t("home.layersEyebrow")}</p>
          <h2 className="relative mt-1.5 text-2xl font-extrabold text-white">{t("home.layersTitle")}</h2>
          <div className="relative mt-6 space-y-3">
            {([
              ["home.level0", "home.level0What", t("home.free"), "border-white/10 bg-white/[.03]"],
              ["home.level1", "home.level1What", "≈ $0.10", "border-accent/40 bg-accent/10"],
              ["home.level2", "home.level2What", "$1 – $5", "border-violet2/40 bg-violet2/10"],
              ["home.level3", "home.level3What", t("home.sealedBidPrice"), "border-gold/40 bg-gold/10"],
            ] as const).map(([lvlKey, whatKey, price, cls]) => (
              <div key={lvlKey} className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 transition duration-300 hover:-translate-y-0.5 ${cls}`}>
                <span className="shrink-0 rounded-lg bg-ink/70 px-2.5 py-1 font-mono text-xs font-bold text-white">{t(lvlKey)}</span>
                <span className="min-w-0 flex-1 text-sm leading-snug text-slate-200">{t(whatKey)}</span>
                <span className="shrink-0 font-extrabold text-white">{price}</span>
              </div>
            ))}
          </div>
          <p className="relative mt-5 text-[13px] leading-relaxed text-slate-400">{t("home.layersNote")}</p>
        </div>
      </section>


      {/* ---------- WHY CREATORS / BUYERS ---------- */}
      <section className="mt-16">
        <p className="text-xs font-bold uppercase tracking-[.22em] text-accent">{t("home.whyEyebrow")}</p>
        <h2 className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">{t("home.whyTitle")}</h2>
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {([
            ["home.whyCreatorsTitle", ["home.whyCreators1", "home.whyCreators2", "home.whyCreators3"], "/submit", "home.sellIdea"],
            ["home.whyBuyersTitle", ["home.whyBuyers1", "home.whyBuyers2", "home.whyBuyers3"], "/hunter", "home.hunterCta"],
          ] as const).map(([titleKey, bullets, href, ctaKey]) => (
            <div key={titleKey} className="glass card-hover min-w-0 rounded-[1.8rem] p-6 sm:p-7">
              <h3 className="text-lg font-extrabold text-white">{t(titleKey)}</h3>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-300">
                {bullets.map((b) => (
                  <li key={b} className="flex gap-2.5">
                    <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-mint" />
                    <span className="min-w-0">{t(b)}</span>
                  </li>
                ))}
              </ul>
              <Link href={href} className="btn-ghost mt-5 px-5 py-2.5 text-sm">{t(ctaKey)}</Link>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- PRIVACY DIAGRAM ---------- */}
      <section className="mt-16">
        <p className="text-xs font-bold uppercase tracking-[.22em] text-accent">{t("home.privacyEyebrow")}</p>
        <h2 className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">{t("home.privacyTitle")}</h2>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-400">{t("home.privacySub")}</p>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {([
            ["home.privPublicTitle", "home.privPublicBody", "border-mint/40 bg-mint/[.07]", "text-mint"],
            ["home.privRestrictedTitle", "home.privRestrictedBody", "border-gold/40 bg-gold/[.07]", "text-gold"],
            ["home.privConfidentialTitle", "home.privConfidentialBody", "border-rose2/40 bg-rose2/[.07]", "text-rose2"],
          ] as const).map(([titleKey, bodyKey, cls, tone]) => (
            <div key={titleKey} className={`min-w-0 rounded-[1.6rem] border p-5 sm:p-6 ${cls}`}>
              <h3 className={`font-extrabold ${tone}`}>{t(titleKey)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{t(bodyKey)}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {([
            ["home.privOnchainTitle", "home.privOnchainBody"],
            ["home.privOffchainTitle", "home.privOffchainBody"],
          ] as const).map(([titleKey, bodyKey]) => (
            <div key={titleKey} className="glass min-w-0 rounded-[1.6rem] p-5 sm:p-6">
              <h3 className="font-mono text-sm font-extrabold uppercase tracking-widest text-white">{t(titleKey)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{t(bodyKey)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- LIVE STATS ---------- */}
      <section className="mt-16">
        <p className="text-xs font-bold uppercase tracking-[.22em] text-accent">{t("home.statsEyebrow")}</p>
        <h2 className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">{t("home.statsTitle")}</h2>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-400">{t("home.statsSub")}</p>
        <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(([v, k, sub]) => (
            <div key={k} className="glass rounded-2xl px-4 py-4 transition duration-300 hover:-translate-y-0.5 hover:border-accent/40">
              <dd className="text-3xl font-extrabold text-white">{v}</dd>
              <dt className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">{k}</dt>
              <p className="text-[11px] text-slate-500">{sub}</p>
            </div>
          ))}
        </dl>
      </section>

      {/* ---------- ROADMAP (PLANNED) ---------- */}
      <section className="mt-16">
        <p className="text-xs font-bold uppercase tracking-[.22em] text-accent">{t("home.roadmapEyebrow")}</p>
        <h2 className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">{t("home.roadmapTitle")}</h2>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-400">{t("home.roadmapSub")}</p>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {([
            ["home.roadmapDealRoomTitle", "home.roadmapDealRoomBody"],
            ["home.roadmapBountyTitle", "home.roadmapBountyBody"],
            ["home.roadmapJournalTitle", "home.roadmapJournalBody"],
          ] as const).map(([titleKey, bodyKey]) => (
            <div key={titleKey} className="glass min-w-0 rounded-[1.6rem] border-dashed p-5 sm:p-6">
              <span className="inline-flex rounded-full border border-amber-300/40 bg-amber-400/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-amber-300">
                {t("home.planned")}
              </span>
              <h3 className="mt-3 font-extrabold text-white">{t(titleKey)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{t(bodyKey)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- TRUST STRIP ---------- */}
      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label={t("home.trustAria")}>
        {([
          ["home.trust1Title", "home.trust1Body", "#6d7cff"],
          ["home.trust2Title", "home.trust2Body", "#2ee6a8"],
          ["home.trust3Title", "home.trust3Body", "#9b5cff"],
          ["home.trust4Title", "home.trust4Body", "#f5c451"],
        ] as const).map(([titleKey, bodyKey, c]) => (
          <div key={titleKey} className="glass card-hover flex gap-3.5 rounded-2xl p-4">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15" style={{ background: `${c}22`, color: c }}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6zM9 12l2 2 4-4" /></svg>
            </span>
            <div className="min-w-0"><h3 className="font-bold text-white">{t(titleKey)}</h3><p className="mt-1 text-[13px] leading-relaxed text-slate-400">{t(bodyKey)}</p></div>
          </div>
        ))}
      </section>

      {/* ---------- CTA ---------- */}
      <section className="relative mt-16 overflow-hidden rounded-[2rem] border border-violet2/30 bg-gradient-to-r from-accent/25 via-violet2/25 to-rose2/20 px-6 py-12 text-center shadow-glow sm:px-10">
        <div className="grid-pattern absolute inset-0" />
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-3xl font-extrabold text-white sm:text-4xl">{t("home.ctaTitlePre")}<br className="hidden sm:block" /> {t("home.ctaTitlePost")}</h2>
          <p className="mt-4 text-slate-200/90">{t("home.ctaBody")}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/submit" className="btn-primary px-7 py-3.5">{t("home.ctaSubmit")}</Link>
            <Link href="/explore" className="btn-ghost px-7 py-3.5">{t("home.ctaExplore")}</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
