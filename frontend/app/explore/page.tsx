"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CATEGORIES, categoryName } from "@/lib/categories";
import { demoById } from "@/lib/demoIdeas";
import type { Listing } from "@/lib/listing";
import { useListings } from "@/components/useListings";
import { useBookmarks } from "@/components/BookmarkButton";
import IdeaCard from "@/components/IdeaCard";
import IdeaList, { ViewModeToggle, type ListSortColumn, type ViewMode } from "@/components/IdeaList";
import { CategoryIcon, categoryArt } from "@/components/CategoryArt";
import { EmptyState, ErrorState, SkeletonCard } from "@/components/ui";
import { CONTRACTS_DEPLOYED } from "@/lib/contracts";
import { useLang } from "@/lib/i18n";

type SortKey = "newest" | "price-asc" | "price-desc" | "quality";
type LevelKey = "l1" | "l2" | "full";
type StatusKey = Listing["status"];

const trimNum = (v: string) => (v.includes(".") ? v.replace(/0+$/, "").replace(/\.$/, "") : v);

function ExploreInner() {
  const { lang, t } = useLang();
  const params = useSearchParams();
  const initialCat = params.get("cat");
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [cats, setCats] = useState<Set<number>>(() =>
    initialCat !== null && /^\d+$/.test(initialCat) && Number(initialCat) < CATEGORIES.length
      ? new Set([Number(initialCat)]) : new Set());
  const [statuses, setStatuses] = useState<Set<StatusKey>>(new Set());
  const [level, setLevel] = useState<LevelKey>("l2");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [onlyDemo, setOnlyDemo] = useState(false);
  const [dealTypes, setDealTypes] = useState<Set<NonNullable<Listing["dealType"]>>>(new Set());
  const [complexities, setComplexities] = useState<Set<NonNullable<Listing["complexity"]>>>(new Set());
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const bookmarks = useBookmarks();
  const [sort, setSort] = useState<SortKey>("newest");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setViewState] = useState<ViewMode>("grid-large");
  const [page, setPage] = useState(1);
  const PER_PAGE = 12;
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
  const onSortColumn = (col: ListSortColumn) => {
    if (col === "newest") { setSort("newest"); return; }
    if (col === "quality") { setSort("quality"); return; }
    if (level === col && sort === "price-asc") setSort("price-desc");
    else { setLevel(col); setSort("price-asc"); }
  };

  const { listings: all, count, loading, rpcError, refetch: refetchCount } = useListings(50);
  const unit = CONTRACTS_DEPLOYED ? "tBNB" : "USD";

  const catCounts = useMemo(() => {
    const m = new Map<number, number>();
    all.forEach((l) => m.set(l.categoryIndex, (m.get(l.categoryIndex) ?? 0) + 1));
    return m;
  }, [all]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const min = minPrice === "" ? null : Number(minPrice);
    const max = maxPrice === "" ? null : Number(maxPrice);
    const rows = all.filter((l) => {
      if (cats.size && !cats.has(l.categoryIndex)) return false;
      if (statuses.size && !statuses.has(l.status)) return false;
      if (onlyDemo && !l.isDemo) return false;
      if (onlyBookmarked && !bookmarks.has(l.id)) return false;
      // Listings without the field are excluded while that filter is on —
      // absence is never treated as a match.
      if (dealTypes.size && (!l.dealType || !dealTypes.has(l.dealType))) return false;
      if (complexities.size && (!l.complexity || !complexities.has(l.complexity))) return false;
      if (min !== null && Number.isFinite(min) && l.price[level] < min) return false;
      if (max !== null && Number.isFinite(max) && l.price[level] > max) return false;
      if (q) {
        const demo = l.isDemo ? demoById(l.id) : undefined;
        const hay = [
          demo?.title ?? "", l.hook, l.problem ?? "", categoryName(l.categoryIndex, lang),
          CATEGORIES[l.categoryIndex] ?? "", (l.keywords ?? []).join(" "),
          l.businessModel ?? "", l.targetMarket ?? "", `#${l.id}`, `idea ${l.id}`,
          l.sellerLabel, l.sellerAddress ?? "",
        ].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const by: Record<SortKey, (a: Listing, b: Listing) => number> = {
      "newest": (a, b) => (b.createdAt ?? b.id) - (a.createdAt ?? a.id) || b.id - a.id,
      "price-asc": (a, b) => a.price[level] - b.price[level],
      "price-desc": (a, b) => b.price[level] - a.price[level],
      "quality": (a, b) => (b.quality ?? -1) - (a.quality ?? -1),
    };
    return [...rows].sort(by[sort]);
  }, [all, query, cats, statuses, onlyDemo, onlyBookmarked, bookmarks, dealTypes, complexities, minPrice, maxPrice, level, sort, lang]);

  useEffect(() => { setPage(1); }, [query, cats, statuses, dealTypes, complexities, minPrice, maxPrice, onlyDemo, onlyBookmarked, sort, level, view]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const safePage = Math.min(page, pageCount);
  const paged = filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  const activeFilterCount =
    cats.size + statuses.size + dealTypes.size + complexities.size +
    (onlyDemo ? 1 : 0) + (onlyBookmarked ? 1 : 0) + (query.trim() ? 1 : 0) +
    (minPrice !== "" ? 1 : 0) + (maxPrice !== "" ? 1 : 0);

  // Horizontal rails — only from real fields, only while not filtering.
  const rails = useMemo(() => {
    const trending = all.filter((l) => l.quality !== null)
      .sort((a, b) => (b.quality ?? 0) - (a.quality ?? 0)).slice(0, 8);
    const recent = all.filter((l) => l.createdAt)
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, 8);
    const purchased = all.filter((l) => l.status === "sold")
      .sort((a, b) => (b.deals ?? 0) - (a.deals ?? 0) || b.id - a.id).slice(0, 8);
    return [
      { key: "trending", title: t("explore.railTrending"), sub: t("explore.railTrendingSub"), rows: trending },
      { key: "recent", title: t("explore.railRecent"), sub: t("explore.railRecentSub"), rows: recent },
      { key: "purchased", title: t("explore.railPurchased"), sub: t("explore.railPurchasedSub"), rows: purchased },
    ].filter((r) => r.rows.length > 0);
  }, [all, lang]);

  function clearAll() {
    setQuery(""); setCats(new Set()); setStatuses(new Set());
    setMinPrice(""); setMaxPrice(""); setOnlyDemo(false); setOnlyBookmarked(false);
    setDealTypes(new Set()); setComplexities(new Set()); setLevel("l2"); setSort("newest");
  }
  const toggle = <T,>(set: Set<T>, v: T, apply: (s: Set<T>) => void) => {
    const next = new Set(set);
    if (next.has(v)) next.delete(v); else next.add(v);
    apply(next);
  };

  const levelLabel = { l1: t("explore.levelL1"), l2: t("explore.levelL2"), full: t("explore.levelFull") } as const;
  const statusLabel = (st: StatusKey) => t(st === "sold" ? "explore.statusSold" : st === "active" ? "explore.statusActive" : "explore.statusInactive");

  const filterPanel = (
    <div className="space-y-6">
      <div>
        <h3 className="text-xs font-bold uppercase tracking-[.18em] text-slate-400">{t("explore.search")}</h3>
        <div className="relative mt-2.5">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden>
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
          </span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("explore.searchPlaceholder")}
            className="input !py-2.5 !pl-10 text-sm" aria-label={t("explore.searchAria")} />
          {query && (
            <button onClick={() => setQuery("")} aria-label={t("explore.clearSearch")}
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-xs text-slate-300 transition hover:bg-white/20 hover:text-white">✕</button>
          )}
        </div>
      </div>

      <fieldset>
        <legend className="text-xs font-bold uppercase tracking-[.18em] text-slate-400">{t("explore.category")}</legend>
        <div className="mt-2.5 max-h-72 space-y-1 overflow-y-auto pr-1">
          {CATEGORIES.map((c, i) => {
            const on = cats.has(i);
            const art = categoryArt(i);
            return (
              <label key={c} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-2 text-[13px] transition duration-200 ${on ? "border-accent/60 bg-accent/15 text-white" : "border-transparent text-slate-300 hover:border-white/10 hover:bg-white/[.04]"}`}>
                <input type="checkbox" checked={on} onChange={() => toggle(cats, i, setCats)} className="h-4 w-4 shrink-0 accent-[#6d7cff]" />
                <span style={{ color: art.to }}><CategoryIcon index={i} className="h-[18px] w-[18px]" /></span>
                <span className="min-w-0 flex-1 leading-snug">{categoryName(i, lang)}</span>
                <span className="shrink-0 rounded-full bg-white/[.07] px-1.5 py-0.5 font-mono text-[11px] text-slate-400">{catCounts.get(i) ?? 0}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-xs font-bold uppercase tracking-[.18em] text-slate-400">{t("explore.priceLevel")}</legend>
        <div className="mt-2.5 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={t("explore.priceLevelAria")}>
          {(Object.keys(levelLabel) as LevelKey[]).map((k) => (
            <button key={k} role="radio" aria-checked={level === k} onClick={() => setLevel(k)}
              className={`rounded-xl border px-2 py-2 text-xs font-bold transition duration-200 ${level === k ? "border-accent/70 bg-accent/20 text-white shadow-glow" : "border-white/10 bg-white/[.03] text-slate-300 hover:border-accent/40 hover:text-white"}`}>
              {k === "full" ? t("explore.levelFullShort") : k.toUpperCase()}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">{t("explore.levelPriceUnit", { level: levelLabel[level], unit })}</p>
        <div className="mt-2.5 flex items-center gap-2">
          <input value={minPrice} onChange={(e) => setMinPrice(e.target.value)} inputMode="decimal" placeholder={t("explore.min")}
            className="input !px-3 !py-2.5 text-sm" aria-label={t("explore.minPriceAria", { level: levelLabel[level], unit })} />
          <span className="text-slate-500">–</span>
          <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} inputMode="decimal" placeholder={t("explore.max")}
            className="input !px-3 !py-2.5 text-sm" aria-label={t("explore.maxPriceAria", { level: levelLabel[level], unit })} />
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(CONTRACTS_DEPLOYED
            ? [["≤ 0.005", "", "0.005"], ["≤ 0.02", "", "0.02"], ["≤ 0.1", "", "0.1"], [t("explore.anyPrice"), "", ""]]
            : [["≤ $2", "", "2"], ["≤ $5", "", "5"], [t("explore.anyPrice"), "", ""]] as const
          ).map(([label, mn, mx]) => (
            <button key={label} onClick={() => { setMinPrice(mn); setMaxPrice(mx); }}
              className={`chip !px-2.5 !py-1 ${maxPrice === mx && minPrice === mn ? "chip-on" : ""}`}>{label} {mx ? unit : ""}</button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-xs font-bold uppercase tracking-[.18em] text-slate-400">{t("explore.status")}</legend>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(["active", "sold", "inactive"] as StatusKey[]).map((s) => (
            <button key={s} onClick={() => toggle(statuses, s, setStatuses)} aria-pressed={statuses.has(s)}
              className={`chip ${statuses.has(s) ? "chip-on" : ""}`}>
              {statusLabel(s)}
            </button>
          ))}
          <button onClick={() => setOnlyDemo(!onlyDemo)} aria-pressed={onlyDemo}
            className={`chip ${onlyDemo ? "!border-amber-300/60 !bg-amber-400/15 !text-amber-200" : ""}`}>{t("explore.demoOnly")}</button>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-xs font-bold uppercase tracking-[.18em] text-slate-400">{t("explore.dealType")}</legend>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(["exclusive", "license", "auction"] as const).map((d) => (
            <button key={d} onClick={() => toggle(dealTypes, d, setDealTypes)} aria-pressed={dealTypes.has(d)}
              className={`chip ${dealTypes.has(d) ? "chip-on" : ""}`}>{t(`deal.${d}`)}</button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-xs font-bold uppercase tracking-[.18em] text-slate-400">{t("explore.complexity")}</legend>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(["Low", "Medium", "High"] as const).map((c) => (
            <button key={c} onClick={() => toggle(complexities, c, setComplexities)} aria-pressed={complexities.has(c)}
              className={`chip ${complexities.has(c) ? "chip-on" : ""}`}>{t(`complexity.${c.toLowerCase()}`)}</button>
          ))}
          <button onClick={() => setOnlyBookmarked(!onlyBookmarked)} aria-pressed={onlyBookmarked}
            className={`chip ${onlyBookmarked ? "!border-gold/60 !bg-gold/15 !text-gold" : ""}`}>{t("explore.bookmarkedOnly")}</button>
        </div>
      </fieldset>

      {activeFilterCount > 0 && (
        <button onClick={clearAll} className="btn-ghost w-full px-4 py-2.5 text-sm">
          {t("explore.clearAllFiltersCount", { count: activeFilterCount })}
        </button>
      )}
    </div>
  );

  return (
    <div>
      {/* header band */}
      <section className="relative overflow-hidden rounded-[1.8rem] border border-white/10 bg-gradient-to-br from-panel2/80 via-ink2 to-[#160f33] px-5 py-8 shadow-card sm:px-8">
        <div className="grid-pattern absolute inset-0" />
        <div className="absolute -right-20 -top-28 h-72 w-72 rounded-full bg-violet2/25 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[.22em] text-accent">{t("explore.eyebrow")}</p>
            <h1 className="mt-1.5 text-3xl font-extrabold text-white sm:text-4xl">{t("explore.title")}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
              {CONTRACTS_DEPLOYED
                ? loading
                  ? t("explore.headerLoading")
                  : rpcError
                    ? t("explore.headerRpcError")
                    : <>{t("explore.headerLiveA")} <b className="text-white">IdeaRegistry</b> {t("explore.headerLiveB", { count, word: t(count === 1 ? "explore.ideaSingular" : "explore.ideaPlural") })} <span className="font-bold text-amber-300">DEMO</span>{t("explore.headerLiveC")}</>
                : t("explore.headerNotDeployed")}
            </p>
          </div>
          <Link href="/submit" className="btn-primary shrink-0 px-5 py-3 text-sm">{t("explore.sealYourIdea")}</Link>
        </div>
      </section>

      {!loading && !rpcError && activeFilterCount === 0 && rails.map((rail) => (
        <section key={rail.key} className="mt-8 min-w-0" aria-label={rail.title}>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold text-white">{rail.title}</h2>
              <p className="mt-0.5 text-[13px] text-slate-400">{rail.sub}</p>
            </div>
          </div>
          <div className="mt-4 flex snap-x gap-4 overflow-x-auto pb-3 [-webkit-overflow-scrolling:touch]">
            {rail.rows.map((l) => (
              <div key={l.id} className="w-[280px] shrink-0 snap-start sm:w-[320px]">
                <IdeaCard listing={l} compact />
              </div>
            ))}
          </div>
        </section>
      ))}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* sidebar */}
        <aside className="glass sticky top-32 hidden rounded-3xl p-5 shadow-card lg:block" aria-label={t("explore.filtersAria")}>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-extrabold text-white">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-accent" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
              {t("explore.filters")}
            </h2>
            {activeFilterCount > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-extrabold text-white">{activeFilterCount}</span>}
          </div>
          {filterPanel}
        </aside>

        <section className="min-w-0" aria-label={t("explore.resultsAria")}>
          {/* toolbar */}
          <div className="glass flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3">
            <button onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}
              className="btn-ghost px-4 py-2 text-sm lg:hidden">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
              {t("explore.filters")}{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </button>
            <p className="text-sm text-slate-300" role="status">
              {loading ? t("explore.readingListings") : <><b className="text-white">{filtered.length}</b> {t("explore.ofTotal", { total: all.length, word: t(all.length === 1 ? "explore.ideaSingular" : "explore.ideaPlural") })}</>}
              {activeFilterCount > 0 && !loading && <button onClick={clearAll} className="ml-2 font-semibold text-accent underline-offset-4 hover:underline">{t("explore.clearFilters")}</button>}
            </p>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
              <ViewModeToggle value={view} onChange={setView} />
            <label className="flex items-center gap-2 text-sm text-slate-400">
              <span className="hidden sm:inline">{t("explore.sortBy")}</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label={t("explore.sortAria")}
                className="rounded-xl border border-white/10 bg-ink px-3 py-2 text-sm font-semibold text-white outline-none transition focus:border-accent/70">
                <option value="newest">{t("explore.sortNewest")}</option>
                <option value="price-asc">{t("explore.sortPriceAsc", { level: levelLabel[level] })}</option>
                <option value="price-desc">{t("explore.sortPriceDesc", { level: levelLabel[level] })}</option>
                <option value="quality">{t("explore.sortQuality")}</option>
              </select>
            </label>
            </div>
          </div>

          {/* active filter chips */}
          {activeFilterCount > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {query.trim() && <button className="chip chip-on" onClick={() => setQuery("")}>“{query.trim()}” ✕</button>}
              {[...cats].map((i) => (
                <button key={i} className="chip chip-on" onClick={() => toggle(cats, i, setCats)}>{categoryName(i, lang)} ✕</button>
              ))}
              {[...statuses].map((s) => (
                <button key={s} className="chip chip-on" onClick={() => toggle(statuses, s, setStatuses)}>{statusLabel(s)} ✕</button>
              ))}
              {(minPrice !== "" || maxPrice !== "") && (
                <button className="chip chip-on" onClick={() => { setMinPrice(""); setMaxPrice(""); }}>
                  {levelLabel[level]} {minPrice || "0"}–{maxPrice || "∞"} {unit} ✕
                </button>
              )}
              {onlyDemo && <button className="chip chip-on" onClick={() => setOnlyDemo(false)}>{t("explore.demoOnly")} ✕</button>}
              {[...dealTypes].map((d) => (
                <button key={d} className="chip chip-on" onClick={() => toggle(dealTypes, d, setDealTypes)}>{t(`deal.${d}`)} ✕</button>
              ))}
              {[...complexities].map((c) => (
                <button key={c} className="chip chip-on" onClick={() => toggle(complexities, c, setComplexities)}>{t(`complexity.${c.toLowerCase()}`)} ✕</button>
              ))}
              {onlyBookmarked && <button className="chip chip-on" onClick={() => setOnlyBookmarked(false)}>{t("explore.bookmarkedOnly")} ✕</button>}
            </div>
          )}

          {/* mobile filter drawer */}
          {filtersOpen && (
            <div className="glass anim-rise mt-4 rounded-3xl p-5 lg:hidden">{filterPanel}</div>
          )}

          {/* results */}
          <div className="mt-5 min-w-0">
            {loading ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label={t("explore.loadingListingsAria")}>
                {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
              </div>
            ) : rpcError ? (
              <ErrorState
                title={t("explore.rpcTitle")}
                body={t("explore.rpcBody")}
                action={<button onClick={() => refetchCount()} className="btn-primary px-5 py-2.5 text-sm">{t("explore.retryConnection")}</button>}
              />
            ) : all.length === 0 ? (
              <EmptyState
                title={t("explore.emptyVaultTitle")}
                body={t("explore.emptyVaultBody")}
                action={<Link href="/submit" className="btn-primary px-5 py-2.5 text-sm">{t("explore.sealFirstIdea")}</Link>}
              />
            ) : filtered.length === 0 ? (
              <EmptyState
                title={t("explore.noMatchTitle")}
                body={t("explore.noMatchBody")}
                action={<button onClick={clearAll} className="btn-primary px-5 py-2.5 text-sm">{t("explore.clearAllFilters")}</button>}
              />
            ) : view === "list" ? (
              <IdeaList listings={paged} sort={sort} level={level} onSortColumn={onSortColumn} />
            ) : view === "grid-small" ? (
              <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {paged.map((l) => <IdeaCard key={l.id} listing={l} compact />)}
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {paged.map((l) => <IdeaCard key={l.id} listing={l} />)}
              </div>
            )}
          </div>
          {!loading && !rpcError && filtered.length > PER_PAGE && (
            <nav className="mt-6 flex flex-wrap items-center justify-center gap-2" aria-label={t("explore.pageOf", { page: safePage, pages: pageCount })}>
              <button disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} className="btn-ghost px-4 py-2 text-sm">{t("explore.prev")}</button>
              {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                <button key={n} onClick={() => setPage(n)} aria-current={n === safePage ? "page" : undefined}
                  className={`chip font-mono ${n === safePage ? "chip-on" : ""}`}>{n}</button>
              ))}
              <button disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)} className="btn-ghost px-4 py-2 text-sm">{t("explore.next")}</button>
              <span className="w-full text-center text-xs text-slate-500 sm:w-auto">{t("explore.pageOf", { page: safePage, pages: pageCount })} · {t("explore.perPage", { count: PER_PAGE })}</span>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}

export default function Explore() {
  const { t } = useLang();
  return (
    <Suspense fallback={
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label={t("explore.loadingExploreAria")}>
        {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    }>
      <ExploreInner />
    </Suspense>
  );
}
