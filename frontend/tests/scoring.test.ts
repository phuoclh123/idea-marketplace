import assert from "node:assert/strict";
import { test } from "node:test";
import { SCORING_VERSION, scoreListing, type CriterionKey } from "../lib/scoring";
import type { Listing } from "../lib/listing";

const base = (over: Partial<Listing> = {}): Listing => ({
  id: 1,
  categoryIndex: 0,
  hook: "Sealed idea",
  isDemo: false,
  publicScore: null,
  sellerLabel: "0xabc",
  deals: null,
  status: "active",
  price: { l1: 0.1, l2: 1, full: 10 },
  priceLabel: { l1: "0.1", l2: "1", full: "10" },
  ...over,
});

const full = (over: Partial<Listing> = {}): Listing =>
  base({
    hook: "Sealed auctions for pre-revenue inventions that buyers cannot peek at",
    problem:
      "Inventors lose value when they publicly expose an invention because copycats " +
      "can replicate it before any deal closes and the original creator cannot prove priority",
    targetMarket: "independent inventors, patent attorneys and startup studios",
    businessModel: "SaaS subscription plus commission fee per license on the platform marketplace",
    keywords: ["sealed auction", "fhe", "invention", "licensing"],
    dealType: "license",
    readiness: "prototype",
    complexity: "Medium",
    mvpTime: "8-12 weeks",
    ...over,
  });

const criterion = (l: Listing, key: CriterionKey) => {
  const c = scoreListing(l).criteria.find((x) => x.key === key);
  assert.ok(c, `missing criterion ${key}`);
  return c;
};

test("plain on-chain listing (no public fields) scores overall null, not an invented number", () => {
  const s = scoreListing(base());
  assert.equal(s.version, SCORING_VERSION);
  assert.equal(s.overall, null);
  assert.deepEqual(s.coverage, { scored: 0, total: 10 });
  assert.ok(s.criteria.every((c) => c.score === null && c.reason.length > 0));
  assert.deepEqual(s.missing, [
    "Problem statement",
    "Target market",
    "Business model",
    "Keywords (at least two distinct)",
    "Deal type (exclusive / license / auction)",
    "Readiness stage",
    "Complexity estimate",
    "MVP time estimate",
  ]);
  assert.ok(s.weaknesses.includes("Too little public data for an overall score"));
});

test("fully described public listing scores all 10 criteria and an overall in 0-100", () => {
  const s = scoreListing(full());
  assert.deepEqual(s.coverage, { scored: 10, total: 10 });
  assert.deepEqual(s.missing, []);
  assert.ok(s.overall !== null && s.overall >= 0 && s.overall <= 100);
  assert.equal(s.criteria.length, 10);
  for (const c of s.criteria) {
    assert.ok(c.score !== null && c.score >= 0 && c.score <= 100, `${c.key}=${c.score}`);
    assert.ok(c.reason.length > 0);
  }
});

test("scoring is deterministic: same public inputs, identical result", () => {
  assert.deepEqual(scoreListing(full()), scoreListing(full()));
});

test("overall stays null without a core field even when >=6 criteria score", () => {
  // No business model: commercialPotential + scalability drop out, 8 remain,
  // but problem+market+businessModel must all be public for an overall.
  const s = scoreListing(full({ businessModel: undefined }));
  assert.equal(s.coverage.scored, 8);
  assert.equal(s.overall, null);
  assert.ok(s.missing.includes("Business model"));
  assert.equal(criterion(full({ businessModel: undefined }), "commercialPotential").score, null);
  assert.equal(criterion(full({ businessModel: undefined }), "scalability").score, null);
});

test("overall stays null with core fields but fewer than 6 scored criteria", () => {
  const s = scoreListing(
    base({
      problem: "Creators lose money when buyers publicly copy their unreleased work today",
      targetMarket: "independent creators and small studios",
      businessModel: "subscription fee per license",
      hook: "short",
    }),
  );
  // problem, market, commercial, scalability score; the rest have no data.
  assert.equal(s.coverage.scored, 4);
  assert.equal(s.overall, null);
});

test("duplicate / padded keywords earn nothing (deduped, case-insensitive)", () => {
  const padded = full({ keywords: ["FHE", " fhe ", "Fhe"] });
  const single = full({ keywords: ["fhe"] });
  assert.deepEqual(scoreListing(padded).criteria, scoreListing(single).criteria);
  // One distinct keyword + a long hook still scores originality, but
  // differentiation needs >=2 distinct keywords.
  assert.equal(criterion(padded, "differentiation").score, null);
  assert.ok(scoreListing(padded).missing.includes("Keywords (at least two distinct)"));
});

test("repeating the same problem words earns nothing extra", () => {
  const once = base({ problem: "cost leak cost leak cost leak" }); // 6 words, 2 unique, 2 urgency terms
  const repeated = base({ problem: Array(10).fill("cost leak").join(" ") });
  // 35 + lengthCredit(2 unique / 30 * 30 = 2) + min(20, 2*5) = 47 either way.
  assert.equal(criterion(once, "problemSeverity").score, 47);
  assert.equal(criterion(repeated, "problemSeverity").score, 47);
});

