# Public-data score — methodology (public-data-v1)

**What it is.** A deterministic, rule-based score computed in the browser
from public Level-1 fields only. Same inputs → same score, every time,
for 0 USD. Implementation: `frontend/lib/scoring.ts` (`scoreListing`,
`SCORING_VERSION = "public-data-v1"`), shown on cards, lists, sorting and
the detail-page score panel.

**What it is not.** It is **not AI** (no LLM, no external API), **not** an
appraisal of idea quality, demand, price or returns, and it never reads
sealed Level 2/3 content. There is no market database, competitor database
or on-chain score field behind it. Earlier demo seed listings carried
hard-coded "quality" numbers; those were removed on 21/12/2026 — every
score now shown is computed by the formula below, or not shown at all.

## Inputs (public only)

`hook`, `problem`, `targetMarket`, `businessModel`, `keywords`,
`dealType`, `readiness`, `complexity`, `mvpTime`.

Plain on-chain listings expose none of these text fields by default (the
registry stores category, layer prices, seller, timestamps and hash
commitments; the hook itself is only a hash). Those listings show
**"Not enough public data"** instead of an invented number. Labelled DEMO
seed listings publish illustrative public fields, so they receive a
computed score from those fields — the DEMO label stays on.

## Opt-in public Level-1 metadata for real listings (21/12/2026)

On the final submit step the seller may explicitly enable **"Publish for
scoring"** (off by default). Exactly the previewed fields — title, category,
hook, problem, target users, business model, keywords, MVP time, commercial
rights, each length-capped — are pinned as a separate plaintext JSON to IPFS
via the wallet-signed `/api/public-metadata` route (Pinata configured on
production; Lighthouse supported; labelled local fallback otherwise). Its
SHA-256 + URI are bound into the ciphertext package manifest and appended to
the on-chain ciphertext URI as `#public=<uri>&pmh=<sha256>`, so Explore and
the detail page discover it with **no contract change** and verify the hash
and `contentHash` before displaying or scoring. The sealed 19-field document
and Level 2/3 content stay encrypted either way; sellers are warned in the
UI that published text is readable forever and must not reveal the mechanism.

A real listing with published metadata therefore gets a computed
public-data score immediately (problem + target + business model + ≥2
distinct keywords + hook/MVP time cover ≥6 criteria). Without opt-in it
honestly keeps "Not enough public data".

## AI score path — Groq Free, prepared, 0 USD (21/12/2026)

`frontend/app/api/score/route.ts` is the prepared AI path. It scores **only**
the opt-in public summary above against a fixed rubric
(`groq-public-l1-v1`: problem / market / differentiation / feasibility /
commercial, 20 each; server clamps each criterion and computes the total).
Sealed content is never accepted or sent.

- **No `GROQ_API_KEY` configured → not AI.** GET/POST report
  `configured:false`; the UI says AI scoring is prepared but not configured
  and keeps the deterministic heuristic score. Nothing is claimed early.
- The owner enables it by creating a free Groq account (no card) and pasting
  the API key into Vercel Environment Variables (Production, Secret) —
  never through chat. Optional `GROQ_MODEL` overrides the default
  `openai/gpt-oss-20b`.
- Free-tier quota exhaustion returns `status:"waiting"`; the listing keeps
  its heuristic score. There is no paid fallback, so a free no-card account
  cannot produce a bill. Results are cached in-memory by input hash
  (ephemeral on serverless) and rate-limited per IP to protect shared quota.
- Stated limit in the UI: "AI scores the public Level-1 summary against a
  fixed rubric. It does not read sealed content, verify novelty/ownership,
  or promise value or revenue."

## Formula

Ten criteria, each 0–100 or `null` when its public input is absent:
problem severity, market demand (specificity of named buyers),
originality, technical feasibility, commercial mechanics, differentiation,
scalability, execution complexity (inverted in the overall), required
capital (100 = minimal), time to market (100 = fastest).

- Overall = mean of scored criteria, **only** when at least 6 criteria
  scored **and** problem + target market + business model are all public.
  Otherwise overall is `null`.
- Length credit is capped and counts **unique** words only; duplicate
  keywords are deduplicated before counting. Repeating words or padding
  keyword lists earns nothing.
- Commercial score counts repeatable revenue mechanics named in the
  public business model (subscription, per-unit fee, commission, license,
  SaaS, revenue share) plus named buyer segments. No seller-supplied
  numeric estimate is accepted anywhere.
- Complexity / MVP time / readiness are seller-stated and unverified;
  their scores are deliberately capped at moderate values and labelled
  unverified, so declaring "Low complexity, 2-week MVP" cannot buy a top
  score.
- Every criterion carries a reason string naming the actual public inputs
  counted (word/segment/keyword/mechanic counts), visible in the UI.

## Limitations (stated, not hidden)

- It measures completeness and specificity of public disclosure, not truth.
  A well-written but false public field scores the same as a true one;
  buyers must unlock Level 2 and verify against the sealed document.
- Keyword/mechanic vocabularies are English-biased; non-English public
  fields may score lower on those criteria.
- It cannot compare against competitors or market size — no such data is
  collected. The separate AI score (above) is explicitly labelled, uses its
  own rubric over the same public summary, and only exists once the owner
  configures a Groq Free key; until then the site must not claim AI scoring.
