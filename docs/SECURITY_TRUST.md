# Security & Trust Architecture — IDEA MARKETPLACE V2.1

Live summary page: https://idea-marketplace-zama.vercel.app/trust
Network: BNB Smart Chain Testnet (chain 97). No real funds.

## Data classification

| Public on-chain | Protected |
|---|---|
| Category, hook hash, content-hash commitment, ciphertext URI, layer prices, seller address, timestamps, paid access level | Full idea document (all 19 quality fields) |
| Auction reserve, collateral, bidder count, bidder addresses, bid timing, settlement value | Bid amounts (Zama FHE ciphertexts; losing bids never decrypted) |

Plaintext never goes on-chain and never reaches site servers.

## Key management

- Per-document random AES-256-GCM key + 96-bit IV via WebCrypto (`frontend/lib/crypto.ts`).
- Ciphertext package v3 (no keys; upload API rejects key material) is pinned
  to IPFS via Pinata, configured on production since 21/12/2026 (Lighthouse supported as a second provider; wallet-signed upload,
  JWT server-only); otherwise it falls back to the seller's local vault,
  labelled in the UI. Keys stay in a separate seller keystore with
  passphrase-wrapped recovery export/import. This is **not** production custody.
- Production requirement: threshold/KMS key wrapping; no single party holds the raw
  document key; key rotation on re-listing; wrapped-key delivery logged against the
  on-chain access record.

## Decryption access after payment

1. Buyer pays via EscrowManager (`unlockLevel` / `buyFull`); payment splits 95/5.
2. Registry records buyer's access level on-chain.
3. Key release is gated on that record. MVP: seller delivers wrapped key to verified
   buyers. Roadmap: automated threshold release verified against the access record,
   with signed release receipts.

## Commitment & verification

- `contentHash = keccak256(exact document text)`, `hookHash = keccak256(hook)`.
- Verification: recompute hash of revealed document, compare with on-chain commitment.
- Proves existence + integrity at listing time. Does **not** prove legal ownership.
- Known weakness: short/guessable documents could be brute-forced from the hash.
  Roadmap: random salt inside the sealed document, revealed only with the document.

## Auction metadata leakage review

FHE hides bid **amounts**, not participation. Public: bidder addresses, timing,
bidder count, reserve, collateral, winner + winning amount at close, settlement.
Mitigations on roadmap: relayer-submitted bids, uniform collateral, batched close.

## IP licensing / dispute / refund terms

- Deal types: exclusive sale, non-exclusive license, limited license,
  co-development, revenue share, royalty, negotiable.
- On-chain payment records the deal and grants stated access/commercial rights;
  legal IP transfer follows the written agreement and local jurisdiction.
- MVP: unlock settles immediately 95/5; losing-bidder collateral refundable after
  settlement; no automated dispute court yet.
- Before mainnet: escrow hold period, evidence vs hash commitment, defined refund
  path, abuse reporting, rate limiting/spam prevention on listing.

## Unresolved risks (carried from AUDIT_V2)

- `settleAuction` caller not restricted; collateral can stick if winner never
  settles; settlement wei not bound to winning bid; KMS signature not verified
  on-chain. Contract hardening required before mainnet; addresses unchanged in V2.1.

## Sealed media attachments

Concept images (1–5) and work files (≤3) are encrypted per access level:
image #1 at Level 2, the rest at Level 3, each bundle with its own
AES-256-GCM key. Ciphertext packages (cap ~3.2 MB media) pin to IPFS when
storage is configured, so buyers fetch from any machine; wrapped-key
delivery per paid level is live in the frontend. Automated threshold
release remains roadmap.
