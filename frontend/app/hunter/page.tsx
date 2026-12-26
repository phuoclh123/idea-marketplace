"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { CATEGORIES, categoryName } from "@/lib/categories";
import { demoById } from "@/lib/demoIdeas";
import type { Listing } from "@/lib/listing";
import { useListings } from "@/components/useListings";
import IdeaCard from "@/components/IdeaCard";
import BookmarkButton from "@/components/BookmarkButton";
import { EmptyState, ErrorState, SkeletonCard } from "@/components/ui";
import { CONTRACTS_DEPLOYED } from "@/lib/contracts";
import { useLang } from "@/lib/i18n";

type Profile = {
  capital: string;
  category: string; // "" = any, else index
  skills: string;
  team: "" | "solo" | "small" | "large";
  market: string;
  businessModel: "" | "subscription" | "license" | "commission" | "marketplace" | "fee";
  maxWeeks: string; // "" = any
  risk: "" | "low" | "medium" | "high";
};
const EMPTY: Profile = {
  capital: "", category: "", skills: "", team: "", market: "",
  businessModel: "", maxWeeks: "", risk: "",
};

const BM_TERMS: Record<Exclude<Profile["businessModel"], "">, string[]> = {
  subscription: ["subscription", "saas", "monthly", "season pass"],
  license: ["license", "licensing", "sdk"],
  commission: ["commission", "revenue share", "rev share"],
  marketplace: ["marketplace", "platform"],
  fee: ["per ", "fee", "per-shipment", "per-title", "per-use"],
};

function mvpWeeks(mvpTime?: string): number | null {
  if (!mvpTime) return null;
  const nums = mvpTime.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (!nums.length) return null;
  const v = Math.max(...nums);
  if (/month/i.test(mvpTime)) return v * 4.33;
  if (/year/i.test(mvpTime)) return v * 52;
  return v;
}
const tokens = (s: string) =>
  s.toLowerCase().split(/[,;/]|\s+and\s+/).map((x) => x.trim()).filter((x) => x.length >= 3);

type Part = { key: string; score: number; possible: number };
type Ranked = { listing: Listing; score: number; reasons: string[]; mismatches: string[]; missing: string[]; parts: Part[] };

