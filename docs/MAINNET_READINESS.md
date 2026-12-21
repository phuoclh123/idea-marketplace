# Mainnet readiness — measured FHE cost & roadmap

Status 20/12/2026: BSC testnet only (chain 97). This document separates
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
2. **Confidential-stablecoin settlement (v3)** — migrate escrow from tBNB
   to cUSDC (ERC-7984, design in `docs/CUSDC.md`) so payment amounts are
   encrypted too, not only bids. Mint + shield of Zama's official
   cUSDCMock already works in the account menu; settlement does not use
   it yet and the UI says so.
3. **Automated key release** — threshold/KMS release gated on the
   on-chain access record, removing the seller-online wrapped-key step
   that the MVP requires.
4. **Dispute & escrow-hold terms** — hold periods, evidence submission
   against the salted hash commitment, defined refund path, before any
   real funds are accepted. Today: KMS-verified settlement bound to the
   winning bid, 7-day settle window, loser refund + winner-collateral
   slash on expiry; no automated dispute court.
5. **Independent security audit + bug bounty** on the v3 contracts.
   Current assurance: 8/8 contract tests, Sourcify exact-match
   verification of all three v2 contracts on chain 97.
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
