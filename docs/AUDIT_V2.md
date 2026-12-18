# IDEA MARKETPLACE — Phase 0 Audit (V2 Baseline)

**Audit date:** 18 December 2026
**Scope:** Code-and-documentation audit of the repository as found: `frontend/` (Next.js), `contracts/` (Hardhat/Solidity), `deployment.json`, `README.md`, `PROGRESS.md`, `BUILD_PLAN.md`, `DEMO_LINK.md`, and `docs/`.
**Method:** Static inspection of source code and project records only. No code was changed for this audit other than adding this file. Contract tests, frontend builds, and live BSC testnet state were **not re-executed or re-queried** in this audit; on-chain evidence below is therefore labelled as *recorded in the repository*, not independently re-verified here.
**Purpose:** Establish an honest V1 baseline before V2 work on the investment-dossier Detail page, Explore, Scoring, Hunter, Deal Room, Bounty, Journal, reputation, and privacy.

## Executive verdict

The project has a real, narrow confidential-finance core — Zama FHE sealed bids on BSC testnet, an on-chain idea registry with hash commitments, paid access levels, and a 95/5 payment split — surrounded by a polished five-route marketplace UI. It does **not** yet have most of the V2 product surface: there is no investment dossier, no real scoring system, no Hunter, no Deal Room, no Bounty, no Journal, and no reputation system. Those words appear only as roadmap items or as hard-coded demo fields.

The most important audit finding is that the core is **not safe to carry real value in its current form**, even on testnet terms: auction settlement trusts unverified caller-supplied winner/amount values and an arbitrary payment amount, and `EscrowManager.settleAuction` can be called by anyone for any winner. Content delivery after payment is also not implemented for real (non-demo) listings: paying for Level 1/2 changes an on-chain access flag, but no document layer is actually delivered or decrypted in the UI. V2 should therefore harden settlement and content delivery before adding surface area.

## Deployed contracts (source: `deployment.json`)

Network: BSC testnet, chain ID **97**. Deployer recorded in `deployment.json`: `0x17530d230CD746CDfb190192D16CCB99dC90d939`.

| Contract | Address | Deploy tx (recorded) |
|---|---|---|
| `IdeaRegistry` | `0xe6cecd1276ecaa73a7578aca181617526c9b1a62` | `0x8904c86efc24e18e731bfbb094f533ed2f8f97b4c5eb5329cc3db5af8751180d` |
| `EscrowManager` | `0x7febab6507695e7ad21fc26dac1744bd9e244c80` | `0x6663953a3eeed9c1c8a83cd7d6b107e5cc8165d7d9ed8456fc78f0b8254f933a` |
| `ConfidentialAuction` | `0x36791781aec2199e9954691b797d141d6d4b8ec4` | `0x8b44424c3fcebbe2f368c2708eb92196268d973cbf9e6cb48c7a5cebd2dbda34` |

`frontend/.env.example` carries the same three addresses, and the frontend reads addresses from `NEXT_PUBLIC_*_ADDRESS` environment variables (`frontend/lib/contracts.ts:3-6`); no deployment address is hard-coded in application logic. `README.md` and `PROGRESS.md` additionally record Sourcify exact-match source verification for all three contracts on chain 97, with BscScan display status explicitly *not* independently confirmed. This audit did not re-check Sourcify or BscScan.

Recorded on-chain evidence in `README.md` / `PROGRESS.md` / `docs/test-10-rounds.md` (not re-verified here): listing, Level 1/2 unlocks, auction creation, two encrypted bids ($2,000 / $5,000 against a $1,000 reserve), then close / public-decrypt / settle / collateral refunds for auction #1, plus a scripted 10-round testnet run (120 transactions, `nextIdeaId` reaching 27 and `nextAuctionId` reaching 12). The local Hardhat suite has 6 tests (`contracts/test/IdeaMarketplace.ts`) covering listing, fee/category rejection, Level 1/2 unlock with 95/5 split, fixed-price purchase, a three-bid FHE auction lifecycle, and below-reserve settlement rejection; per project records these run on the local FHEVM mock/cleartext stack, not on BSC testnet.

## Status definitions

