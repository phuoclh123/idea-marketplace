"use client";
import Link from "next/link";
import CategoryArt from "./CategoryArt";
import { DemoBadge, SellerAvatar, StatusBadge, shortAddr } from "./ui";
import { formatListingPrice, listingHref, type Listing } from "@/lib/listing";
import { useLang } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import BookmarkButton from "./BookmarkButton";

/**
 * Flat-token idea card: bg #141B2B, border #273247 (hover #344158, lift 2px),
 * radius 16. Image carries at most one small DEMO badge; category/status (and
 * deal type when present) live in the content badge row — max 3 badges total.
 * Pricing + actions are pinned with mt-auto so cards share one height per row.
 */
export default function IdeaCard({ listing, compact = false }: { listing: Listing; compact?: boolean }) {
  const { t } = useLang();
  const { fmt } = useCurrency();

  const meta = [
    listing.version === "v3" ? `#V3-${listing.id} · cUSDC testnet` : `#${listing.id}`,
    listing.complexity
      ? `${t("card.complexity")}: ${t(`complexity.${listing.complexity.toLowerCase()}`)}`
      : null,
    listing.mvpTime ? `${t("card.mvp")}: ${listing.mvpTime}` : null,
    listing.readiness ? `${t("card.readiness")}: ${listing.readiness}` : null,
  ].filter(Boolean) as string[];

  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[#273247] bg-[#141B2B] transition duration-200 hover:-translate-y-0.5 hover:border-[#344158]">
      <Link
        href={listingHref(listing)}
        className="relative block shrink-0"
        aria-label={t("card.viewAria", { id: listing.id })}
      >
        <CategoryArt
          index={listing.categoryIndex}
          seed={listing.id}
          small={compact}
          isDemo={listing.isDemo}
          className={compact ? "h-28 w-full" : "h-[160px] w-full"}
        />
        {!compact && listing.isDemo && (
          <span className="absolute right-3 top-3">
            <DemoBadge />
          </span>
        )}
      </Link>

      <div className={`flex min-w-0 flex-1 flex-col ${compact ? "p-4" : "p-5"}`}>
        {/* badge row: status + deal type (category already on the thumbnail) */}
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="shrink-0">
            <StatusBadge status={listing.status} />
          </span>
          {listing.version === "v3" && (
            <span className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[12.5px] font-semibold uppercase tracking-wider text-emerald-300">V3 · cUSDC</span>
          )}
          {!compact && listing.dealType && (
            <span className="shrink-0 rounded-full border border-[#7C5CFF]/40 bg-[#7C5CFF]/10 px-2 py-0.5 text-[12.5px] font-semibold uppercase tracking-wider text-[#B7A6FF]">
              {t(`deal.${listing.dealType}`)}
            </span>
          )}
          <BookmarkButton id={listing.version === "v3" ? 100000 + listing.id : listing.id} className="ml-auto !h-8 !w-8 shrink-0 !border-[#273247] text-base" />
        </div>

        <Link href={listingHref(listing)} className="mt-3 block min-w-0">
          <h3
            className={
              compact
                ? "line-clamp-2 min-h-[42px] text-[15px] font-semibold leading-snug text-white"
                : "line-clamp-2 min-h-[52px] text-[19px] font-semibold leading-snug text-white"
            }
            title={listing.hook}
          >
            {listing.hook}
          </h3>
        </Link>

        <p
          className={
            compact
              ? "mt-1.5 line-clamp-2 min-h-[40px] text-[13px] leading-5 text-[#A5B1C2]"
              : "mt-2 line-clamp-3 min-h-[63px] text-sm leading-relaxed text-[#A5B1C2]"
          }
        >
          {listing.problem ?? <span className="italic text-[#7E8CA3]">{t("card.notProvided")}</span>}
        </p>

        {/* publicScore: small violet progress bar + x/100, explicit when unscored */}
        <div className={compact ? "mt-3" : "mt-4"}>
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-medium text-[#7E8CA3]">{t("card.publicScore")}</span>
            {listing.publicScore !== null ? (
              <span className="shrink-0 font-semibold text-white">
                {listing.publicScore}
                <span className="font-normal text-[#7E8CA3]">/100</span>
              </span>
            ) : (
              <span className="min-w-0 truncate text-right font-medium text-[#7E8CA3]" title={t("card.publicScoreNA")}>
                {t("card.publicScoreNA")}
              </span>
            )}
          </div>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#232E47]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={listing.publicScore ?? undefined}
            aria-label={t("card.publicScore")}
          >
            {listing.publicScore !== null && (
              <div
                className="h-full rounded-full bg-[#7C5CFF]"
                style={{ width: `${Math.max(0, Math.min(100, listing.publicScore))}%` }}
              />
            )}
          </div>
        </div>

        {/* metadata: one small line, no long badges */}
        <p className="mt-3 truncate text-xs text-[#7E8CA3]" title={meta.join(" · ")}>
          {meta.join(" · ")}
        </p>

        {/* seller */}
        <div className="mt-3 flex min-w-0 items-center gap-2.5">
          <SellerAvatar label={listing.sellerAddress ?? listing.sellerLabel} size={compact ? 26 : 30} />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-medium text-white">{listing.sellerLabel}</p>
            <p className="truncate text-xs text-[#7E8CA3]">
              <span className="font-mono">
                {listing.sellerAddress ? shortAddr(listing.sellerAddress) : t("card.pseudonymous")}
              </span>
              {listing.deals !== null && (
                <> · {t(listing.deals === 1 ? "card.dealsOne" : "card.dealsOther", { count: listing.deals })}</>
              )}
            </p>
          </div>
        </div>

        {/* pricing + actions pinned to the card foot */}
        <div className="mt-auto pt-4">
          <div className="grid grid-cols-2 gap-3 border-t border-[#273247] pt-3.5">
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-medium uppercase tracking-wider text-[#7E8CA3]">
                {t("card.preview")}
              </p>
              <p className={`truncate font-semibold text-white ${compact ? "text-sm" : "text-base"}`}>
                {formatListingPrice(listing, listing.price.l2, fmt)}
              </p>
            </div>
            <div className="min-w-0 text-right">
              <p
                className="truncate text-[12.5px] font-medium uppercase tracking-wider text-[#7E8CA3]"
                title={t("card.reserve")}
              >
                {t("card.fullAccess")}
              </p>
              <p className={`truncate font-semibold text-white ${compact ? "text-sm" : "text-base"}`}>
                {formatListingPrice(listing, listing.price.full, fmt)}
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex gap-2">
            <Link
              href={listingHref(listing)}
              className="flex h-10 min-w-0 flex-1 items-center justify-center rounded-2xl border border-[#344158] px-3 text-sm font-semibold text-white transition duration-200 hover:border-[#46587A] hover:bg-[#1A2338]"
            >
              <span className="truncate">{t("card.viewIdea")}</span>
            </Link>
            <Link
              href={`${listingHref(listing)}#unlock`}
              className="flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#7C5CFF] px-3 text-sm font-semibold text-white transition duration-200 hover:bg-[#8B6CFF]"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden
              >
                <rect x="5" y="11" width="14" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 7.5-2" />
              </svg>
              <span className="truncate">{t("card.unlock")}</span>
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
