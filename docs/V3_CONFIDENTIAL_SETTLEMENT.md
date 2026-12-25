# V3 confidential settlement + FHE key escrow (23/12/2026)

V3 runs in parallel; v2 contracts and evidence (87 ideas / 100 auctions / Auction #100) are untouched.

- IdeaMarketplaceV3 (BSC testnet 97): `0x3eb281bcf19952e0ac1a1cc3449c1610b73b6709`
- Deploy tx: `0xed35b000d8672ed55dfe39f3118bd55a7544d3847b1401800ab51657c5601246`
- Token: cUSDCMock ERC-7984 `0xbD875FBC6048461f703691793049Da082CeF9e78`; implementation `0xc2200ccdb8900a7678f0223528536332c2496795` bytecode contains selectors for setOperator/isOperator/confidentialTransfer(From)/confidentialBalanceOf/wrap (verified read-only 23/12/2026).
- Params: fee 5%, holdback 20% of seller proceeds, reveal 1h, holdback 7d, dispute 3d.

Mechanism: seller escrows AES-256 key chunks (3 levels x 4 euint64) under FHE at list time; buyer pays cUSDC via operator + confidentialTransferFrom; only paid-enough boolean is publicly decryptable; finalize verifies KMS proof, grants ACL key chunks up to purchased tier (seller need not be online), refunds excess/short-pay, splits 95/5 with 20% holdback; reveal timeout refunds buyer; dispute freezes holdback, platform silence defaults holdback to buyer.

Honest limits: tier prices are public so payment amount is inferable from price (confidentiality covers balances/transfer amounts/excess); ACL grants cannot be revoked so dispute recovers holdback, not full price; legacy v2 auctions remain tBNB, auction v3 settles in cUSDC (below); frontend integration is live on /judge, /evidence and every V3 idea detail page (V3Panel per listing: mint+shield -> operator -> openUnlock -> KMS finalize -> user-decrypt keys/document/sealed media; AttachmentGallery opens image #1 at Level 2 and images #2-5 + files at Level 3), and a real cUSDC end-to-end run completed 23/12/2026: idea #1 listed (tx 0xab99469e...), level 2 unlocked for exactly 5 cUSDC (openUnlock 0x8176f0d4..., finalizeUnlock 0xe4f9dd6e...), paid-enough=true, holdback 0.95 cUSDC, buyer decrypted level-1/2 key chunks matching on-chain commitments and the IPFS document, level 3 remained ACL-blocked, seller offline at delivery. Full record: docs/v3-e2e-evidence.json; scripts: frontend/scripts/e2e-v3-cusdc.mjs + finalize-v3-e2e.mjs. Local tests: 58 contract tests (44 v2 + 8 v3 unlock + 6 v3 auction), 44 frontend logic tests.

## Auction V3 — sealed bids + cUSDC collateral/settlement (23/12/2026)

- ConfidentialAuctionV3 current (BSC testnet 97, redeployed 25/12/2026 with T1/T2 fixes): `0xbdc27678b8d97b38aac80d488cc13429893e4616`
- ConfidentialAuctionV3 previous (history, 23/12/2026 evidence): `0x19268f6393cb60ec9f5c3fd99f2cc91007cf2181`
- Deploy tx (current): `0x79a29d642229590e775c6d6ebf12eb82b2372be51d181d9107a8ecc626c5d510`
- Deploy tx (previous contract, history): `0x29d5fde68fc5b7ce0bdb3668a870f0f1076833cc215547add7c13528366d9d51`
- Params: fee 5%, holdback 20% of seller proceeds, settle window 1d, payment reveal 1h, holdback 7d, dispute 3d.

Mechanism: seller escrows the 12 AES key chunks under FHE at auction creation. Bidders encrypt bid + collateral in one bundle; collateral is pulled in cUSDC via operator + confidentialTransferFrom and a bid only counts homomorphically if the full collateral arrived (effectiveBid = select(collateralEnough, bid, 0)), so an under-collateralised whale bid can never win or grief. At close only the winner index and a meets-reserve boolean become publicly decryptable — the winning amount is never revealed. The winner pays an encrypted amount; the contract checks paid >= encHighestBid homomorphically and reveals only that boolean; finalisation splits 95/5 with 20% holdback computed from the still-sealed winning amount, refunds excess and every bidder's exact collateral, and ACL-grants all key levels to the winner (seller offline). Winner default past the settle deadline slashes collateral to the seller encrypted; short payment refunds in full with retry; below-reserve refunds all collateral.

History — real team-run E2E 23/12/2026 on previous contract: auction #1, reserve 10 cUSDC, collateral 2 cUSDC, 3 sealed bids (team-disclosed 20/35/28 cUSDC for verification; on-chain only winner index 1, meetsReserve=true, paidEnough=true were revealed), winner paid 40 encrypted, finalize tx `0x9fd6da6711cede196946002455f1c8f080fe5f1687bf1f736bbb1de966914192`, state Holdback, access level 3, L3 key commitment match, IPFS document decrypted, loser key ACL-blocked, collateral refunded to all three. Full record: docs/v3-auction-e2e-evidence.json; script: frontend/scripts/e2e-auction-v3-cusdc.mjs. Live panel on /auctions, /judge and /evidence. This is team-run testnet evidence, not traction; no independent audit and no real users yet.

## Branch coverage on-chain — dispute / timeout / slash / reserve / collateral / race (23/12/2026)

Production windows (reveal 1h, holdback 7d, dispute 3d, settle 1d) cannot be
exercised live in one session, so parallel TEST instances of the same bytecode
were deployed with short windows and every previously local-test-only branch
was run for real on BSC testnet (97), team-run, 0 USD:

- IdeaMarketplaceV3-test `0xe4973f9a30bbaa774204d5d2d2052747d4cbcf28`
  (deploy tx `0xbbd9cd19e128ea307bd8dde835a53aa6d72d569c7db581bdc4bdbb4e26b54ace`;
  reveal 180s, holdback 150s, dispute 60s, fee 5%, holdback 20%)
- ConfidentialAuctionV3-test `0xad64058e33c2a537d59c697b4cb8234d0cd61770`
  (deploy tx `0xf36c7de091d21c785f4238cd5543d19de4e0733d0884a09ff27cf348d8c80b93`;
  settle 180s, reveal 60s, holdback 150s, dispute 60s, duration 90s)

Marketplace branches proven live: dispute -> platform refund to buyer
(DisputeRefunded), dispute -> platform pays seller (Completed), dispute
timeout defaults holdback to buyer, holdback release after window, reveal
timeout full refund (access stays 0), short-pay refund + retry at full price,
exclusive Level-3 race (first finalize wins, second buyer refunded in full,
access 0, soldExclusive), plus early-release and double-finalize revert
transactions on-chain.

Auction branches proven live: below-reserve (meetsReserve=false) with both
collateral refunds and a double-refund revert tx; under-collateralised whale
bid 100 cUSDC with 0.5/2 collateral cannot win (honest 20 cUSDC bid wins);
winner short-pay refund + retry; dispute -> platform refund to winner;
payment reveal timeout refund + retry; holdback release; dispute timeout
defaults holdback to winner; winner-default slash (Cancelled, collateral to
seller, loser refunded, winner refund-after-slash reverts on-chain); zero-bid
close -> BelowReserve.

43 state checks, 111 recorded transactions (107 success + 4 deliberate
reverts), independently re-verified: final escrow states 6/4/6/4/5/5/2/2/5,
auction states 8/7/9/7/7/8, all 111 receipts present. Gas 0.00744 tBNB total.
Full record: docs/v3-branch-evidence.json; script:
frontend/scripts/e2e-v3-branches.mjs (pre-encrypts FHE inputs in parallel
batches before any deadline clock starts; ~50s fixed relayer latency each).
Still not proven: production-instance holdback release after the real 7 days
(same code path proven at 150s on the test instance), reentrancy/pull-payment
attacker contracts (local tests only), independent audit, real users.

## Sealed attachments E2E (23/12/2026)

V3 listing #3 (list tx `0x2631ea6d98b715628268a004b6090ddaf2db43ae569009ab6912dcba40674a0a`)
carries 5 real PNG images + PDF/TXT/CSV files: image #1 in the Level-2 AES
bundle, the other 7 items in the Level-3 bundle, package pinned to IPFS
(`ipfs://bafkreigsm3qc3bghqjfbbsogi2uqmeacowsrpixmduex7g6yjlrp2viupi`,
re-fetched from the Pinata gateway with sha256 matching). Buyer bought
Level 2 for 5 cUSDC (finalize `0x228cb193471835c805b43906b97e40ad48b32c8e8bf171dd6d0e24f35f2d02c4`),
opened image #1 only, Level 3 stayed ACL-blocked; then Level 3 for 25 cUSDC
(finalize `0x97ffe7d1bb22bfa25476bcb3b5e66457d343c9dc7996f026e2189277da1a0546`)
and opened all remaining attachments, sha256 of each decrypted file matching
the original. Evidence: `docs/v3-attachments-evidence.json`; rerun:
`frontend/scripts/e2e-v3-attachments.mjs`. Team-run testnet evidence, not
user traction.

Current contract T6/T7 run 25/12/2026: deployed `0xbdc27678b8d97b38aac80d488cc13429893e4616` tx `0x79a29d642229590e775c6d6ebf12eb82b2372be51d181d9107a8ecc626c5d510` (Sourcify exact_match), auction #1 reserve 10 / collateral 2 cUSDC, 3 sealed bids (team-disclosed 20/35/28), winner index 1, meetsReserve=true, winner paid 40 encrypted, paidEnough=true, finalize tx `0x7e052eb39bc566994e28227be9fb5f4f661606416b764b9af36e530be1044398`, state Holdback, access 3, L3 key commitment + document + winner file `judge-file.txt` sha256 match, loser ACL-blocked, collateral refunded to all three, winning amount not revealed on-chain. Full record: docs/v3-auction-t6t7-evidence.json (pass: true); script: frontend/scripts/e2e-auction-t6t7.mjs. Team-run testnet, not traction.
