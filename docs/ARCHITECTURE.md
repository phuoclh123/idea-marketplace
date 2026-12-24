# IDEA MARKETPLACE — Architecture

> **Status 24/12/2026:** Current flow is V3 — cUSDC unlock/auction settlement, FHE-escrowed keys, seller offline, winning amount sealed. V2/ECDH wrapped-key sections below are legacy/history unless labelled current. Real users/revenue: 0.

Confidential finance for idea/IP assets on BNB Chain: FHE sealed-bid auctions, escrow settlement, and progressive paid disclosure. This document describes the system as built and deployed on BSC testnet (chain ID 97), including its current limitations. Contract addresses and evidence transactions are in the [README](../README.md) and [`deployment.json`](../deployment.json).

## Design principles

1. FHE must solve a real confidentiality problem (sealed bids, hidden deal price), not decorate a public flow.
2. No simulated FHE presented as real. The auction uses the live Zama Protocol on BSC testnet (verified against official Zama sources; see [`zama-bsc-verification.md`](./zama-bsc-verification.md)).
3. Idea documents never appear in plaintext on-chain, in events, or in logs — commitments and ciphertext pointers only.
4. Small end-to-end MVP over a broad but shallow feature set.

## Components

| Component | Technology | Responsibility |
|---|---|---|
| `IdeaRegistry.sol` | Solidity ^0.8.24 | Content/hook hash commitments, ciphertext URI, category (0–14), level prices, access levels 0–3, exclusive-sale flag |
| `EscrowManager.sol` | Solidity, reentrancy-guarded | Level 1/2 unlock payments, fixed-price Level 3 purchase, auction settlement hook, 95/5 fee split |
| `ConfidentialAuction.sol` | Solidity + `@fhevm/solidity` 0.14.9, `ZamaMultiChainConfig` | Encrypted bids (`euint64`, USD cents), homomorphic leader tracking, winner-only reveal, collateral |
| Frontend | Next.js 15, TypeScript, Tailwind, wagmi/viem | Wallet connect (chain 97), Explore/Submit/Idea Detail/Auctions, client-side AES-256-GCM, bid encryption via `@zama-fhe/sdk` 3.9.2 `bscTestnet` preset |
| Zama Protocol (BSC testnet) | FHEVM executor, ACL, input/KMS verifiers, relayer `https://relayer.testnet.zama.org` | FHE computation, input proofs, public decryption |

## Four security layers

### Layer 1 — Document encryption (client-side)

The seller's document is encrypted in the browser with AES-256-GCM via WebCrypto before anything leaves the device. On-chain, `IdeaRegistry` stores only:

- `contentHash` — keccak256 commitment of the full document (proof of existence/ownership timestamp),
- `hookHash` — commitment of the Level-0 public teaser,
- `ciphertextURI` — pointer to the encrypted document,
- safe metadata: category, level prices, timestamps, active/sold flags.

Public metadata is deliberately limited to category, safe hook, format, and seller reputation signals. The core mechanism is never in public metadata.

**Status (19/12/2026):** the ciphertext package v3 (document + media ciphertext, IVs, salt, manifest — no keys; the upload API rejects key material) is uploaded to IPFS via Pinata (configured on production since 21/12/2026; Lighthouse supported as a second provider) through a wallet-signed server route (server-only secret) and addressed by the on-chain `ipfs://` URI. The seller's local vault remains only as a labelled fallback if the provider is unreachable. Keys live in a separate seller keystore.

### Layer 2 — Confidential price discovery (Zama FHE)

Bids are the financially sensitive data, and they are encrypted end-to-end:

- The bidder encrypts the bid amount (USD cents) client-side with `@zama-fhe/sdk`, producing an `externalEuint64` handle plus an input proof bound to the auction contract and bidder.
- `placeBid` calls `FHE.fromExternal(encBid, inputProof)` to obtain an on-chain `euint64`, then updates the encrypted leader homomorphically:

  ```solidity
  ebool isHigher = FHE.gt(bid, a.encHighestBid);
  a.encHighestBid  = FHE.select(isHigher, bid, a.encHighestBid);
  a.encWinnerIndex = FHE.select(isHigher, FHE.asEuint64(uint64(myIndex)), a.encWinnerIndex);
  ```

- `FHE.allowThis` keeps the contract able to operate on the handles across transactions; `FHE.allow(bid, msg.sender)` lets a bidder decrypt only their own bid.
- Events carry no amounts: `BidPlaced(auctionId, bidder)` only.
- One bid per address per auction (`hasBid`), each backed by a fixed collateral deposit in tBNB.
- `closeAuction` (after `endTime`) calls `FHE.makePubliclyDecryptable` on **only** the encrypted highest bid and winner index. Losing bids are never made decryptable and stay encrypted permanently.