- **Working** — implemented in code and wired end-to-end (UI → contract or contract logic complete), consistent with recorded evidence.
- **Partially working** — real code path exists but is incomplete, capped, one-directional, or only usable via scripts.
- **Mocked / demo** — hard-coded or seeded data presented in the UI (labelled DEMO where the code does so), or a visual stand-in with no backing logic.
- **Broken** — code exists but cannot achieve its stated purpose as written, or contradicts its own documentation.
- **Missing** — no route, contract function, data model, or UI for the feature.

## V2 feature matrix

| V2 area | Status | What actually exists today |
|---|---|---|
| Detail — investment dossier | **Partially working / mostly missing** | `/idea/[id]` shows category artwork, status, access-level progress, Level 1/2/3 price tiers, on-chain proof fields (registry/escrow addresses, seller, content/hook hashes, ciphertext URI, listed-at), a seller card, a generic 4-step timeline, and related demo ideas. There is no investment dossier: no thesis, market size/TAM, revenue model, valuation, comparables, risks, milestones, team, traction, rights/licence terms, or due-diligence checklist as structured data. The only investment-adjacent content is free text inside the sealed document template (market opportunity, roadmap) and demo preview text. For non-demo ideas the document section is a list of locked section names. |
| Explore | **Working, with caps** | `/explore` reads `nextIdeaId` + `getIdea` from `IdeaRegistry`, with text search, 15-category filter with counts, status filter, price-range filter per level, DEMO-only filter, sorting (newest / price / quality), and grid-large / grid-small / list view modes persisted to `localStorage`. Caps: only the first 50 idea IDs are ever read (`frontend/app/explore/page.tsx:61-66`), there is no pagination or indexer, search only matches hook/category/ID/seller label, and real (non-demo) listings have no readable hook (see Demo vs on-chain data). |
| Scoring | **Mocked / demo** | A "quality" score (74–92) exists only as hard-coded numbers in `frontend/lib/demoIdeas.ts` for demo ideas 1–6. Non-demo listings get `quality: null` and an honest "not scored" label (`frontend/lib/listing.ts:12`). There is no scoring model, methodology, reviewer flow, AI scoring, on-chain score field, or score history. Sorting/filtering by quality therefore only ranks demo rows. |
| Hunter | **Missing** | No route, contract, data model, matching, alerts, watchlist, saved searches, or buyer-demand ("hunter") concept anywhere in frontend, contracts, or docs beyond roadmap-adjacent mentions. |
| Deal Room | **Missing** | No private negotiation, messaging, offers, counter-offers, term sheets, or encrypted chat. Listed as future work in `README.md` roadmap item 4 and `BUILD_PLAN.md` Phase 2. The only deal paths are fixed-price `buyFull` (contract-only, not wired in UI) and the sealed-bid auction. |
| Bounty | **Missing** | No bounty posting, escrowed rewards, submissions, judging, or payouts. Roadmap only (`README.md` item 5, `BUILD_PLAN.md` Phase 2). |
| Journal | **Missing** | No idea journal, updates, milestones log, or seller posting. Roadmap only (`BUILD_PLAN.md` Phase 2). The Detail "deal timeline" is four generic steps derived from `createdAt`/`active`/`soldExclusive`, not a journal. |
| Reputation | **Mocked / demo** | Demo ideas carry `seller: "demo-creator"` and `deals: 0`; the Detail seller card shows those demo values or "—" for real listings. There is no profile, rating, review, deal-history aggregation, verification, or reputation field in any contract. Seller identity on-chain is just the creator address. Documentation claiming Level 0 includes "seller reputation" (`README.md`, `docs/ARCHITECTURE.md`) overstates the implementation. |
| Privacy | **Partially working** | Real: FHE-encrypted bid amounts and winner index until close; losing bids never made decryptable; no plaintext document on-chain; events carry no bid amounts. Not private: bidder/buyer/seller addresses, bid count and timing, reserve price, collateral, all level/full prices, unlock and settlement payment amounts (in events and transfers), category, timestamps, and ciphertext URI. Winning amount and winner become public at close/settle by design. See the FHE/AES sections and security concerns. |

## Working

