# Advisor T1–T8 report — 25/12/2026 (T6/T7 deployed after Le approval)

Le approved T6 deploy + T5 option (b) 25/12/2026. New
ConfidentialAuctionV3 `0xbdc27678b8d97b38aac80d488cc13429893e4616`
deploy tx `0x79a29d642229590e775c6d6ebf12eb82b2372be51d181d9107a8ecc626c5d510`,
Sourcify exact_match; T7 E2E pass:true in docs/v3-auction-t6t7-evidence.json
(auction #1, 3 bids, finalize 0x7e052eb39bc566994e28227be9fb5f4f661606416b764b9af36e530be1044398,
winner file sha256 match, loser ACL-blocked, collateral refunded).
Previous contract 0x19268f6393cb60ec9f5c3fd99f2cc91007cf2181 = history.
Description vs code: T1/T2/T3/T4 descriptions all matched the code
(cancelExpired accepted PendingSettlement; AlreadyBid locked re-bids;
panels wrapped a flat 100 cUSDC; web never called createAuction).

## T1 (P0) Winner who paid cannot lose collateral — DONE local
- `cancelExpired` only from `AwaitingSettlement`; PendingSettlement exits
  via `finalizeSettlement` or `refundPaymentTimeout`.
- `refundPaymentTimeout`: refund + `settleDeadline = max(old, now +
  settleWindow)`, max 2 extensions; third timeout → new state
  `SettlementTimeout` (10), payment refunded, all collateral reclaimable,
  no slash. Short-payment finalize does not extend.
- Tests first: 5 new tests failed on old code (6 old passing), then pass.

## T2 (P0) Under-collateralised bid can top up / re-bid — DONE local
- Same wallet may `placeBid` again before endTime; collateral accumulates
  (`total = old + new`), `valid = total >= collateral && bid <= MAX_BID`.
- `bidderIndex` stored; no double push; bidderCount unchanged on re-bid.
- Recorded bid monotonic per bidder (raise only, stated on UI, 4 languages).
- Slash capped at `collateral`; excess returned to defaulting winner.
- Own collateral/best-bid handles ACL-granted + view getters so UI can
  decrypt and send a zero top-up when already sufficient.
- Gas (local Hardhat): first placeBid 1,934,582; re-bid 1,851,072.
  HCU: **CHƯA ĐO** (no HCU meter in local plugin output).

## T3 (P0) Fund only the shortfall — DONE local
- `lib/cusdcPlan.ts` (pure, unit-tested) + `lib/cusdcFunding.ts`:
  user-decrypt encrypted cUSDC balance, mint/approve/wrap only the
  shortfall, skip all three when covered, operator only if missing.
- Both panels list signing steps before sending and mark running/done;
  retry re-reads balances so completed steps are not repeated.

## T4 (P0) Create V3 auction from web — DONE local
- Submit: "Sell by level" vs "Sealed auction" choice; duration
  60s–90d, reserve/collateral > 0 cUSDC, ≤ MAX_BID; reuses encryption,
  images/files; 12 key chunks encrypted for `AUCTION_V3_ADDRESS`;
  `createAuction` added to `auctionV3Abi`; success shows auction id
  (from AuctionCreatedV3 log) + BscScan link, button then disabled/dimmed.
- Auction panel: select auction by ID (or latest); winner can decrypt
  and download document/images/files on the web.
- Double-listing fix (owner report, V3-8/V3-9): submit button disabled
  whenever phase ≠ 0, dimmed at phase 3 ("✓ Listed — done"), hard
  submit lock set before first await, released only on failure.

## T5 (P1) Exclusive twice — option (b) APPROVED & implemented
- Le chose (b): UI/docs say full access / seller-promised exclusivity
  (holdback/dispute/reputation), no cross-contract lock, hash = existence
  not ownership/uniqueness, 4 languages. (a) shared lock = mainnet roadmap
  in docs/MAINNET_READINESS.md.

## T6 (P0) Redeploy + sync — DONE (approved)
- Deployed + Sourcify exact_match (BscScan page linked; Sourcify is the
  verified source record). Address synced in contracts.ts (footer/Trust/
  Judge/Evidence via constant), README, V3 doc; old contract/evidence
  labelled history. Vercel env override, if set, must equal new address —
  verified via live bundle after push.

## T7 (P0) Real-run evidence on new contract — PASS
- Auction #1 on new contract: create, 3 sealed bids + collateral, close,
  reveal winner/reserve only, settle encrypted, finalize paidEnough=true,
  collateral refunded x3, winner L3 key/document/file sha256 match, loser
  ACL-blocked. Evidence page tx list updated to these txs. Judge 3-deals
  L1/L2/L3 evidence pass:true (25/12 morning, layer contract unchanged).

## T8 (P1) Submission package — draft done
- Judge page already: 3 evidence links + Try-it at top. Seed/V2 numbers
  labelled next to the figures (p0.seedLabel).
- Video script + X thread draft: `docs/T8_VIDEO_AND_X_THREAD.md`
  (owner films/posts himself).

## Test results (real, local, 25/12/2026)
- Contracts: `npx hardhat test` → **63 passing** (was 58; +5 T1/T2).
  Auction file alone: 11 passing. Reproduction run before fix:
  6 passing / 5 failing.
- Frontend: `npm test` → **48 passing** (was 45; +3 funding-plan).
- `npx tsc --noEmit` → clean. `npm run build` → success (all routes).

## Risks / not verified
- Create-auction/winner-download web flows compile/build; auction creation
  + winner decrypt proven via script E2E on new contract, not yet by Le
  signing in the web UI himself.
- BscScan source display not independently confirmed; Sourcify exact_match is.
- HCU not measured. No independent audit. Real users/revenue still 0.
