import type { Listing } from "./listing";

/**
 * Transparent, public-data-only idea scoring.
 *
 * Every score is derived ONLY from fields visible on the Listing (hook,
 * problem, target market, business model, keywords, deal type, readiness,
 * complexity, MVP time, and the seller/demo commercial-potential estimate).
 * No market sizes, revenues or external data are invented: when a field is
 * absent (e.g. a plain on-chain listing that exposes only its hook) the
 * affected criteria are `null` and the gap is listed in `missing`.
 *
 * Score direction: 0-100, higher is better for the buyer — EXCEPT
 * `executionComplexity`, where higher means harder to execute (it is
 * inverted before entering `overall`). `requiredCapital` is capital
 * efficiency (100 = minimal capital needed) and `timeToMarket` is speed
 * (100 = fastest to an MVP), so both read "higher is better" like the rest.
 */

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
  /** Mean of scored criteria (executionComplexity inverted).
   *  Null when fewer than 4 criteria could be scored — too little public
   *  data for an honest overall number. */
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
const words = (s?: string) => (s ? s.trim().split(/\s+/).filter(Boolean).length : 0);
const has = (s: string | undefined, needles: string[]) => {
  const t = (s ?? "").toLowerCase();
  return needles.filter((n) => t.includes(n)).length;
};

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

  const kw = l.keywords?.filter(Boolean) ?? [];
  const weeks = mvpWeeks(l.mvpTime);
  const earlyStage = has(l.readiness, ["concept", "speculative", "idea stage"]) > 0;
  const advancedStage = has(l.readiness, ["pilot", "prototype", "mvp", "live", "launched"]) > 0;

  // --- problemSeverity -----------------------------------------------------
  if (l.problem) {
    const urgency = has(l.problem, [
      "lose", "loss", "leak", "cost", "destroy", "public", "reject",
      "friction", "cannot", "expensive", "collapse", "expose",
    ]);
    add(
      "problemSeverity",
      45 + Math.min(25, words(l.problem) / 1.6) + Math.min(20, urgency * 5),
      "Problem statement provided; severity inferred from its specificity and stated consequences, not external data.",
    );
  } else {
    add("problemSeverity", null, "No problem statement in public data — severity cannot be assessed.");
  }

  // --- marketDemand --------------------------------------------------------
  if (l.targetMarket) {
    const segments = l.targetMarket.split(/,| and /).filter((s) => s.trim()).length;
    add(
      "marketDemand",
      38 + Math.min(21, segments * 7) + Math.min(10, words(l.targetMarket) / 2) + (l.businessModel ? 8 : 0) + (l.deals ? Math.min(10, l.deals * 2) : 0),
      "Named target market provided; score reflects how specifically buyers are identified — no verified demand data.",
    );
  } else {
    add("marketDemand", null, "No target market in public data — demand cannot be assessed.");
  }

  // --- originality ---------------------------------------------------------
  if (kw.length >= 2 || words(l.hook) >= 8) {
    const base = kw.length >= 2 ? 46 + Math.min(20, kw.length * 4) + Math.min(10, words(l.hook) / 2) : 40 + Math.min(15, words(l.hook));
    add(
      "originality",
      base,
      kw.length >= 2
        ? "Distinct keyword set and hook suggest a specific, non-generic angle."
        : "Scored from the hook alone (no keywords provided), so confidence is low.",
    );
  } else {
    add("originality", null, "Hook too short and no keywords — originality cannot be assessed.");
  }

  // --- technicalFeasibility --------------------------------------------------
  if (l.complexity) {
    const base = { Low: 85, Medium: 65, High: 40 }[l.complexity];
    const timeAdj = weeks === null ? 0 : weeks <= 13 ? 5 : weeks > 26 ? -5 : 0;
    add(
      "technicalFeasibility",
      base + timeAdj,
      `Seller-stated complexity is ${l.complexity}${l.mvpTime ? ` with an MVP estimate of ${l.mvpTime}` : ""}.`,
    );
  } else {
    add("technicalFeasibility", null, "No complexity estimate in public data.");
  }

  // --- commercialPotential ---------------------------------------------------
  if (typeof l.commercialPotential === "number") {
    add(
      "commercialPotential",
      l.commercialPotential,
      l.isDemo
        ? "Demo-content estimate, not verified market data."
        : "Seller-provided estimate, not independently verified.",
    );
  } else if (l.businessModel) {
    const recurring = has(l.businessModel, [
      "subscription", "per ", "commission", "license", "fee", "saas", "revenue share",
    ]);
    add(
      "commercialPotential",
      50 + Math.min(25, recurring * 8),
      "No numeric estimate provided; inferred only from the stated business model.",
    );
  } else {
    add("commercialPotential", null, "No commercial estimate or business model in public data.");
  }

  // --- differentiation -------------------------------------------------------
  if (kw.length >= 2) {
    add(
      "differentiation",
      40 + Math.min(24, kw.length * 4) + Math.min(12, words(l.hook) / 2) + (l.problem ? 5 : 0) + (l.businessModel ? 5 : 0),
      "Keyword set plus stated problem/business model indicate how it differs; competitors are not verified here.",
    );
  } else {
    add("differentiation", null, "Fewer than two keywords — differentiation cannot be assessed.");
  }

  // --- scalability -----------------------------------------------------------
  if (l.businessModel) {
    const scalable = has(l.businessModel, [
      "saas", "license", "per ", "commission", "platform", "marketplace", "sdk", "subscription",
    ]);
    const segments = l.targetMarket
      ? l.targetMarket.split(/,| and /).filter((s) => s.trim()).length
      : 0;
    add(
      "scalability",
      40 + Math.min(32, scalable * 10) + Math.min(16, segments * 5),
      "Inferred from repeatable revenue mechanics in the business model and breadth of the named market.",
    );
  } else {
    add("scalability", null, "No business model in public data — scalability cannot be assessed.");
  }

  // --- executionComplexity (higher = harder) ---------------------------------
  if (l.complexity) {
    add(
      "executionComplexity",
      COMPLEXITY_BASE[l.complexity] + (earlyStage ? 10 : 0) - (advancedStage && !earlyStage ? 10 : 0),
      `${l.complexity} stated complexity${l.readiness ? `; readiness: ${l.readiness}` : ""}. Higher means harder.`,
    );
  } else {
    add("executionComplexity", null, "No complexity/readiness data — execution difficulty unknown.");
  }

  // --- requiredCapital (100 = minimal capital) -------------------------------
  if (l.complexity) {
    const base = { Low: 80, Medium: 55, High: 30 }[l.complexity];
    const timeAdj = weeks === null ? 0 : weeks > 26 ? -10 : weeks <= 10 ? 5 : 0;
    add(
      "requiredCapital",
      base + timeAdj,
      `Capital efficiency inferred from ${l.complexity} complexity${l.mvpTime ? ` and ${l.mvpTime} MVP time` : ""}; no budget figure is public.`,
    );
  } else {
    add("requiredCapital", null, "No complexity data — capital needs cannot be estimated.");
  }

  // --- timeToMarket (100 = fastest) ------------------------------------------
  if (weeks !== null) {
    const score = weeks <= 8 ? 88 : weeks <= 13 ? 72 : weeks <= 20 ? 58 : weeks <= 26 ? 46 : 34;
    add("timeToMarket", score, `Seller-stated MVP time is ${l.mvpTime}.`);
  } else {
    add("timeToMarket", null, "No MVP time estimate in public data.");
  }

  // --- overall -----------------------------------------------------------------
  const scored = criteria.filter((c) => c.score !== null);
  const overall =
    scored.length >= 4
      ? clamp(
          scored.reduce(
            (sum, c) => sum + (c.key === "executionComplexity" ? 100 - (c.score as number) : (c.score as number)),
            0,
          ) / scored.length,
        )
      : null;

  // --- missing -------------------------------------------------------------------
  const missing: string[] = [];
  if (!l.problem) missing.push("Problem statement");
  if (!l.targetMarket) missing.push("Target market");
  if (!l.businessModel) missing.push("Business model");
  if (kw.length < 2) missing.push("Keywords (at least two)");
  if (!l.dealType) missing.push("Deal type (exclusive / license / auction)");
  if (!l.readiness) missing.push("Readiness stage");
  if (!l.complexity) missing.push("Complexity estimate");
  if (!l.mvpTime) missing.push("MVP time estimate");
  if (typeof l.commercialPotential !== "number") missing.push("Commercial potential estimate");

  // --- strengths / weaknesses ------------------------------------------------------
  const LABEL: Record<CriterionKey, string> = {
    problemSeverity: "Clearly stated, consequential problem",
    marketDemand: "Specifically identified target buyers",
    originality: "Distinct, non-generic angle",
    technicalFeasibility: "Technically feasible to build",
    commercialPotential: "Strong stated commercial potential",
    differentiation: "Well-differentiated positioning",
    scalability: "Repeatable, scalable revenue mechanics",
    executionComplexity: "Low execution complexity",
    requiredCapital: "Low capital requirement",
    timeToMarket: "Fast path to an MVP",
  };
  const strengths = criteria
    .filter((c) => c.score !== null && (c.key === "executionComplexity" ? c.score <= 35 : c.score >= 75))
    .map((c) => LABEL[c.key]);
  if (l.deals && l.deals > 0) strengths.push(`${l.deals} completed deal(s) by this seller`);

  const weaknesses = criteria
    .filter((c) => c.score !== null && (c.key === "executionComplexity" ? c.score >= 75 : c.score <= 45))
    .map((c) =>
      c.key === "executionComplexity"
        ? "High execution complexity"
        : `Weak ${c.key.replace(/([A-Z])/g, " $1").toLowerCase()} based on public data`,
    );
  if (overall === null) weaknesses.push("Too little public data for an overall score");

  // --- risks -----------------------------------------------------------------------
  const risks: string[] = [];
  if (l.isDemo) risks.push("Demo listing: fields are illustrative demo content, not a verified seller claim");
  if (l.complexity === "High") risks.push("High stated complexity: build cost and timeline may overrun");
  if (earlyStage) risks.push("Early readiness stage: concept is not yet validated with users");
  if (l.dealType === "auction") risks.push("Auction deal: price discovery depends on bidder liquidity");
  if (l.dealType === "exclusive") risks.push("Exclusive deal: value rests on a single buyer; verify rights transfer terms");
  if (typeof l.commercialPotential !== "number")
    risks.push("No commercial estimate provided: pricing has no stated basis");
  if (l.status !== "active") risks.push(`Listing status is ${l.status}, not active`);
  risks.push("Sealed details are unverified until revealed: public fields may not match the full document");

  // --- next steps --------------------------------------------------------------------
  const nextSteps: string[] = [];
  if (missing.length) nextSteps.push(`Ask the seller to publish: ${missing.slice(0, 3).join(", ")}`);
  if (earlyStage) nextSteps.push("Validate with a small prototype or pilot before paying for full rights");
  if (l.complexity === "High") nextSteps.push("Run a short technical spike on the hardest component first");
  if (l.dealType === "auction") nextSteps.push("Check the reserve price and bidder count before bidding");
  if (l.dealType === "license") nextSteps.push("Confirm license scope, territory and exclusivity terms in writing");
  nextSteps.push("Unlock the Level-2 preview and verify it matches the public claims before any full purchase");

  return {
    overall,
    criteria,
    strengths: strengths.slice(0, 5),
    weaknesses: weaknesses.slice(0, 5),
    risks: risks.slice(0, 5),
    missing,
    nextSteps: nextSteps.slice(0, 5),
    coverage: { scored: scored.length, total: criteria.length },
  };
}