- **Wallet connection (injected only).** wagmi + injected connector, BSC testnet (97) only, network-switch prompt (`frontend/lib/wagmi.ts`, `frontend/components/ConnectWallet.tsx`). No WalletConnect or other connectors.
- **Idea listing.** Submit form (10 required fields, 4 steps, category picker, price inputs) encrypts the document client-side, computes keccak256 content/hook commitments, reads the live `listingFee`, and calls `IdeaRegistry.listIdea` with the exact fee (`frontend/app/submit/page.tsx:55-84`). Registry stores creator, hashes, ciphertext URI, category 0–14, three prices, timestamp, active/sold flags; creator starts at access level 3 (`contracts/contracts/IdeaRegistry.sol:60-91`).
- **Explore / Home live counts.** Home reads live idea/auction counts from `nextIdeaId`/`nextAuctionId`; Explore reads real listings with filters/sort/view modes as described above. Loading, RPC-error, and empty states are separated so demo data is not presented as live during load/error.
- **Level 1/2 unlock payment.** Detail page calls `EscrowManager.unlockLevel` with the exact on-chain price; the contract rejects wrong payment, inactive listings, and double unlock, splits 95/5 (fee 500 bps default), and grants access atomically (`contracts/contracts/EscrowManager.sol:46-56`). Access level is read back from chain and displayed.
- **FHE sealed bidding (placement).** Auctions page reads a real auction by ID (idea, seller, reserve, collateral, bidder count, end time, closed/settled), encrypts the bid via the Zama SDK, and calls `placeBid` with the exact on-chain collateral (`frontend/app/auctions/page.tsx:64-89`). Contract enforces one bid per address, exact collateral, and bidding window.
- **Contract-level fixed-price sale and auction lifecycle.** `buyFull`, `createAuction`, `closeAuction`, `settle`, and `refundCollateral` exist and are covered by local tests and recorded scripted testnet runs — but see Partially working: most are not reachable from the UI.
- **Internationalisation.** EN/FR/ZH/VI UI strings across six locale modules plus localised category names, persisted language choice. Demo listing content itself remains English.
- **Access-control spine.** Only `EscrowManager` may grant access or mark an exclusive sale in the registry (`NotEscrow` otherwise); double exclusive sale reverts (`AlreadySold`); escrow payment entry points are reentrancy-guarded.

## Partially working

- **Auction lifecycle in the UI.** The Auctions page can only *place* a bid on an auction ID typed by the user (default `"1"`, which project records say is already settled). There is no UI to create an auction, close it, publicly decrypt the winner, settle, or refund collateral, even though `createAuction`/`closeAuction`/`refundCollateral` appear in the frontend ABI (`frontend/lib/contracts.ts:43-64`) — they are never called. The ABI also lacks `settle`, `bidderAt`, `hasBid`, `collateralOf`, and the encrypted-handle getters, so a full UI lifecycle is impossible without ABI additions. Lifecycle completion today requires the scripts in `frontend/scripts/` (`place-bids.mjs`, `settle-auction.mjs`, `test-10-rounds.mjs`).
- **Level 3 acquisition in the UI.** `buyFull` is in the escrow ABI but never called; the Detail Level 3 button is just a link to the generic `/auctions` page (not to a specific auction for that idea), and the full price is labelled as a reserve price. A buyer cannot complete a fixed-price purchase or discover which auction belongs to an idea from the Detail page.
- **Progressive disclosure.** Payment and access-flag mechanics work; content delivery does not (see Broken). Disclosure is therefore a paywall flag, not a disclosure system, for real listings.
- **Explore scale and metadata.** First-50-IDs cap, no pagination/indexer, no readable hook/title for real listings, quality/deals only for demo rows, and Home "featured" is always the six demo ideas regardless of live listings (`frontend/app/page.tsx:102`). Live counts include demo seeds and the 20 scripted test listings recorded in `PROGRESS.md`, so counts are not a measure of organic supply.
- **Transaction feedback.** Write calls report success with the transaction hash returned by the wallet; the UI does not wait for receipts or refetch access level / listing state afterwards, so displayed state can lag the chain until a manual reload.
- **Static hosting.** Static export pre-renders detail pages for IDs 1–100 only (`frontend/app/idea/[id]/layout.tsx`); higher IDs need a rebuild on static hosting. Explore's 50-ID cap is the tighter limit in practice.
- **Submit pricing model.** The UI requires all three prices > 0, so the contract's "auction-only" mode (`fullPrice = 0`) cannot be created from the UI, and there is no UI for reserve price, auction duration, or collateral.

## Mocked / demo

