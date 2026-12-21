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

Plain on-chain listings expose none of these text fields (the registry
stores category, layer prices, seller, timestamps and hash commitments;
the hook itself is only a hash). Those listings therefore show
**"Not enough public data"** instead of an invented number. Labelled DEMO
seed listings publish illustrative public fields, so they receive a
computed score from those fields — the DEMO label stays on.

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
  collected. A future AI appraisal over public Level-1 summaries would be
  a separate, explicitly labelled feature with its own cost and rubric;
  it does not exist today.
