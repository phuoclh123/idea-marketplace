"use client";
import Link from "next/link";
import CategoryArt, { categoryArt } from "./CategoryArt";
import { DemoBadge, QualityRing, SellerAvatar, StatusBadge, shortAddr } from "./ui";
import type { Listing } from "@/lib/listing";
import { categoryName } from "@/lib/categories";
import { useLang } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import BookmarkButton from "./BookmarkButton";

export default function IdeaCard({ listing, compact = false }: { listing: Listing; compact?: boolean }) {
  const { lang, t } = useLang();
  const { fmt } = useCurrency();
  const art = categoryArt(listing.categoryIndex);
  return (
    <article className="group glass card-hover relative flex flex-col overflow-hidden rounded-3xl shadow-card">
      <Link href={`/idea/${listing.id}`} className="relative block" aria-label={t("card.viewAria", { id: listing.id })}>
        <CategoryArt index={listing.categoryIndex} seed={listing.id} className={compact ? "h-24 w-full" : "h-40 w-full"} />
        <div className="absolute inset-x-3 top-3 flex flex-wrap items-start gap-1.5">
          <span className="max-w-[62%] truncate rounded-full border border-white/20 bg-ink/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest backdrop-blur" style={{ color: art.to }}>
            {categoryName(listing.categoryIndex, lang)}
          </span>
          {listing.isDemo && <DemoBadge />}
          <span className="ml-auto"><StatusBadge status={listing.status} /></span>
        </div>
        <div className="absolute bottom-3 left-3 rounded-full bg-ink/70 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-200 backdrop-blur">
          {t("card.ideaLabel", { id: listing.id })}
        </div>
        {listing.quality !== null && (
          <div className="absolute -bottom-1 right-3 translate-y-1/3"><QualityRing score={listing.quality} /></div>
        )}
      </Link>

      <div className={`flex flex-1 flex-col ${compact ? "p-3.5 pt-3" : "p-5 pt-4"}`}>
        <div className="flex items-start gap-2">
          <Link href={`/idea/${listing.id}`} className="block min-w-0 flex-1">
            <p className={`${compact ? "line-clamp-2 min-h-[2.6rem] text-sm" : "line-clamp-3 min-h-[4.5rem]"} font-medium leading-relaxed text-slate-100 transition group-hover:text-white`}>
              {listing.hook}
            </p>
          </Link>
          <BookmarkButton id={listing.id} className={compact ? "!h-8 !w-8 text-base" : ""} />
        </div>

        {!compact && (
          <div className="mt-3 space-y-1.5 text-[13px] leading-relaxed">
            <p className="line-clamp-2 text-slate-400">
              <span className="font-bold text-slate-300">{t("card.problem")}: </span>
              {listing.problem ?? <span className="italic text-slate-500">{t("card.notProvided")}</span>}
            </p>
            {(listing.targetMarket || listing.businessModel) && (
              <p className="line-clamp-2 text-slate-400">
                {listing.targetMarket && (
                  <><span className="font-bold text-slate-300">{t("card.target")}: </span>{listing.targetMarket}</>
                )}
                {listing.targetMarket && listing.businessModel && <span className="text-slate-600"> · </span>}
                {listing.businessModel && (
                  <><span className="font-bold text-slate-300">{t("card.businessModel")}: </span>{listing.businessModel}</>
                )}
              </p>
            )}
          </div>
        )}

        {(listing.complexity || listing.mvpTime || listing.readiness || listing.dealType) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {listing.dealType && (
              <span className="rounded-full border border-violet2/40 bg-violet2/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-300">
                {t(`deal.${listing.dealType}`)}
              </span>
            )}
            {listing.complexity && (
              <span className="rounded-full border border-white/12 bg-white/[.04] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                {t("card.complexity")}: {t(`complexity.${listing.complexity.toLowerCase()}`)}
              </span>
            )}
            {listing.mvpTime && (
              <span className="rounded-full border border-white/12 bg-white/[.04] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                {t("card.mvp")}: {listing.mvpTime}
              </span>
            )}
            {!compact && listing.readiness && (
              <span className="max-w-full truncate rounded-full border border-mint/30 bg-mint/[.07] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-mint" title={listing.readiness}>
                {t("card.readiness")}: {listing.readiness}
              </span>
            )}
          </div>
        )}

        {listing.quality !== null ? (
          <div className="mt-3">
            <div className="flex justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>{t("card.qualityScore")}</span><span className="text-slate-300">{listing.quality}/100</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[.07]">
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${listing.quality}%`, background: `linear-gradient(90deg, ${art.from}, ${art.to})` }} />
            </div>
          </div>
        ) : (
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t("card.qualityNotScored")}</p>
        )}

        <div className="mt-4 flex min-w-0 items-center gap-2.5">
          <SellerAvatar label={listing.sellerAddress ?? listing.sellerLabel} size={32} />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold text-slate-100">{listing.sellerLabel}</p>
            <p className="truncate font-mono text-[11px] text-slate-500">
              {listing.sellerAddress ? shortAddr(listing.sellerAddress) : t("card.pseudonymous")}
              {listing.deals !== null && <span className="font-sans"> · {t(listing.deals === 1 ? "card.dealsOne" : "card.dealsOther", { count: listing.deals })}</span>}
            </p>
          </div>
          <span className="ml-auto shrink-0 rounded-full border border-mint/30 bg-mint/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-mint">{t("card.sealed")}</span>
        </div>

        <div className="mt-4 grid grid-cols-3 divide-x divide-white/[.07] rounded-2xl border border-white/[.08] bg-ink/50 py-2.5 text-center">
          {([[t("card.l1Title"), fmt(listing.price.l1)], [t("card.l2Preview"), fmt(listing.price.l2)], [t("card.reserve"), fmt(listing.price.full)]] as const).map(([k, v]) => (
            <div key={k} className="min-w-0 px-1">
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500">{k}</p>
              <p className="truncate text-[13px] font-extrabold tracking-tight text-white">{v}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex gap-2">
          <Link href={`/idea/${listing.id}`} className="btn-ghost flex-1 px-4 py-2.5 text-sm">{t("card.viewIdea")}</Link>
          <Link href={`/idea/${listing.id}#unlock`} className="btn-primary flex-1 px-4 py-2.5 text-sm">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 7.5-2" /></svg>
            {t("card.unlock")}
          </Link>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent opacity-0 transition duration-500 group-hover:opacity-100" />
    </article>
  );
}