- **Six demo ideas (IDs 1–6)** in `frontend/lib/demoIdeas.ts`: hook, title, preview, five document sections, quality score, seller label, deal count, and USD level/reserve figures are hard-coded public demo content. On-chain entries for IDs 1–6 store only hash commitments and `demo://seed/...` URIs (per `PROGRESS.md`). The UI labels these DEMO, which is good practice, but several surfaces still present demo values in product positions: quality rings, seller card, related-ideas rail (always demo), Home featured rail (always demo).
- **Demo document sections are fully readable at Level 0** on the Detail page (`frontend/app/idea/[id]/page.tsx`, demo branch renders all five sections unconditionally), while title/preview are gated by access level. For public demo content this leaks nothing real, but as a product demonstration it contradicts the progressive-disclosure story.
- **No-contract fallback.** When contract addresses are not configured, Explore/Home fall back to demo listings with invented USD prices (`frontend/lib/listing.ts:34-35`: Level 1 fixed at ≈$0.10, Level 2/reserve from demo fields). Detail/Auctions/Submit show "not deployed" states instead.
- **Category artwork** is generated gradient/icon art per category, not seller media. There are no listing images, attachments, or file uploads anywhere.
- **Seller/deal/quality signals** for demo rows, and the generic deal timeline, are presentation stand-ins with no backing data.

## Broken

- **Paid content is never delivered for real listings.** Unlocking Level 1/2 reveals content only if the idea is a demo idea (`reveal: demo && myLevel >= 1 ? demo.title : null`, and likewise for preview). For a real listing, the buyer pays, the access flag changes, and nothing is shown, fetched, or decrypted. `decryptDocument` (`frontend/lib/crypto.ts:29-39`) is dead code — never imported or called. Level 3 likewise delivers no document or key.
- **Ciphertext is not retrievable by anyone but the submitter's browser.** Submit stores the encryption bundle in `localStorage` under `local-vault://<contentHash>` and puts that URI on-chain (`frontend/app/submit/page.tsx:68-70`). No IPFS/object storage, no key wrapping, no per-buyer release. Clearing browser storage destroys the only copy; a buyer on another device can never obtain the document through the product.
- **Settlement does not verify the auction result** (detailed under Security): `settle` accepts caller-supplied `winnerIndex`/`winningCents` and an arbitrary `msg.value`, so the recorded "winner pays the winning bid" flow is a convention, not an enforced property.
- **Documentation drift.** `README.md`, `docs/ARCHITECTURE.md`, and `docs/DEMO.md` still state that testnet close/settle/refund are "pending" / "not claimed yet", while `PROGRESS.md` records them completed for auction #1 plus 10 further rounds. `docs/zama-bsc-verification.md` still contains pre-deployment statements ("not yet deployed to BSC testnet"). `DEMO_LINK.md` says the GitHub repo does not exist and Vercel is not deployed, while the final section of `PROGRESS.md` records a production Vercel URL and public repo — and the two files do not agree on the URL. This audit does not assert which hosting URL is live; the records contradict each other and must be reconciled before submission. `README.md`/`docs/DEMO.md` also describe unlocks revealing title/preview layers and Level 0 including seller reputation, which is only true for demo content / not implemented (see above).

## Missing

Beyond the V2 matrix (Hunter, Deal Room, Bounty, Journal, reputation, scoring, investment dossier), the following are absent entirely:

- Backend/API/database/indexer of any kind; all state is chain reads, `localStorage` (language, view mode, document vault), and hard-coded demo data. No accounts, profiles, notifications, watchlists, saved items, or transaction history view (`BUILD_PLAN.md` MVP items "pseudonymous profile" and "transaction history" are not implemented; My Vault/Profile routes do not exist — the app has exactly five routes: `/`, `/explore`, `/idea/[id]`, `/submit`, `/auctions`).
- Content hosting and key release (IPFS/object storage, envelope encryption, per-level documents/keys).
- Confidential-token settlement (cUSDT-style); all payments are native tBNB. No stablecoin, no fiat, no price oracle — bid amounts are USD cents by convention while payment is an unrelated wei amount chosen at settlement.
- Disputes, refunds for non-delivery, arbitration, moderation/reporting, takedown, KYC/identity, licensing/royalty terms, and any legal-terms recording. Contracts record payment and access only; they do not effect IP title transfer (correctly disclaimed in `README.md`).
- Frontend tests and CI configuration; contract tests cover only the happy paths plus a few rejections (no unauthorized-settle, locked-collateral, or admin-abuse cases).
- Auction discovery (list of live auctions), seller dashboard, and any way to find an idea's auction from its Detail page.

