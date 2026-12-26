import assert from "node:assert/strict";
import { test } from "node:test";
import { dedupeDuplicateListings, formatListingPrice, type Listing } from "../lib/listing";

// Regression (P0, 26/12/2026): V3 cards showed "9 tBNB / 25 tBNB" under a
// "V3 · cUSDC" badge because the tBNB display formatter was applied to
// cUSDC amounts. V3 prices must keep their own unit, untouched.
test("V3 price is labelled cUSDC, never passed through the tBNB formatter", () => {
  const fmtTbnb = (v: number) => `${v} tBNB`;
  assert.equal(formatListingPrice({ version: "v3" }, 9, fmtTbnb), "9 cUSDC");
  assert.equal(formatListingPrice({ version: "v3" }, 25, fmtTbnb), "25 cUSDC");
  assert.equal(formatListingPrice({ version: "v3" }, 0.5, fmtTbnb), "0.5 cUSDC");
  // Even a stablecoin display conversion must not rescale cUSDC amounts.
  assert.equal(formatListingPrice({ version: "v3" }, 9, (v) => `≈${v * 600} USDC`), "9 cUSDC");
});

test("legacy V2 price still uses the tBNB formatter", () => {
  assert.equal(formatListingPrice({ version: "v2" }, 0.001, (v) => `${v} tBNB`), "0.001 tBNB");
  assert.equal(formatListingPrice({}, 0.001, (v) => `${v} tBNB`), "0.001 tBNB");
});

const listing = (patch: Partial<Listing>): Listing => ({
  id: 8, version: "v3", categoryIndex: 8, hook: "sealed", isDemo: false,
  publicScore: null, sellerLabel: "0x1932…B71D",
  sellerAddress: "0x19321175539FDf7cCa0031Ec59f262A55788B71D",
  hookHash: "0x445e73133b9dfbc32f271fe5b0b4b1e1189942e22bbf6a6f33e7f3d7566dda1c",
  deals: null, status: "active",
  price: { l1: 2, l2: 9, full: 25 },
  priceLabel: { l1: "2 cUSDC", l2: "9 cUSDC", full: "25 cUSDC" },
  ...patch,
});

// Regression (P0, 26/12/2026): V3-9 was an exact re-submission of V3-8
// (same seller/hookHash/category/prices, 48s later). Storefront surfaces
// keep the earliest copy only; the duplicate remains on-chain.
test("exact duplicate V3 re-listing collapses to the earliest id, any order", () => {
  const v38 = listing({ id: 8 });
  const v39 = listing({ id: 9 });
  assert.deepEqual(dedupeDuplicateListings([v39, v38]).map((l) => l.id), [8]);
  assert.deepEqual(dedupeDuplicateListings([v38, v39]).map((l) => l.id), [8]);
});

test("non-duplicates are never collapsed", () => {
  const rows = [
    listing({ id: 8 }),
    listing({ id: 9, price: { l1: 2, l2: 9, full: 30 } }), // different price
    listing({ id: 10, hookHash: "0x" + "ab".repeat(32) }), // different hook
    listing({ id: 11, sellerAddress: "0x17530d230CD746CDfb190192D16CCB99dC90d939" }), // other seller
    listing({ id: 12, version: "v2" }), // legacy registry untouched
    listing({ id: 13, hookHash: undefined }), // no commitment, no guess
  ];
  assert.deepEqual(dedupeDuplicateListings(rows).map((l) => l.id), [8, 9, 10, 11, 12, 13]);
});
