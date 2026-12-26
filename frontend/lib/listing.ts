import { CATEGORIES } from "./categories";
import type { DemoIdea } from "./demoIdeas";
import { scoreListing } from "./scoring";
import type { PublicMetadata } from "./publicMetadata";

/** Normalised view-model shared by Home / Explore / Detail related rail.
 *  Prices are display labels + numeric values (tBNB on-chain, USD for demo seed
 *  when contracts are not deployed) so filters/sort work on real numbers only. */
export type Listing = {
  id: number;
  /** Registry generation: v2 tBNB IdeaRegistry or v3 cUSDC IdeaMarketplaceV3. */
  version?: "v2" | "v3";
  categoryIndex: number;
  hook: string;
  isDemo: boolean;
  /** Deterministic public-data score (lib/scoring.ts), computed from public
   *  L1 fields only. Null = not enough public data. Never stored, never
   *  self-declared, not an AI/quality appraisal. */
  publicScore: number | null;
  sellerLabel: string;
  sellerAddress?: string;
  /** On-chain hook commitment, when read from a registry. Used only to
   *  collapse exact duplicate re-listings on storefront surfaces. */
  hookHash?: string;
  deals: number | null;
  status: "active" | "sold" | "inactive";
  createdAt?: number; // unix seconds, on-chain only
  // Optional public seller/demo fields. Absent on plain on-chain listings,
  // which expose only category/prices/seller — scoring treats absence as
  // missing data, never as a zero.
  problem?: string;
  targetMarket?: string;
  businessModel?: string;
  keywords?: string[];
  dealType?: "exclusive" | "license" | "auction";
  readiness?: string;
  complexity?: "Low" | "Medium" | "High";
  mvpTime?: string;
  /** Seller-opted-in public Level-1 metadata (verified hash), when present. */
  publicMetadata?: PublicMetadata;
  title?: string;
  price: { l1: number; l2: number; full: number };
  priceLabel: { l1: string; l2: string; full: string };
};

export const categoryName = (i: number) => CATEGORIES[i] ?? "Idea";

export function demoToListing(d: DemoIdea): Listing {
  const base: Listing = {
    id: d.id,
    categoryIndex: d.categoryIndex,
    hook: d.hook,
    isDemo: true,
    publicScore: null,
    sellerLabel: d.seller,
    deals: d.deals,
    status: "active",
    problem: d.problem,
    targetMarket: d.targetMarket,
    businessModel: d.businessModel,
    keywords: d.keywords,
    dealType: d.dealType,
    readiness: d.readiness,
    complexity: d.feasibility.complexity,
    mvpTime: d.feasibility.mvpTime,
    price: { l1: 0.1, l2: d.level2Usd, full: d.reserveUsd },
    priceLabel: { l1: "≈$0.10", l2: `$${d.level2Usd}`, full: `$${d.reserveUsd.toLocaleString()}` },
  };
  return { ...base, publicScore: scoreListing(base).overall };
}

/** Merge verified opt-in public metadata into a plain on-chain listing and
 *  recompute the deterministic public-data score from those public fields. */
export function applyPublicMetadata(base: Listing, meta: PublicMetadata): Listing {
  const dealType = meta.commercialRights === "exclusive" || meta.commercialRights === "license" || meta.commercialRights === "auction"
    ? meta.commercialRights : undefined;
  const merged: Listing = {
    ...base,
    publicMetadata: meta,
    title: meta.title || undefined,
    hook: meta.hook || base.hook,
    problem: meta.problem || undefined,
    targetMarket: meta.targetUsers || undefined,
    businessModel: meta.businessModel || undefined,
    keywords: meta.keywords.length ? meta.keywords : undefined,
    mvpTime: meta.mvpTime || undefined,
    dealType,
  };
  return { ...merged, publicScore: scoreListing(merged).overall };
}

const trimPrice = (v: number) => Number(v.toFixed(6)).toString();

/**
 * Price label in the listing's own settlement unit. V3 prices are cUSDC
 * (6dp, already divided in useListings) and must NEVER go through the
 * tBNB display formatter — that appended "tBNB" to cUSDC amounts (and
 * would have multiplied them by the BNB/USD rate for stablecoin display
 * currencies). Legacy V2/demo prices keep the tBNB formatter.
 */
export function formatListingPrice(
  listing: Pick<Listing, "version">,
  value: number,
  fmtTbnb: (v: number) => string,
): string {
  return listing.version === "v3" ? `${trimPrice(value)} cUSDC` : fmtTbnb(value);
}

/**
 * Collapse exact duplicate V3 re-listings (same seller, hook commitment,
 * category and all three prices — e.g. V3-9 re-submitted 48s after V3-8
 * when the list button stayed enabled) to the earliest listing on
 * storefront surfaces. Nothing is deleted on-chain: the duplicate's
 * detail URL still resolves. Non-V3 listings and listings without a
 * hook commitment are never collapsed.
 */
export function dedupeDuplicateListings(listings: Listing[]): Listing[] {
  const keepIdByKey = new Map<string, number>();
  for (const l of listings) {
    if (l.version !== "v3" || !l.sellerAddress || !l.hookHash || /^0x0+$/.test(l.hookHash)) continue;
    const key = [
      l.sellerAddress.toLowerCase(), l.hookHash.toLowerCase(), l.categoryIndex,
      l.price.l1, l.price.l2, l.price.full,
    ].join("|");
    const kept = keepIdByKey.get(key);
    if (kept === undefined || l.id < kept) keepIdByKey.set(key, l.id);
  }
  if (keepIdByKey.size === 0) return listings;
  return listings.filter((l) => {
    if (l.version !== "v3" || !l.sellerAddress || !l.hookHash || /^0x0+$/.test(l.hookHash)) return true;
    const key = [
      l.sellerAddress.toLowerCase(), l.hookHash.toLowerCase(), l.categoryIndex,
      l.price.l1, l.price.l2, l.price.full,
    ].join("|");
    return keepIdByKey.get(key) === l.id;
  });
}

export const listingKey = (l: Listing) => `${l.version ?? "v2"}-${l.id}`;
export const listingHref = (l: Listing) => l.version === "v3" ? `/idea/${l.id}?v=3` : `/idea/${l.id}`;