## Where FHE is real — and where it is not

**Real FHE (Zama Protocol on BSC testnet):**

- Client-side bid encryption: `frontend/lib/fhe.ts` uses `@zama-fhe/sdk` 3.9.2 with the `bscTestnet` preset (chain 97) to encrypt a USD-cents amount as `euint64` with an input proof bound to the auction contract and bidder.
- On-chain homomorphic comparison in `ConfidentialAuction.placeBid` (`contracts/contracts/ConfidentialAuction.sol:94-111`): `FHE.fromExternal` converts the external handle, `FHE.gt` compares against the encrypted highest bid, `FHE.select` updates the encrypted leader and encrypted winner index, `FHE.allowThis` retains contract access, `FHE.allow(bid, msg.sender)` lets a bidder decrypt only their own bid.
- Winner-only reveal: `closeAuction` calls `FHE.makePubliclyDecryptable` on exactly two handles — encrypted highest bid and encrypted winner index (`ConfidentialAuction.sol:118-126`). Losing bid handles are never made decryptable. `BidPlaced` events carry no amount.
- The contract inherits `ZamaMultiChainConfig` from `@fhevm/solidity` 0.14.9, which contains the BSC testnet configuration; recorded testnet bids and public decryption (auction #1 and the 10-round run) are consistent with real FHE rather than simulation. Local unit tests, by contrast, run on the FHEVM mock/cleartext stack and prove logic only.

**Not FHE / not confidential:**

- Everything else financial: listing fee, Level 1/2 prices and payments, full price, reserve price (public by design), collateral amounts, settlement `msg.value`, and the 95/5 split are plaintext native-tBNB values, visible in state, transfers, and events (`LevelUnlocked`, `FullPurchased`, `AuctionSettled` all emit amounts).
- Identities and metadata: seller, bidders, buyers, bid count, timing, category, prices, hashes, ciphertext URI.
- The winning amount and winner identity become public at close/settle (public decryption + `bidderAt` + settlement transaction). Only losing amounts stay hidden.
- Document confidentiality is AES, not FHE (next section). There is no FHE scoring, FHE matching/Hunter, encrypted offers, or confidential token anywhere.

## Where AES is used — and its limits

- `frontend/lib/crypto.ts:14-27`: on Submit, the whole 10-field document (title, hook, and all sections in one blob) is encrypted in the browser with AES-256-GCM via WebCrypto, random 256-bit extractable key, random 12-byte IV. `contentHash = keccak256(plaintext)` and `hookHash = keccak256(hook)` go on-chain with the `local-vault://` URI.
- The returned bundle — ciphertext, IV, **and the raw key in base64** — is stored together in `localStorage` (`frontend/app/submit/page.tsx:70`). AES therefore protects the document only against parties who never access that browser profile; anyone with local storage access (including any XSS on the origin) gets key and ciphertext together. It provides no buyer-side protection because buyers never receive ciphertext or key.
- There are no per-level keys or documents: Level 1 title, Level 2 preview, and Level 3 full text are not separately encrypted, so even a future key-release flow cannot disclose layers independently from the current single-blob format without re-encryption.
- No AAD binding (idea ID, seller, category, level) on the GCM encryption; unsalted keccak256 commitments allow guess-and-verify against candidate plaintexts/hooks.
- Base64 encoding uses `String.fromCharCode(...bytes)` spread (`crypto.ts:11`), which will throw on large documents (call-stack/argument limits); there is no chunking, file support, or size limit handling.

## Demo data vs on-chain data

| Data | On-chain (real) | Demo / hard-coded |
|---|---|---|
| Idea existence, creator, category, prices, timestamps, active/sold | `IdeaRegistry.getIdea` | — |
| Hook / title / preview / document text | Only `hookHash`/`contentHash` commitments; hook text is **not stored anywhere retrievable** for real listings | Full text for IDs 1–6 in `demoIdeas.ts`; Explore/Detail substitute it by ID |
| Quality score, seller name, deals closed | Not stored; UI shows null/"—"/short address | Hard-coded per demo idea (`demo-creator`, deals 0, quality 74–92) |
| Access level per buyer | `accessLevel` mapping, granted only via escrow payments | Demo content visibility keyed off the real access flag, but content itself is local |
| Auction state (reserve, collateral, bidder count, times, closed/settled) | `ConfidentialAuction.getAuction` | — |
| Bid amounts | FHE ciphertext handles only; winner amount publicly decryptable after close | Demo USD figures in `demoIdeas.ts` are display prices, not bids |
| Counts on Home | `nextIdeaId - 1`, `nextAuctionId - 1` (includes demo seeds + scripted test listings/auctions) | Featured rail is always the 6 demo ideas |
| Prices when contracts unconfigured | — | Invented USD labels in `listing.ts` |

Practical consequence: a real user-submitted idea appears in Explore as "Sealed idea #N" with category, prices, and seller address, but no hook, no score, and no readable content at any level. The marketplace is only legible for the six seeded demo ideas.

## Security concerns

Severity is judged for a value-bearing deployment; on BSC testnet with test funds the impact is reputational/correctness rather than financial, but V2 must not inherit these.

### Critical

1. **Anyone can settle any idea to anyone for free.** `EscrowManager.settleAuction(ideaId, winner)` (`EscrowManager.sol:71-76`) has no caller restriction, no active/existence check, and accepts any `msg.value` including 0. Any address can mark any idea exclusively sold to any winner, grant them Level 3, deactivate the listing, and block legitimate sales/auctions. It can even create a "sold" ghost record for a non-existent idea ID via `markExclusiveSold`. This was already noted in `docs/ARCHITECTURE.md`; it remains unfixed in code.
2. **Auction settlement verifies nothing.** `ConfidentialAuction.settle` (`ConfidentialAuction.sol:134-149`) trusts caller-supplied `winnerIndex` and `winningCents`: no on-chain KMS decryption-proof verification, no binding between `winningCents` and the wei actually paid, no minimum payment. Any bidder can claim to be the winner (supplying their own index and an invented amount ≥ reserve), pay 0 wei, and take exclusive ownership. The honest flow (public-decrypt, then settle) is unenforced. This is the single largest gap between the FHE story and the settlement reality.

### High

3. **Collateral can be locked forever.** `refundCollateral` requires `settled == true` (`ConfidentialAuction.sol:152-161`). If the winning bid is below reserve, the winner never settles, the idea is sold/deactivated through another path, or there are multiple auctions for one idea and another settles first, every bidder's collateral is permanently locked. There is no cancel, timeout, failed-auction state, or slashing/forfeit path — so winner default is also unpunished beyond locking everyone's funds, and collateral is never applied toward the purchase price.
4. **"Escrow" holds nothing and delivery is unguaranteed.** Unlock/buy/settle split funds to seller/platform instantly in the same transaction. There is no holding period, delivery confirmation, dispute window, or refund. Combined with missing content delivery, a buyer can pay and receive literally nothing, with no on-chain recourse.
5. **Document key stored with ciphertext in `localStorage`** (see AES section): single point of compromise and single point of loss; no recovery, no transfer to buyers.

### Medium

6. **Admin powers are unilateral and partly silent.** Platform can repoint `escrowManager` at any time (`IdeaRegistry.sol:50-53`) — a replacement escrow could grant access/mark sales arbitrarily; can change `listingFee` without bound (`:55-58`); can raise the escrow fee to 20% (`EscrowManager.sol:38-43`) despite the marketed 5%. `setEscrowManager`/`setListingFee` emit no events. No pause, ownership transfer, or timelock.
7. **Auction creation is unconstrained.** Zero duration, zero collateral, zero reserve are accepted; multiple concurrent auctions per idea are allowed; the seller may bid in their own auction (no `msg.sender != seller` check); Sybil bidding is limited only by collateral, which may be zero. Ties go to the earlier bidder (`FHE.gt` is strict) — reasonable, but undocumented. Closing a non-existent auction ID is not explicitly rejected (its `endTime` is 0). A no-bid auction reveals encrypted 0 / index 0, indistinguishable from a genuine zero bid by bidder 0.
8. **Registry input validation is minimal.** Zero content/hook hashes, empty or oversized ciphertext URIs, zero prices (free Level 1/2 unlocks via direct contract calls), and inverted price ladders are all accepted. The creator can `deactivate` at any time, including mid-auction or after buyers paid for levels; there is no reactivation, price update, or transfer.
9. **Push-payment denial of service.** `_split` and the listing-fee transfer use `.call` to seller/platform and revert the whole transaction if the recipient rejects payment (`EscrowManager.sol:78-89`, `IdeaRegistry.sol:86-89`). A seller contract that rejects native transfers makes its listings un-unlockable/unbuyable. No pull-payment/withdraw pattern. State updates also happen after external calls in escrow flows (mitigated for escrow entry points by the reentrancy guard, but callbacks can still e.g. deactivate the idea mid-unlock, after which access is still granted).
10. **Privacy leakage beyond bids.** Public reserve, prices, collateral, payment amounts in events, bidder/buyer/seller address linkage, bid timing/count, category/timestamp metadata, and unsalted hash commitments. Winning price becomes permanently public. This is materially weaker than a "confidential deal price" claim for fixed-price and unlock flows.

### Low / correctness

11. `unlockLevel` allows buying Level 2 without Level 1; `buyFull` allows the creator to buy their own idea (paying the platform fee); `grantAccess` accepts levels above 3 if ever called with them (only reachable via a replaced escrow today).
12. Frontend write paths do not re-check chain ID at click time (the connect button prompts switching, but page actions remain enabled), do not wait for receipts, and surface raw wallet/RPC error messages to users.
13. Explore's 50-ID read cap and static-export 100-ID cap silently truncate the catalogue; Home counts include seeds/test data.
14. No frontend tests, no CI, contract tests do not cover the critical paths above (unauthorized `settleAuction`, false-winner `settle`, zero-payment settle, locked collateral, admin repointing).

## Implications for V2 (audit recommendations, not implemented here)

1. **Fix settlement before features:** restrict `settleAuction` to the auction contract; verify KMS decryption proofs on-chain in `settle` and bind paid amount to the winning bid (or move to confidential-token settlement with an enforced amount); add failed-auction/timeout/cancel paths so collateral is always recoverable, plus a winner-default rule.
2. **Make disclosure real:** hosted ciphertext (IPFS/object storage), per-level encrypted documents, envelope key release gated by on-chain access, and a Detail page that actually decrypts what the buyer paid for. Until then, do not claim progressive disclosure for non-demo listings.
3. **Give real listings a public layer:** store or index the safe Level 0 hook/metadata (on-chain or via an indexer/metadata service) so Explore/Detail are legible beyond demo IDs 1–6; add pagination/indexing past 50 listings.
4. **Build V2 surfaces on real data models:** investment-dossier fields, a defined scoring methodology (who scores, from what evidence, how disputes work), reputation derived from indexed deal history, and only then Hunter/Deal Room/Bounty/Journal. Demo quality/seller/deals fields should be removed or clearly quarantined so they cannot be mistaken for the V2 systems.
5. **Reconcile the documents:** update README/ARCHITECTURE/DEMO for completed testnet lifecycle, correct Level 0/reputation and unlock-reveal claims, refresh the Zama verification note, and settle on one verified demo URL/repo status across `PROGRESS.md` and `DEMO_LINK.md`.
6. **Add adversarial tests** for every Critical/High item above before any redeployment, and treat the current deployment as a testnet proof-of-concept that must be redeployed, not upgraded in place (contracts are non-upgradeable).

## Files inspected

`deployment.json`; `README.md`; `PROGRESS.md`; `BUILD_PLAN.md`; `DEMO_LINK.md`; `docs/ARCHITECTURE.md`; `docs/DEMO.md`; `docs/zama-bsc-verification.md`; `docs/test-10-rounds.md`; `docs/ui-research.md` (grep-level); `contracts/contracts/{IdeaRegistry,EscrowManager,ConfidentialAuction}.sol`; `contracts/test/IdeaMarketplace.ts` (test inventory); `contracts/hardhat.config.ts`; `contracts/ignition/modules/IdeaMarketplace.ts`; `contracts/package.json`; `frontend/package.json`; `frontend/.env.example`; `frontend/next.config.ts`; `frontend/app/{page,explore/page,submit/page,auctions/page}.tsx`; `frontend/app/idea/[id]/{page,layout}.tsx`; `frontend/components/{Nav,ConnectWallet,Providers,IdeaCard,IdeaList,ui}.tsx`; `frontend/lib/{contracts,crypto,fhe,listing,wagmi,categories,demoIdeas}.ts`. Environment files containing only public `NEXT_PUBLIC_*` values were checked for key names; no secrets were read or reproduced.