test("too-short public text is treated as missing data, not scored low", () => {
  const l = base({ problem: "it hurts", targetMarket: "everyone", businessModel: "ads" });
  assert.equal(criterion(l, "problemSeverity").score, null);
  assert.equal(criterion(l, "marketDemand").score, null);
  assert.equal(criterion(l, "commercialPotential").score, null);
});

test("self-declaring Low complexity cannot buy a top feasibility/capital score", () => {
  const low = full({ complexity: "Low", mvpTime: "4 weeks" });
  assert.equal(criterion(low, "technicalFeasibility").score, 72); // 68 + 4 fast-MVP adj, capped ceiling
  assert.equal(criterion(low, "requiredCapital").score, 72); // 68 + 4
  const high = full({ complexity: "High", mvpTime: "4 weeks" });
  assert.equal(criterion(high, "technicalFeasibility").score, 40); // 36 + 4
  assert.ok(
    (criterion(low, "technicalFeasibility").score as number) >
      (criterion(high, "technicalFeasibility").score as number),
  );
});

test("executionComplexity is higher-is-harder and moves with readiness stage", () => {
  assert.equal(criterion(full({ complexity: "Low", readiness: "concept" }), "executionComplexity").score, 40);
  assert.equal(criterion(full({ complexity: "High", readiness: "live" }), "executionComplexity").score, 70);
  assert.equal(criterion(full({ complexity: "Medium", readiness: "prototype" }), "executionComplexity").score, 45);
  // Early-stage wording wins over advanced wording when both appear.
  assert.equal(
    criterion(full({ complexity: "Medium", readiness: "concept, no prototype yet" }), "executionComplexity").score,
    65,
  );
});

// mvpTime parsing (upper end of a range, months/years converted to weeks),
// observed through the timeToMarket bands: <=8w:80 <=13w:68 <=20w:54 <=26w:44 else 32.
for (const [mvpTime, expected] of [
  ["8 weeks", 80],
  ["8-12 weeks", 68], // upper end 12
  ["3 months", 68], // 3 * 4.33 = 12.99 weeks
  ["4 months", 54], // 17.32 weeks
  ["6 months", 44], // 25.98 weeks
  ["1 year", 32],
  ["2 years", 32],
] as const) {
  test(`timeToMarket for mvpTime "${mvpTime}"`, () => {
    assert.equal(criterion(full({ mvpTime }), "timeToMarket").score, expected);
  });
}

test("unparseable / absent MVP time scores timeToMarket null", () => {
  assert.equal(criterion(full({ mvpTime: "soon" }), "timeToMarket").score, null);
  assert.equal(criterion(full({ mvpTime: undefined }), "timeToMarket").score, null);
});

test("more named buyer segments and revenue mechanics score higher (specificity, not demand)", () => {
  const vague = full({ targetMarket: "businesses everywhere today", businessModel: "charge money somehow maybe" });
  const specific = full();
  assert.ok(
    (criterion(specific, "marketDemand").score as number) >
      (criterion(vague, "marketDemand").score as number),
  );
  assert.ok(
    (criterion(specific, "commercialPotential").score as number) >
      (criterion(vague, "commercialPotential").score as number),
  );
  assert.ok(
    (criterion(specific, "scalability").score as number) >
      (criterion(vague, "scalability").score as number),
  );
});

test("risks and next steps reflect demo/high-complexity/early/auction/inactive state, capped at 5", () => {
  const s = scoreListing(
    full({ isDemo: true, complexity: "High", readiness: "concept", dealType: "auction", status: "sold" }),
  );
  assert.ok(s.risks.length <= 5 && s.nextSteps.length <= 5 && s.strengths.length <= 5 && s.weaknesses.length <= 5);
  assert.ok(s.risks.some((r) => r.startsWith("Demo listing")));
  assert.ok(s.risks.some((r) => r.includes("High stated complexity")));
  assert.ok(s.risks.some((r) => r.includes("Early readiness")));
  assert.ok(s.risks.some((r) => r.includes("Auction deal")));
  // The standing honesty disclaimer is always present (may be the 5th risk).
  assert.ok(s.risks.some((r) => r.includes("Rule-based public-data score only")));
  assert.ok(s.nextSteps.some((n) => n.includes("prototype or pilot")));
  assert.ok(s.nextSteps.some((n) => n.includes("technical spike")));
});

test("license deal adds a license-terms next step; missing fields add a publish next step", () => {
  assert.ok(scoreListing(full()).nextSteps.some((n) => n.includes("license scope")));
  const sparse = scoreListing(base());
  assert.ok(sparse.nextSteps[0].startsWith("Ask the seller to publish: Problem statement"));
  assert.ok(sparse.nextSteps.some((n) => n.includes("Level-2 preview")));
});
