# T5 — "Exclusive" sold twice: option (b) approved & implemented 25/12/2026

Status: **Le approved option (b) 25/12/2026.** UI/docs now say full access /
seller-promised exclusivity (holdback/dispute/reputation), no cross-contract
lock; hash proves existence, not ownership/uniqueness. Option (a) shared
contentHash lock remains mainnet roadmap.

## Current state (verified in code)
- `IdeaMarketplaceV3` tracks `soldExclusive` per listing: a Level-3 unlock
  sets it (`contracts/IdeaMarketplaceV3.sol:410`) and further unlocks revert.
- `ConfidentialAuctionV3` has no link to the layer-sale contract, and vice
  versa. The same `contentHash` can be listed in both, so an "exclusive"
  Level-3 sale and an auction win can both grant full keys to two buyers.
- UI/docs wording: submit rights include "exclusive"; Trust page already
  says on-chain payment alone does not transfer IP in every jurisdiction.

## Option (a) — shared lock contract keyed by contentHash
- New `ExclusiveLock` contract: `claim(contentHash, holder)` callable only
  by the two marketplace contracts; first exclusive grant wins, second
  reverts (layer L3 finalize and auction settlement both check+claim).
- Pros: real on-chain guarantee for identical content; judge-visible.
- Cons: redeploy BOTH V3 contracts + lock (new addresses, evidence becomes
  history, re-run E2E), extra gas per exclusive sale, cross-contract
  failure modes (claim succeeds but grant fails → need atomic ordering).
- Hard limit: hash lock does **not** stop a seller tweaking one byte and
  re-listing under a new hash. It prevents accidental/naive double-sale,
  not fraud. Must be stated honestly.

## Option (b) — remove/qualify "exclusive" wording
- UI + docs: rename to "full access (Level 3)" / "auction winner access";
  state plainly: exclusivity is a contractual promise by the seller,
  enforced by holdback/dispute/rating, not by a cross-contract lock;
  hash proves existence at a time, not ownership or uniqueness.
- Pros: zero redeploy, honest, ships today, no evidence churn.
- Cons: weaker pitch word; a judge may still ask "what stops double-sale?"
  — answer is holdback + dispute + attestation, which is true today.

## Recommendation
**(b) now, (a) as mainnet roadmap.** Before the 15/01/2027 deadline the
redeploy + re-evidence cost of (a) outweighs its partial guarantee
(byte-tweak bypass). Ship honest wording, keep `soldExclusive` semantics
inside the layer contract, and list the shared lock in MAINNET_READINESS.

## Cost/evidence impact
- (a): 3 deploys on BSC testnet (gas only, mock token), new addresses in
  `frontend/lib/contracts.ts` + Vercel env + footer/Judge/Evidence/Trust/
  whitepaper/README, old evidence relabelled history, full E2E re-run.
- (b): copy-only change, 4 languages, no address/evidence impact.