export default function Hunter() {
  const { lang, t } = useLang();
  const [p, setP] = useState<Profile>(EMPTY);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const { listings, loading, rpcError, refetch } = useListings(50);
  const unit = CONTRACTS_DEPLOYED ? "cUSDC (V3) / tBNB (V2)" : "USD";
  const set = (patch: Partial<Profile>) => setP((prev) => ({ ...prev, ...patch }));

  const hasInput = Boolean(
    p.capital.trim() || p.category !== "" || p.skills.trim() || p.team ||
    p.market.trim() || p.businessModel || p.maxWeeks || p.risk,
  );

  const ranked: Ranked[] = useMemo(() => {
    if (!hasInput) return [];
    const capital = p.capital.trim() === "" ? null : Number(p.capital);
    const wanted = [...tokens(p.skills), ...tokens(p.market)];
    const maxWeeks = p.maxWeeks === "" ? null : Number(p.maxWeeks);

    const scoreOne = (l: Listing): Ranked => {
      let score = 0;
      let possible = 0;
      const reasons: string[] = [];
      const parts: Part[] = [];
      let mark = 0; const snap = (key: string, poss: number) => { parts.push({ key, score: score - mark, possible: poss }); mark = score; };
      const missing: string[] = [];
      const demo = l.isDemo ? demoById(l.id) : undefined;
      const hay = [
        demo?.title ?? "", l.hook, l.problem ?? "", (l.keywords ?? []).join(" "),
        l.businessModel ?? "", l.targetMarket ?? "", demo?.feasibility.skills ?? "",
      ].join(" ").toLowerCase();

      // Category / industry (25)
      if (p.category !== "") {
        possible += 25;
        if (l.categoryIndex === Number(p.category)) {
          score += 25;
          reasons.push(t("hunter.reasonCategory"));
        }
      }
      if (p.category !== "") snap("hunter.bdMarket", 25);
      // Skills + market keyword overlap (25)
      if (wanted.length) {
        possible += 25;
        if (!l.keywords?.length && !l.problem && !l.businessModel && !l.targetMarket) {
          missing.push(t("hunter.missKeywords"));
        } else {
          const hits = [...new Set(wanted.filter((w) => hay.includes(w)))];
          if (hits.length) {
            score += Math.min(25, hits.length * 9);
            reasons.push(t("hunter.reasonKeywords", { words: hits.slice(0, 4).join(", ") }));
          }
        }
      }
      if (wanted.length) snap("hunter.bdSkills", 25);
      // Complexity vs risk tolerance + team size (20)
      if (p.risk || p.team) {
        possible += 20;
        if (!l.complexity) {
          missing.push(t("hunter.missComplexity"));
        } else {
          const rank = { Low: 1, Medium: 2, High: 3 }[l.complexity];
          const riskCap = p.risk === "low" ? 1 : p.risk === "medium" ? 2 : 3;
          const teamCap = p.team === "solo" ? 2 : p.team === "small" ? 3 : 3;
          const cap = Math.min(p.risk ? riskCap : 3, p.team ? teamCap : 3);
          if (rank <= cap) {
            score += rank === cap ? 16 : 20;
            reasons.push(
              t("hunter.reasonComplexity", { complexity: t(`complexity.${l.complexity.toLowerCase()}`) }),
            );
          } else if (rank === cap + 1) {
            score += 6;
          }
        }
      }
      if (p.risk || p.team) snap("hunter.bdFit", 20);
      // MVP timeline (15)
      if (maxWeeks !== null) {
        possible += 15;
        const weeks = mvpWeeks(l.mvpTime);
        if (weeks === null) {
          missing.push(t("hunter.missMvp"));
        } else if (weeks <= maxWeeks) {
          score += 15;
          reasons.push(t("hunter.reasonMvp", { mvp: l.mvpTime ?? "" }));
        } else if (weeks <= maxWeeks * 1.5) {
          score += 6;
        }
      }
      if (maxWeeks !== null) snap("hunter.bdTimeline", 15);
      // Business model (15)
      if (p.businessModel) {
        possible += 15;
        if (!l.businessModel) {
          missing.push(t("hunter.missBusiness"));
        } else {
          const bm = l.businessModel.toLowerCase();
          const term = BM_TERMS[p.businessModel].find((x) => bm.includes(x));
          if (term) {
            score += 15;
            reasons.push(t("hunter.reasonBusiness", { model: term.trim() }));
          }
        }
      }
      if (p.businessModel) snap("hunter.bdModel", 15);
      // Capital vs full price (20) — over-capital is stated, not hidden.
      if (capital !== null && Number.isFinite(capital) && capital > 0) {
        possible += 20;
        if (l.price.full <= capital) {
          score += 20;
          reasons.push(t("hunter.reasonPrice", { price: l.price.full, capital, unit: l.version === "v3" ? "cUSDC" : "tBNB" }));
        } else {
          reasons.push(t("hunter.reasonOverCapital", { price: l.price.full, capital, unit: l.version === "v3" ? "cUSDC" : "tBNB" }));
        }
      }
      if (capital !== null && Number.isFinite(capital) && capital > 0) snap("hunter.bdCapital", 20);
      if (!l.targetMarket && p.market.trim()) missing.push(t("hunter.missTarget"));

      const mismatches: string[] = [];
      if (capital !== null && Number.isFinite(capital) && capital > 0 && l.price.full > capital) mismatches.push(t("hunter.mismatchCapital"));
      const weeks2 = mvpWeeks(l.mvpTime);
      if (maxWeeks !== null && weeks2 !== null && weeks2 > maxWeeks) mismatches.push(t("hunter.mismatchTimeline"));
      if (l.complexity === "High" && (p.risk === "low" || p.team === "solo")) mismatches.push(t("hunter.mismatchComplexity"));
      if (!mismatches.length) mismatches.push(missing.length ? t("hunter.mismatchNoData") : t("hunter.mismatchNone"));
      return {
        listing: l,
        mismatches,
        score: possible ? Math.round((score / possible) * 100) : 0,
        reasons,
        missing: [...new Set(missing)],
        parts,
      };
    };

    return listings
      .map(scoreOne)
      .sort((a, b) => b.score - a.score || (b.listing.publicScore ?? -1) - (a.listing.publicScore ?? -1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings, p, hasInput, lang]);

  const labelCls = "text-xs font-bold uppercase tracking-[.16em] text-slate-400";
  const selectCls =
    "input mt-2 appearance-none [&>option]:bg-ink";

  return (
    <div>
      <section className="relative overflow-hidden rounded-2xl border border-[#273247] bg-[#111827] px-5 py-8 shadow-card sm:px-8">
        <div className="grid-pattern absolute inset-0" />
        <div className="absolute -right-20 -top-28 h-72 w-72 rounded-full bg-accent/25 blur-3xl" />
        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[.22em] text-accent">{t("hunter.eyebrow")}</p>
          <h1 className="mt-1.5 text-3xl font-extrabold text-white sm:text-4xl">{t("hunter.title")}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">{t("hunter.sub")}</p>
          {!CONTRACTS_DEPLOYED && (
            <p className="mt-2 max-w-2xl text-[13px] font-semibold text-amber-300">{t("hunter.demoFallback")}</p>
          )}
        </div>
      </section>

      <div className="mt-6 grid items-start gap-6 [&>*]:min-w-0 lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* ------- profile form ------- */}
        <aside className="glass rounded-2xl p-5 shadow-card lg:sticky lg:top-32" aria-label={t("hunter.formTitle")}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-extrabold text-white">{t("hunter.formTitle")}</h2>
            {hasInput && (
              <button onClick={() => setP(EMPTY)} className="text-[13px] font-semibold text-accent underline-offset-4 hover:underline">
                {t("hunter.reset")}
              </button>
            )}
          </div>
          <div className="mt-5 space-y-5">
            <label className="block">
              <span className={labelCls}>{t("hunter.capital", { unit })}</span>
              <input
                value={p.capital}
                onChange={(e) => set({ capital: e.target.value })}
                inputMode="decimal"
                placeholder={CONTRACTS_DEPLOYED ? "0.5" : "1000"}
                className="input mt-2"
              />
              <span className="mt-1 block text-[12.5px] text-slate-500">{t("hunter.capitalHint")}</span>
            </label>
            <label className="block">
              <span className={labelCls}>{t("hunter.industry")}</span>
              <select value={p.category} onChange={(e) => set({ category: e.target.value })} className={selectCls}>
                <option value="">{t("hunter.anyCategory")}</option>
                {CATEGORIES.map((c, i) => (
                  <option key={c} value={i}>{categoryName(i, lang)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={labelCls}>{t("hunter.skills")}</span>
              <input value={p.skills} onChange={(e) => set({ skills: e.target.value })} className="input mt-2" />
              <span className="mt-1 block text-[12.5px] text-slate-500">{t("hunter.skillsHint")}</span>
            </label>
            <label className="block">
              <span className={labelCls}>{t("hunter.market")}</span>
              <input value={p.market} onChange={(e) => set({ market: e.target.value })} className="input mt-2" />
              <span className="mt-1 block text-[12.5px] text-slate-500">{t("hunter.marketHint")}</span>
            </label>
            <label className="block">
              <span className={labelCls}>{t("hunter.team")}</span>
              <select value={p.team} onChange={(e) => set({ team: e.target.value as Profile["team"] })} className={selectCls}>
                <option value="">{t("hunter.teamAny")}</option>
                <option value="solo">{t("hunter.teamSolo")}</option>
                <option value="small">{t("hunter.teamSmall")}</option>
                <option value="large">{t("hunter.teamLarge")}</option>
              </select>
            </label>
            <label className="block">
              <span className={labelCls}>{t("hunter.businessModel")}</span>
              <select
                value={p.businessModel}
                onChange={(e) => set({ businessModel: e.target.value as Profile["businessModel"] })}
                className={selectCls}
              >
                <option value="">{t("hunter.bmAny")}</option>
                <option value="subscription">{t("hunter.bmSubscription")}</option>
                <option value="license">{t("hunter.bmLicense")}</option>
                <option value="commission">{t("hunter.bmCommission")}</option>
                <option value="marketplace">{t("hunter.bmMarketplace")}</option>
                <option value="fee">{t("hunter.bmFee")}</option>
              </select>
            </label>
            <label className="block">
              <span className={labelCls}>{t("hunter.time")}</span>
              <select value={p.maxWeeks} onChange={(e) => set({ maxWeeks: e.target.value })} className={selectCls}>
                <option value="">{t("hunter.timeAny")}</option>
                {[8, 13, 26, 52].map((w) => (
                  <option key={w} value={w}>{t("hunter.timeWeeks", { weeks: w })}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={labelCls}>{t("hunter.risk")}</span>
              <select value={p.risk} onChange={(e) => set({ risk: e.target.value as Profile["risk"] })} className={selectCls}>
                <option value="">{t("hunter.riskAny")}</option>
                <option value="low">{t("hunter.riskLow")}</option>
                <option value="medium">{t("hunter.riskMedium")}</option>
                <option value="high">{t("hunter.riskHigh")}</option>
              </select>
            </label>
          </div>
          <p className="mt-5 rounded-2xl border border-white/[.08] bg-ink/50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-slate-400">
            {t("hunter.estimateNote")}
          </p>
          <p className="mt-3 rounded-2xl border border-amber-300/25 bg-amber-400/[.06] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-amber-200/90">
            {t("hunter.disclaimer")}
          </p>
        </aside>

        {/* ------- results ------- */}
        <section className="min-w-0" aria-label={t("hunter.resultsTitle")}>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-xl font-extrabold text-white">{t("hunter.resultsTitle")}</h2>
            {hasInput && !loading && !rpcError && (
              <p className="text-sm text-slate-400" role="status">{t("hunter.resultsCount", { count: ranked.length })}</p>
            )}
          </div>
          <div className="mt-4">
            {loading ? (
              <div className="grid gap-5 sm:grid-cols-2" aria-label={t("hunter.loading")}>
                {Array.from({ length: 4 }).map((_, i) => (
                  <SkeletonCard key={i} />
                ))}
              </div>
            ) : rpcError ? (
              <ErrorState
                title={t("hunter.errorTitle")}
                body={t("hunter.errorBody")}
                action={
                  <button onClick={() => refetch()} className="btn-primary px-5 py-2.5 text-sm">
                    {t("seller.retry")}
                  </button>
                }
              />
            ) : !hasInput ? (
              <EmptyState title={t("hunter.noInputTitle")} body={t("hunter.noInputBody")} />
            ) : (
              <>
              {compareIds.length >= 2 && (
                <section className="glass mb-5 overflow-x-auto rounded-2xl p-5" aria-label={t("hunter.compareTitle")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-extrabold text-white">{t("hunter.compareTitle")}</h3>
                    <button onClick={() => setCompareIds([])} className="text-[13px] font-semibold text-accent underline-offset-4 hover:underline">{t("hunter.compareClear")}</button>
                  </div>
                  <table className="mt-3 w-full text-left text-[13px] sm:min-w-[520px]">
                    <thead><tr className="border-b border-white/10 text-slate-400">
                      <th className="py-2 pr-3 font-semibold">{t("hunter.breakdown")}</th>
                      {compareIds.map((id) => <th key={id} className="py-2 pr-3 font-extrabold text-white">#{id}</th>)}
                    </tr></thead>
                    <tbody className="text-slate-300">
                      <tr className="border-b border-white/[.06]"><td className="py-2 pr-3">{t("hunter.matchScore")}</td>
                        {compareIds.map((id) => <td key={id} className="py-2 pr-3 font-mono font-bold text-white">{ranked.find((r) => r.listing.id === id)?.score ?? "—"}/100</td>)}</tr>
                      <tr className="border-b border-white/[.06]"><td className="py-2 pr-3">{t("card.reserve")}</td>
                        {compareIds.map((id) => { const l = ranked.find((r) => r.listing.id === id)?.listing; return <td key={id} className="py-2 pr-3 font-mono">{l ? `${l.price.full} ${l.version === "v3" ? "cUSDC" : "tBNB"}` : "—"}</td>; })}</tr>
                      <tr className="border-b border-white/[.06]"><td className="py-2 pr-3">{t("explore.complexity")}</td>
                        {compareIds.map((id) => { const l = ranked.find((r) => r.listing.id === id)?.listing; return <td key={id} className="py-2 pr-3">{l?.complexity ? t(`complexity.${l.complexity.toLowerCase()}`) : t("hunter.bdNoData")}</td>; })}</tr>
                      <tr><td className="py-2 pr-3">{t("hunter.bdTimeline")}</td>
                        {compareIds.map((id) => { const l = ranked.find((r) => r.listing.id === id)?.listing; return <td key={id} className="py-2 pr-3">{l?.mvpTime ?? t("hunter.bdNoData")}</td>; })}</tr>
                    </tbody>
                  </table>
                  <p className="mt-2 text-[12.5px] text-slate-500">{t("hunter.disclaimer")}</p>
                </section>
              )}
              {compareIds.length === 1 && <p className="mb-4 text-[13px] text-slate-400">{t("hunter.compareHint")}</p>}
              <ol className="space-y-5">
                {ranked.map((r, i) => (
                  <li key={r.listing.id} className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                    <IdeaCard listing={r.listing} />
                    <div className="glass min-w-0 rounded-2xl p-5">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-mono text-sm font-extrabold text-slate-400">#{i + 1}</p>
                        <p className="rounded-full border border-accent/50 bg-accent/15 px-3 py-1 text-sm font-extrabold text-white">
                          {t("hunter.matchScore")} {r.score}/100
                        </p>
                      </div>
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/[.07]">
                        <div
                          className="h-full rounded-full bg-accent transition-all duration-700"
                          style={{ width: `${r.score}%` }}
                        />
                      </div>
                      <h3 className="mt-4 text-xs font-bold uppercase tracking-[.16em] text-slate-400">
                        {t("hunter.whyMatch")}
                      </h3>
                      {r.reasons.length ? (
                        <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-slate-300">
                          {r.reasons.map((reason) => (
                            <li key={reason} className="flex gap-2">
                              <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-mint" />
                              <span className="min-w-0">{reason}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-[13px] text-slate-500">{t("hunter.noReasons")}</p>
                      )}
                      {r.missing.length > 0 && (
                        <p className="mt-3 rounded-2xl border border-amber-300/25 bg-amber-400/[.06] px-3 py-2 text-[12.5px] leading-relaxed text-amber-200/90">
                          {t("hunter.missingData", { fields: r.missing.join(", ") })}
                        </p>
                      )}
                      <h3 className="mt-4 text-xs font-bold uppercase tracking-[.16em] text-slate-400">{t("hunter.mismatches")}</h3>
                      <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-slate-300">
                        {r.mismatches.map((m) => (
                          <li key={m} className="flex gap-2"><span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" /><span className="min-w-0">{m}</span></li>
                        ))}
                      </ul>
                      <h3 className="mt-4 text-xs font-bold uppercase tracking-[.16em] text-slate-400">{t("hunter.breakdown")}</h3>
                      <dl className="mt-2 space-y-1.5">
                        {r.parts.map((part) => (
                          <div key={part.key} className="flex items-center gap-2 text-[12.5px]">
                            <dt className="w-28 shrink-0 text-slate-400">{t(part.key)}</dt>
                            <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/[.07]">
                              <span className="block h-full rounded-full bg-accent" style={{ width: `${part.possible ? Math.round((part.score / part.possible) * 100) : 0}%` }} />
                            </span>
                            <dd className="w-12 shrink-0 text-right font-mono font-bold text-slate-200">{part.score}/{part.possible}</dd>
                          </div>
                        ))}
                      </dl>
                      <div className="mt-4 flex items-center gap-2">
                        <BookmarkButton id={r.listing.id} />
                        <span className="text-[13px] font-semibold text-slate-300">{t("hunter.watchlist")}</span>
                        <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-slate-300">
                          <input type="checkbox" className="h-4 w-4 accent-[#6d7cff]"
                            checked={compareIds.includes(r.listing.id)}
                            disabled={!compareIds.includes(r.listing.id) && compareIds.length >= 3}
                            onChange={(e) => setCompareIds(e.target.checked ? [...compareIds, r.listing.id] : compareIds.filter((x) => x !== r.listing.id))} />
                          {t("hunter.compare")}
                        </label>
                      </div>
                      <Link href={`/idea/${r.listing.id}`} className="btn-ghost mt-4 w-full px-4 py-2.5 text-sm">
                        {t("card.viewIdea")} #{r.listing.id}
                      </Link>
                    </div>
                  </li>
                ))}
              </ol>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
