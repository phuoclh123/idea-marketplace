import { CATEGORIES } from "./categories";
import type { DemoIdea } from "./demoIdeas";
import { scoreListing } from "./scoring";

/** Normalised view-model shared by Home / Explore / Detail related rail.
 *  Prices are display labels + numeric values (tBNB on-chain, USD for demo seed
 *  when contracts are not deployed) so filters/sort work on real numbers only. */
export type Listing = {
  id: number;
  categoryIndex: number;
  hook: string;
  isDemo: boolean;
  /** Deterministic public-data score (lib/scoring.ts), computed from public
   *  L1 fields only. Null = not enough public data. Never stored, never
   *  self-declared, not an AI/quality appraisal. */
  publicScore: number | null;
  sellerLabel: string;
  sellerAddress?: string;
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