This is the core confidential-finance primitive: a sealed-bid allocation where the chain itself computes the winner without any party — including the seller and the platform — seeing losing valuations.

### Layer 3 — Access control / key release

Access is a per-buyer level recorded on-chain (`accessLevel[ideaId][buyer]`, 0–3). Only `EscrowManager` may call `grantAccess` / `markExclusiveSold` in the registry (`NotEscrow` otherwise), and it does so only after exact-payment checks. The design intent is that decryption keys for each disclosure layer are released only to wallets whose on-chain access level entitles them, and the platform backend never holds blanket decryption rights over user documents.

**Status (19/12/2026):** per-buyer envelope key delivery is live in the frontend: buyer ECDH P-256 keypair + key-request code, seller wraps only the paid levels' keys (ECDH + HKDF + AES-256-GCM) after checking `accessLevel` on-chain, publishes the wrapped blob via `publishWrappedKey`, buyer unwraps locally. Automated threshold/KMS release (no seller online) remains roadmap.

### Layer 4 — Smart-contract settlement (BSC)

- Listing fee (configurable, design target ~$0.10 equivalent) forwarded to the platform on `listIdea`.
- `unlockLevel(ideaId, 1|2)`: exact price required, double-unlock rejected, proceeds split 95% seller / 5% platform (`feeBps = 500`, platform-adjustable up to 2000 bps), access granted atomically in the same transaction.
- `buyFull(ideaId)`: fixed-price exclusive acquisition when `fullPrice > 0`; marks the idea sold and inactive so it cannot be sold twice (`AlreadySold`).
- `settleAuction(ideaId, winner)`: forwards the winner's payment through the same 95/5 split and records the exclusive sale.
- All payment entry points are reentrancy-guarded; no confidential data in events.

## Progressive disclosure flow (Level 0–3)

| Level | Buyer sees | Price (design target) | Gate |
|---|---|---|---|
| 0 | Category, safe hook, format, seller reputation | Free | Public metadata |
| 1 | Full title, problem, detailed hook | ~$0.10 | `unlockLevel(...,1)` |
| 2 | Preliminary explanation, market opportunity, applications, feasibility | $1–5, seller-set | `unlockLevel(...,2)` |
| 3 | Full document + commercial rights under deal terms | Fixed price or auction | `buyFull` or auction settlement |

On-chain prices are seller-set amounts in wei; the dollar figures are product design targets, not hard-coded prices. The point of the ladder is trust minimization: a buyer can validate seriousness for cents before bidding thousands, and a seller never reveals the proprietary mechanism before Level 3 payment.

## Sealed-bid auction flow

1. Seller calls `createAuction(ideaId, duration, collateral, reserveCents)` — only the idea's creator, only while the idea is active. Reserve is public; bids are not.
2. Each bidder encrypts a bid (USD cents) with the Zama SDK and calls `placeBid` with exactly the required collateral. Duplicate bids and late bids revert.
3. The contract homomorphically maintains the encrypted highest bid and winner index. Nobody can read the current leader or price — including the seller — so there is no sniping signal and no valuation leakage.
4. After `endTime`, anyone can call `closeAuction`; current V3: only winner index + meets-reserve/paid-enough booleans become public; winning amount stays sealed (historical V2 revealed it).
5. The revealed winner calls `settle(auctionId, winnerIndex, winningCents)` with payment; below-reserve or non-winner settlement reverts. Funds route through `EscrowManager` (95/5) and the idea is marked exclusively sold.
6. After settlement, every bidder (winner included) reclaims collateral via `refundCollateral`.

Proven on BSC testnet on the current v2 contracts: evidence auction #99 ran the full lifecycle — two real encrypted bids ($2,000 and $5,000), close with KMS-verified reveal of the $5,000 winner only, escrow settlement, and loser collateral refund (tx hashes in [`DEMO.md`](./DEMO.md) and `hardening-v2-evidence.json`). The local FHEVM test suite passes 8/8, including a $2,000/$5,000/$10,000 three-bid scenario.

## Threat model

**Assets:** idea document plaintext; bid amounts (especially losing bids); deal price; seller/buyer funds in escrow and collateral; integrity of the winner selection and access ledger.

