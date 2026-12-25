import type { Listing } from "./listing";

/**
 * Public-data score — deterministic, rule-based, zero-cost. NOT AI.
 *
 * There is no LLM, no external API, no market database and no reading of
 * sealed (Level 2/3) content. The same public inputs always produce the
 * same score, in the browser, for 0 USD. It measures how completely and
 * specifically the *public* Level-1 fields describe a problem, buyers, a
 * business model and execution — it is NOT an appraisal of idea quality,
 * demand, price or returns, and it must never be presented as one.
 *
 * Inputs (public only): hook, problem, targetMarket, businessModel,
 * keywords, dealType, readiness, complexity, mvpTime. Plain on-chain
 * listings expose none of these text fields (only category/prices/seller/
 * hashes), so they honestly score `overall: null` — "not enough public
 * data" — instead of receiving an invented number.
 *
 * Anti-gaming: length contributions are capped, duplicate keywords and
 * repeated words earn nothing extra, and seller-stated complexity/MVP time
 * are labelled unverified and given moderate (not maximal) scores, so
 * declaring "Low complexity" cannot buy a top score. Full methodology:
 * docs/SCORING.md.
 */

export const SCORING_VERSION = "public-data-v1";

export type CriterionKey =
  | "problemSeverity"
  | "marketDemand"
  | "originality"
  | "technicalFeasibility"
  | "commercialPotential"
  | "differentiation"
  | "scalability"
  | "executionComplexity"
  | "requiredCapital"
  | "timeToMarket";

export type ScoreCriterion = {
  key: CriterionKey;
  /** 0-100, or null when the public data cannot support a score. */
  score: number | null;
  /** Short English explanation tied to data that is present or absent. */
  reason: string;
};

