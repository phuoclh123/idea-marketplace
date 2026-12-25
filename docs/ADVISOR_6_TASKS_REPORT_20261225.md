# Advisor 6 tasks report — 25/12/2026

Base commit 3e04fb20f52a7a7aaa18e87e62b293d096fc30d6. Le approved push/deploy + testnet txs in this round. No contract change/redeploy.

## T1 Winner decrypts own bid — DONE
`bestBidHandle` already in `auctionV3Abi`. V3AuctionPanel: "Decrypt my bid"
button only when wallet has bid in selected auction; userDecryptHandles
(EIP-712 sign, no tx), 6 decimals; winner awaiting settlement gets settle
box pre-filled, editable, settling below decrypted bid blocked with reason;
0/empty handle shows invalid message, fills nothing; value cleared on
wallet/auction change, memory only (no localStorage/log); rejection/relayer
error shown with retry button. New strings 4 languages (locales/v37.ts).
Verified script-side on testnet (T4): A decrypted own 25/2, B own 30/2.
Web-UI signing by Le himself: CHƯA KIỂM.

## T3 Duplicate notice — DONE
Removed second unconditional `p0.completed` line; loading/error/empty/ready
each show one notice, retry kept on error.

## T2 Old auction address 0x19268f — audited, all history-labelled
- frontend/lib/contracts.ts comment: history — kept.
- README: previous = history — kept. docs/V3_CONFIDENTIAL_SETTLEMENT.md:
  previous (history) — kept; deploy-tx line split current/history (fixed).
- docs/v3-auction-e2e-evidence.json, judge-3-deals-evidence.json: historical
  evidence data — kept unchanged.
- deployment-v3-auction.json previousAuctionV3History — kept.
- scripts e2e-judge-3-deals/resume-judge-all: old address now labelled
  HISTORY with current address noted; not for new auctions.
- PROGRESS.md dated entry — historical log, kept. ADVISOR_T1_T8 report — kept.
No place describes the old contract as current.

## T5 Source verification — Sourcify exact, BscScan display CHƯA KIỂM
GET sourcify.dev/server/v2/contract/97/0xbdc27678…4616 (25/12/2026):
match=exact_match, creationMatch=exact_match, runtimeMatch=exact_match,
verifiedAt 2026-12-25T05:35:17Z. BscScan testnet page returned HTTP 403 to
our checker — display status not independently confirmed; README corrected
to say exactly that.

## T4 Re-bid on testnet — PASS (team-run)
Auction #2 on current contract, reserve 10 / collateral 2 cUSDC:
A bid 20 pull 1, A re-bid 25 pull +1, B bid 22 pull 2, B raise 30 pull 0.
bidderCount=2; own-decrypt A 25/2 B 30/2; winner B, meetsReserve=true,
paidEnough=true, access 3, winner key+file sha256 match, loser ACL-blocked,
collateral refunded both, winning amount not revealed on-chain.
Evidence docs/v3-auction-rebid-evidence.json (pass:true), txs on /evidence,
script frontend/scripts/e2e-auction-rebid.mjs.
Payment-reveal-timeout extension branch: revealWindow=1h on current
contract, not waited live — unit-test only: `npx hardhat test` 63 passing.

## T6 Submission package — drafted, Le films/posts
docs/SUBMISSION_PACKAGE.md: 3:00 script with time marks/screens/English
lines, 7-post X thread (each ≤280 chars, counted), honest-status wording,
4-link checklist with empty placeholders for video/X (CHƯA LÀM).

## Tests (real, 25/12/2026)
Frontend npm test 48 passing; tsc --noEmit clean; next build success;
contracts hardhat 63 passing. Live check after deploy in final report.