| Threat | Mitigation in current build | Residual risk |
|---|---|---|
| Buyer reads the idea without paying | Client-side AES-256-GCM; plaintext never on-chain; access levels granted only by `EscrowManager` after exact payment | Ciphertext on IPFS when configured (local-vault fallback labelled); current V3: FHE-escrowed keys + ACL grant, seller offline; legacy V2 required seller-online delivery |
| Bid leakage / valuation scraping | Bids are `euint64` end-to-end; homomorphic comparison; events carry no amounts; current V3: only winner + booleans revealed; all amounts sealed | Bidder addresses and timing are public; current V3 collateral/settlement amounts are cUSDC-encrypted; reserve/tier prices and participation metadata are public |
| Seller shill-bidding or leader probing | Seller cannot decrypt the encrypted leader; one bid per address; collateral required per bid | Sybil bidders with multiple funded wallets are not prevented (collateral raises cost only) |
| Winner refuses to pay | Collateral deposit; exclusive sale recorded only on settlement; 7-day settle window, then anyone can cancel with the KMS proof — losers refund, winner collateral slashes to seller | Seller still waits out the settle window before the slash path opens |
| Settlement manipulation | `settle` verifies Zama KMS signatures on-chain (`FHE.checkSignatures`), requires caller == revealed winner and `msg.value == winningCents * weiPerCent`, single settlement | Payment is tBNB at a fixed testnet conversion, not a confidential token yet |
| Escrow hook abuse | Registry accepts access grants only from `EscrowManager`; `EscrowManager.settleAuction` only accepts calls from the wired `ConfidentialAuction` contract; reentrancy guard on payments | Platform address still controls fee bps and escrow wiring |
| Double sale | `soldExclusive` flag + `AlreadySold`; listing deactivated on sale | Off-platform resale of a revealed idea cannot be prevented by contract logic |
| Off-platform circumvention ("going direct") | Low 5% fee, escrow safety, reputation accrual, hidden deal price | Cannot be eliminated; mitigated economically, not cryptographically |
| Platform key compromise | No user document keys held server-side by design; no private keys in repo | Platform address controls listing fee / fee bps / escrow wiring |
| Metadata inference | Public fields limited to category, hook hash, prices, timestamps | Category + timing + price ladder can still hint at the idea's domain |

## Known limitations (explicit)

1. **Settle is KMS-verified on-chain (v2).** `settle()` checks Zama KMS signatures via `FHE.checkSignatures` and binds payment to the winning bid (`msg.value == winningCents * weiPerCent`); evidence in `hardening-v2-evidence.json`.
2. **Ciphertext hosting is pinned on Pinata in production (since 21/12/2026)**, so buyers fetch by CID from any machine; the local vault is only a labelled fallback if the provider is unreachable. Per-buyer wrapped-key delivery is live; automated threshold release is not.
3. **Payments are native tBNB, not a confidential token.** Bid amounts are FHE-encrypted; unlock payments, settlement, and collateral are public transfers. Confidential-token (cUSDT-style) settlement is planned once BSC-testnet token addresses are verified from official sources.
4. **Winner-default path:** if the winner does not settle within 7 days, anyone can cancel with the same KMS proof — losers refund in full, winner collateral slashes to the seller.
5. **`settleAuction` caller restriction** to the wired auction contract is enforced (see threat model).
6. **Legal IP:** payment grants access plus commercial rights under the parties' deal terms; the contracts record the transaction but do not by themselves effect automatic global IP title transfer.
7. **Testnet only.** No mainnet deployment; Zama Protocol on BSC mainnet was announced as forthcoming (2027) at verification time.
8. Source verification: all three contracts are exact-match verified on Sourcify (chain 97); Sourcify forwarded verification to BscScan, whose display status is not yet independently confirmed.

## Roadmap

1. ~~On-chain KMS proof verification, payment binding, `settleAuction` caller restriction, collateral timeout/slashing~~ — shipped in hardening v2 (19/12/2026).
2. Confidential-token settlement so amounts paid are encrypted, not just amounts bid.
3. Threshold/KMS automated key release gated by on-chain access level (seller-online wrapped delivery is live).
4. Private deal room (encrypted negotiation), reputation, multi-tier licensing.
5. Idea bounties, royalty marketplace, corporate subscriptions, agent API.

## Hardening v2 settlement flow (19/12/2026)

closeAuction -> public decryption (winner index + winning cents only) ->
winner calls settle(abiEncodedCleartexts, decryptionProof) with
msg.value == winningCents * weiPerCent -> contract verifies KMS signatures
on-chain (FHE.checkSignatures) -> escrow 95/5 split -> exclusive access.
If winner does not settle within 7 days, anyone cancels with the same proof:
losers refund, winner collateral slashes to seller. Losing bids are never
decrypted. See docs/hardening-v2-evidence.json for live testnet tx evidence.