export type IdeaScore = {
  version: typeof SCORING_VERSION;
  /** Mean of scored criteria (executionComplexity inverted). Null unless
   *  at least 6 criteria scored AND problem + target market + business
   *  model are all public — too little public data for an honest number. */
  overall: number | null;
  criteria: ScoreCriterion[];
  strengths: string[];
  weaknesses: string[];
  risks: string[];
  /** Public fields the seller has not provided. */
  missing: string[];
  nextSteps: string[];
  coverage: { scored: number; total: number };
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const tokenize = (s?: string) =>
  (s ?? "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const words = (s?: string) => tokenize(s).length;
/** Unique-word count: repeating the same words earns nothing. */
const uniqueWords = (s?: string) => new Set(tokenize(s)).size;
const has = (s: string | undefined, needles: string[]) => {
  const t = (s ?? "").toLowerCase();
  return needles.filter((n) => t.includes(n)).length;
};
/** Capped, diminishing length credit: 0 at 0 words, ~full by `cap` unique words. */
const lengthCredit = (s: string | undefined, cap: number, max: number) =>
  Math.min(max, (uniqueWords(s) / cap) * max);

/** Parse an MVP duration like "8-12 weeks" / "3-5 months" to weeks (upper end). */
function mvpWeeks(mvpTime?: string): number | null {
  if (!mvpTime) return null;
  const nums = mvpTime.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (!nums.length) return null;
  const value = Math.max(...nums);
  if (/month/i.test(mvpTime)) return value * 4.33;
  if (/year/i.test(mvpTime)) return value * 52;
  return value; // assume weeks
}

const COMPLEXITY_BASE = { Low: 30, Medium: 55, High: 80 } as const;

export function scoreListing(l: Listing): IdeaScore {
  const criteria: ScoreCriterion[] = [];
  const add = (key: CriterionKey, score: number | null, reason: string) =>
    criteria.push({ key, score: score === null ? null : clamp(score), reason });

  // Duplicate / padded keywords earn nothing: normalise and dedupe first.
  const kw = [...new Set((l.keywords ?? []).map((k) => k.trim().toLowerCase()).filter(Boolean))];
  const weeks = mvpWeeks(l.mvpTime);
  const earlyStage = has(l.readiness, ["concept", "speculative", "idea stage"]) > 0;
  const advancedStage = has(l.readiness, ["pilot", "prototype", "mvp", "live", "launched"]) > 0;
  const segments = l.targetMarket
    ? l.targetMarket.split(/,| and /).map((s) => s.trim()).filter(Boolean).length
    : 0;

  // --- problemSeverity: specificity of the stated problem, capped ---------
  if (l.problem && words(l.problem) >= 6) {
    const urgency = has(l.problem, [
      "lose", "loss", "leak", "cost", "destroy", "public", "reject",
      "friction", "cannot", "expensive", "collapse", "expose",
    ]);
    add(
      "problemSeverity",
      35 + lengthCredit(l.problem, 30, 30) + Math.min(20, urgency * 5),
      `Public problem statement: ${words(l.problem)} words (${uniqueWords(l.problem)} unique), ${urgency} consequence term(s). Length credit is capped; no external severity data.`,
    );
  } else {
    add("problemSeverity", null, "No usable public problem statement — severity cannot be assessed.");
  }

  // --- marketDemand: how specifically buyers are named, not verified demand -
  if (l.targetMarket && words(l.targetMarket) >= 3) {
    add(
      "marketDemand",
      32 + Math.min(24, segments * 8) + lengthCredit(l.targetMarket, 16, 14) + (l.businessModel ? 8 : 0),
      `${segments} named buyer segment(s) in public data. This scores specificity of naming, not verified demand or market size.`,
    );
  } else {
    add("marketDemand", null, "No public target market — demand cannot be assessed.");
  }

  // --- originality: distinct keyword set + specific hook --------------------
  if (kw.length >= 2 || words(l.hook) >= 8) {
    add(
      "originality",
      34 + Math.min(24, kw.length * 5) + lengthCredit(l.hook, 18, 18),
      `${kw.length} distinct public keyword(s); hook specificity counted with duplicates removed. No competitor database is consulted.`,
    );
  } else {
    add("originality", null, "Hook too short and fewer than two distinct keywords — originality cannot be assessed.");
  }

  // --- technicalFeasibility: seller-stated, unverified, moderate ceiling ----
  if (l.complexity) {
    const base = { Low: 68, Medium: 54, High: 36 }[l.complexity];
    const timeAdj = weeks === null ? 0 : weeks <= 13 ? 4 : weeks > 26 ? -4 : 0;
    add(
      "technicalFeasibility",
      base + timeAdj,
      `Seller-stated complexity: ${l.complexity}${l.mvpTime ? `, MVP estimate ${l.mvpTime}` : ""} (unverified — capped so self-declaring "Low" cannot buy a top score).`,
    );
  } else {
    add("technicalFeasibility", null, "No public complexity estimate.");
  }

  // --- commercialPotential: revenue mechanics only, no seller number --------
  if (l.businessModel && words(l.businessModel) >= 3) {
    const recurring = has(l.businessModel, [
      "subscription", "per ", "commission", "license", "fee", "saas", "revenue share",
    ]);
    add(
      "commercialPotential",
      36 + Math.min(32, recurring * 9) + Math.min(14, segments * 5) + lengthCredit(l.businessModel, 14, 10),
      `${recurring} repeatable revenue mechanic(s) named in the public business model. No seller estimate, revenue or market data is used.`,
    );
  } else {
    add("commercialPotential", null, "No public business model — commercial mechanics cannot be assessed.");
  }

  // --- differentiation --------------------------------------------------------
  if (kw.length >= 2) {
    add(
      "differentiation",
      34 + Math.min(24, kw.length * 5) + lengthCredit(l.hook, 18, 14) + (l.problem ? 6 : 0) + (l.businessModel ? 6 : 0),
      "Distinct keywords plus stated problem/business model indicate positioning; competitors are not verified here.",
    );
  } else {
    add("differentiation", null, "Fewer than two distinct keywords — differentiation cannot be assessed.");
  }

  // --- scalability --------------------------------------------------------------
  if (l.businessModel && words(l.businessModel) >= 3) {
    const scalable = has(l.businessModel, [
      "saas", "license", "per ", "commission", "platform", "marketplace", "sdk", "subscription",
    ]);
    add(
      "scalability",
      34 + Math.min(34, scalable * 10) + Math.min(16, segments * 5),
      "Repeatable revenue mechanics in the public business model and breadth of the named market; no growth data is used.",
    );
  } else {
    add("scalability", null, "No public business model — scalability cannot be assessed.");
  }

  // --- executionComplexity (higher = harder) ------------------------------------
  if (l.complexity) {
    add(
      "executionComplexity",
      COMPLEXITY_BASE[l.complexity] + (earlyStage ? 10 : 0) - (advancedStage && !earlyStage ? 10 : 0),
      `${l.complexity} stated complexity${l.readiness ? `; readiness: ${l.readiness}` : ""} (seller-stated, unverified). Higher means harder.`,
    );
  } else {
    add("executionComplexity", null, "No public complexity/readiness data — execution difficulty unknown.");
  }

  // --- requiredCapital (100 = minimal capital) -----------------------------------
  if (l.complexity) {
    const base = { Low: 68, Medium: 50, High: 30 }[l.complexity];
    const timeAdj = weeks === null ? 0 : weeks > 26 ? -8 : weeks <= 10 ? 4 : 0;
    add(
      "requiredCapital",
      base + timeAdj,
      `Capital efficiency inferred from seller-stated ${l.complexity} complexity${l.mvpTime ? ` and ${l.mvpTime} MVP time` : ""}; no budget figure is public.`,
    );
  } else {
    add("requiredCapital", null, "No public complexity data — capital needs cannot be estimated.");
  }

  // --- timeToMarket (100 = fastest) ------------------------------------------------
  if (weeks !== null) {
    const score = weeks <= 8 ? 80 : weeks <= 13 ? 68 : weeks <= 20 ? 54 : weeks <= 26 ? 44 : 32;
    add("timeToMarket", score, `Seller-stated MVP time is ${l.mvpTime} (unverified).`);
  } else {
    add("timeToMarket", null, "No public MVP time estimate.");
  }

  // --- overall: only with enough public coverage -----------------------------------
  const scored = criteria.filter((c) => c.score !== null);
  const corePublic = Boolean(l.problem && l.targetMarket && l.businessModel);
  const overall =
    scored.length >= 6 && corePublic
      ? clamp(
          scored.reduce(
            (sum, c) => sum + (c.key === "executionComplexity" ? 100 - (c.score as number) : (c.score as number)),
            0,
          ) / scored.length,
        )
      : null;

  // --- missing ----------------------------------------------------------------------
  const missing: string[] = [];
  if (!l.problem) missing.push("Problem statement");
  if (!l.targetMarket) missing.push("Target market");
  if (!l.businessModel) missing.push("Business model");
  if (kw.length < 2) missing.push("Keywords (at least two distinct)");
  if (!l.dealType) missing.push("Deal type (exclusive / license / auction)");
  if (!l.readiness) missing.push("Readiness stage");
  if (!l.complexity) missing.push("Complexity estimate");
  if (!l.mvpTime) missing.push("MVP time estimate");

  // --- strengths / weaknesses ---------------------------------------------------------
  const LABEL: Record<CriterionKey, string> = {
    problemSeverity: "Clearly stated, consequential problem (public text)",
    marketDemand: "Specifically identified target buyers (public text)",
    originality: "Distinct, non-generic angle (public text)",
    technicalFeasibility: "Seller-stated build looks feasible (unverified)",
    commercialPotential: "Repeatable revenue mechanics named (public text)",
    differentiation: "Differentiated positioning (public text)",
    scalability: "Repeatable, scalable revenue mechanics (public text)",
    executionComplexity: "Low stated execution complexity (unverified)",
    requiredCapital: "Low stated capital requirement (unverified)",
    timeToMarket: "Fast stated path to an MVP (unverified)",
  };
  const strengths = criteria
    .filter((c) => c.score !== null && (c.key === "executionComplexity" ? c.score <= 35 : c.score >= 72))
    .map((c) => LABEL[c.key]);

  const weaknesses = criteria
    .filter((c) => c.score !== null && (c.key === "executionComplexity" ? c.score >= 75 : c.score <= 45))
    .map((c) =>
      c.key === "executionComplexity"
        ? "High stated execution complexity"
        : `Weak ${c.key.replace(/([A-Z])/g, " $1").toLowerCase()} based on public data`,
    );
  if (overall === null) weaknesses.push("Too little public data for an overall score");

  // --- risks ----------------------------------------------------------------------------
  const risks: string[] = [];
  if (l.isDemo) risks.push("Demo listing: public fields are illustrative demo content, not a verified seller claim");
  if (l.complexity === "High") risks.push("High stated complexity: build cost and timeline may overrun");
  if (earlyStage) risks.push("Early readiness stage: concept is not yet validated with users");
  if (l.dealType === "auction") risks.push("Auction deal: price discovery depends on bidder liquidity");
  if (l.dealType === "exclusive") risks.push("Full-access deal: value rests on a single buyer; verify seller-promised exclusivity and rights transfer terms in writing");
  if (l.status !== "active") risks.push(`Listing status is ${l.status}, not active`);
  // Kept out of `risks` so the 5-item cap below can never slice the honesty
  // disclaimer away on exactly the riskiest listings (demo + High + early +
  // auction/exclusive + inactive would otherwise push it past the cap).
  const scoreDisclaimer =
    "Rule-based public-data score only: sealed details are unverified until revealed and may not match public fields";

  // --- next steps -------------------------------------------------------------------------
  const nextSteps: string[] = [];
  if (missing.length) nextSteps.push(`Ask the seller to publish: ${missing.slice(0, 3).join(", ")}`);
  if (earlyStage) nextSteps.push("Validate with a small prototype or pilot before paying for full rights");
  if (l.complexity === "High") nextSteps.push("Run a short technical spike on the hardest component first");
  if (l.dealType === "auction") nextSteps.push("Check the reserve price and bidder count before bidding");
  if (l.dealType === "license") nextSteps.push("Confirm license scope, territory and exclusivity terms (seller promise, no cross-contract lock) in writing");
  nextSteps.push("Unlock the Level-2 preview and verify it matches the public claims before any full purchase");

  return {
    version: SCORING_VERSION,
    overall,
    criteria,
    strengths: strengths.slice(0, 5),
    weaknesses: weaknesses.slice(0, 5),
    risks: [...risks.slice(0, 4), scoreDisclaimer],
    missing,
    nextSteps: nextSteps.slice(0, 5),
    coverage: { scored: scored.length, total: criteria.length },
  };
}
