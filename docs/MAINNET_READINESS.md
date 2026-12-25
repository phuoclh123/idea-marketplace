# Mainnet readiness — measured FHE cost & roadmap

Status 24/12/2026: BSC testnet only (chain 97). Current flow is V3 (cUSDC unlock/auction settlement, FHE-escrowed keys, seller offline, winning amount sealed); gas table below is historical V2 measured gas, not a V3/mainnet price promise. Real users/revenue: 0. This document separates
what is **measured**, what is **estimated**, and what is **roadmap**, so a
judge can check every number.

## Measured gas (evidence run, idea #87 / auction #100)

Gas read from the 10 transaction receipts of the live evidence run
(`docs/evidence-3bid.json`, verified in `docs/AUCTION100_VERIFICATION.md`).
USD columns project the same gas onto BSC mainnet at BNB = $451
(20 Dec 2026) under three gas-price scenarios: 0.05 gwei (current BSC
validator floor), 1 gwei, and 3 gwei (busy-network stress).

| Step | Gas (measured) | $ @0.05 gwei | $ @1 gwei | $ @3 gwei |
|---|---:|---:|---:|---:|
| List idea (hash commitment) | 243,294 | 0.005 | 0.11 | 0.33 |
| Create auction | 281,286 | 0.006 | 0.13 | 0.38 |
| Sealed bid (per bidder) | 489,542 | 0.011 | 0.22 | 0.66 |
| Close + reveal winner | 138,719 | 0.003 | 0.06 | 0.19 |
| Settle escrow 95/5 (KMS-verified) | 472,205 | 0.011 | 0.21 | 0.64 |
| Refund collateral (per bidder) | 32,922 | 0.001 | 0.01 | 0.04 |
| **Full 3-bid auction, end to end (10 tx)** | **2,717,984** | **0.06** | **1.23** | **3.68** |

First bid in a fresh auction measured 504,630 gas (cold storage); later
bids 489,542. The table uses the steady-state figure.

**Excluded:** Zama coprocessor/KMS service fees for BSC mainnet are not
published yet, so the USD figures are host-chain gas only. When Zama
publishes mainnet pricing, this table must be re-issued with that line
added — the gas column will not change, the total will.

## HCU estimate (not a metered receipt)

One `placeBid` runs: `FHE.fromExternal` (input-proof verification), one
`FHE.gt` on euint64, two `FHE.select` on euint64 (highest bid + winner
index), one trivial encryption, and ACL grants. By Zama's published
per-operation HCU weights (select ≈55k, euint64 comparison ≈152k), the
homomorphic core is ≈262,000 HCU — about 1.3% of the 20M HCU
per-transaction budget and well inside the sequential-depth budget.
Bids are independent transactions, so auction size scales linearly
(≈$0.01–$0.66 per bid above) and never accumulates depth. This is an
estimate from published weights, labelled as such in the UI; BSC
testnet receipts do not meter HCU.

## Roadmap to mainnet

1. **IPFS ciphertext storage** — code live: ciphertext package v3 (no keys
   inside, upload API rejects key material), wallet-signed uploads via
   `POST /api/ciphertext`, retrieval by on-chain `ipfs://` URI.
   Production pinning is live on Pinata (configured 21/12/2026, server-only
   `PINATA_JWT`; Lighthouse supported as a second provider); the seller's
   local vault remains only as a labelled fallback. Check:
   `GET /api/ciphertext` → `{"configured":true,"provider":"pinata-ipfs"}`.
   Dual-pin (second provider/Filecoin) follows so one pinning account is
   not a durability single point of failure.
2. **Confidential-stablecoin settlement (V3) — DONE on testnet**
   (23/12/2026): unlocks and sealed-bid auctions settle in cUSDC
   (ERC-7984); winning amount never publicly decrypted. See
   `docs/V3_CONFIDENTIAL_SETTLEMENT.md` and evidence JSONs.
3. **Seller-offline key delivery — DONE in V3** via FHE-escrowed keys +
   ACL grants at payment. Production custody/threshold hardening remains
   roadmap.
4. **Dispute & escrow-hold terms** — V3 has 20% seller-share holdback,
   dispute freeze/timeout, reveal/payment timeout refunds, short-pay
   retry and winner-default slash, branch-tested on testnet
   (`docs/v3-branch-evidence.json`, short-window parallel instances;
   7-day production holdback not yet elapsed in real time). Licence
   evidence/legal dispute process remains production work.
5. **Independent security audit + bug bounty** on the v3 contracts.
   Current assurance: contract/frontend tests + CI + team-run evidence;
   Sourcify exact-match for V2 contracts. No independent audit yet.
6. **BSC mainnet launch** when Zama Protocol is live on BSC mainnet
   (announced as forthcoming at verification time), re-measuring the
   cost table on mainnet receipts including coprocessor/KMS fees.

## What is already mainnet-shaped

- FHE is in the auction logic itself (`FHE.gt` + `FHE.select` on
  ciphertext), not a wrapper: losing bids are never decrypted.
- Settlement verifies KMS signatures on-chain (`FHE.checkSignatures`)
  and binds payment to the winning bid; collateral cannot get stuck
  (7-day cancel path).
- No plaintext on-chain: salted hash commitment + AES-256-GCM document,
  per-buyer ECDH wrapped keys published only after paid access.
- Cost per bid is two orders of magnitude below typical IP deal values
  even at stress gas prices.

## Exclusivity lock (T5, 25/12/2026)
Option (b) approved and live in wording: full access = seller-promised
exclusivity enforced by holdback/dispute/reputation; no cross-contract lock
between layer sale and auction today, and a content hash proves existence,
not ownership or uniqueness. Roadmap for mainnet: shared `ExclusiveLock`
keyed by contentHash claimed atomically by both contracts (note: hash lock
does not stop a byte-tweaked re-listing under a new hash).
