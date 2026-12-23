# V3 confidential settlement + FHE key escrow (23/12/2026)

V3 runs in parallel; v2 contracts and evidence (87 ideas / 100 auctions / Auction #100) are untouched.

- IdeaMarketplaceV3 (BSC testnet 97): `0x3eb281bcf19952e0ac1a1cc3449c1610b73b6709`
- Deploy tx: `0xed35b000d8672ed55dfe39f3118bd55a7544d3847b1401800ab51657c5601246`
- Token: cUSDCMock ERC-7984 `0xbD875FBC6048461f703691793049Da082CeF9e78`; implementation `0xc2200ccdb8900a7678f0223528536332c2496795` bytecode contains selectors for setOperator/isOperator/confidentialTransfer(From)/confidentialBalanceOf/wrap (verified read-only 23/12/2026).
- Params: fee 5%, holdback 20% of seller proceeds, reveal 1h, holdback 7d, dispute 3d.

Mechanism: seller escrows AES-256 key chunks (3 levels x 4 euint64) under FHE at list time; buyer pays cUSDC via operator + confidentialTransferFrom; only paid-enough boolean is publicly decryptable; finalize verifies KMS proof, grants ACL key chunks up to purchased tier (seller need not be online), refunds excess/short-pay, splits 95/5 with 20% holdback; reveal timeout refunds buyer; dispute freezes holdback, platform silence defaults holdback to buyer.

Honest limits: tier prices are public so payment amount is inferable from price (confidentiality covers balances/transfer amounts/excess); ACL grants cannot be revoked so dispute recovers holdback, not full price; legacy v2 auctions remain tBNB, auction v3 settles in cUSDC (below); frontend integration is live on /judge and /evidence (V3Panel: mint+shield -> operator -> openUnlock -> KMS finalize -> user-decrypt keys/document), and a real cUSDC end-to-end run completed 23/12/2026: idea #1 listed (tx 0xab99469e...), level 2 unlocked for exactly 5 cUSDC (openUnlock 0x8176f0d4..., finalizeUnlock 0xe4f9dd6e...), paid-enough=true, holdback 0.95 cUSDC, buyer decrypted level-1/2 key chunks matching on-chain commitments and the IPFS document, level 3 remained ACL-blocked, seller offline at delivery. Full record: docs/v3-e2e-evidence.json; scripts: frontend/scripts/e2e-v3-cusdc.mjs + finalize-v3-e2e.mjs. Local tests: 58 contract tests (44 v2 + 8 v3 unlock + 6 v3 auction), 40 frontend logic tests.

## Auction V3 — sealed bids + cUSDC collateral/settlement (23/12/2026)

- ConfidentialAuctionV3 (BSC testnet 97): `0x19268f6393cb60ec9f5c3fd99f2cc91007cf2181`
- Deploy tx: `0x29d5fde68fc5b7ce0bdb3668a870f0f1076833cc215547add7c13528366d9d51`
- Params: fee 5%, holdback 20% of seller proceeds, settle window 1d, payment reveal 1h, holdback 7d, dispute 3d.

Mechanism: seller escrows the 12 AES key chunks under FHE at auction creation. Bidders encrypt bid + collateral in one bundle; collateral is pulled in cUSDC via operator + confidentialTransferFrom and a bid only counts homomorphically if the full collateral arrived (effectiveBid = select(collateralEnough, bid, 0)), so an under-collateralised whale bid can never win or grief. At close only the winner index and a meets-reserve boolean become publicly decryptable — the winning amount is never revealed. The winner pays an encrypted amount; the contract checks paid >= encHighestBid homomorphically and reveals only that boolean; finalisation splits 95/5 with 20% holdback computed from the still-sealed winning amount, refunds excess and every bidder's exact collateral, and ACL-grants all key levels to the winner (seller offline). Winner default past the settle deadline slashes collateral to the seller encrypted; short payment refunds in full with retry; below-reserve refunds all collateral.

Real team-run E2E 23/12/2026: auction #1, reserve 10 cUSDC, collateral 2 cUSDC, 3 sealed bids (team-disclosed 20/35/28 cUSDC for verification; on-chain only winner index 1, meetsReserve=true, paidEnough=true were revealed), winner paid 40 encrypted, finalize tx `0x9fd6da6711cede196946002455f1c8f080fe5f1687bf1f736bbb1de966914192`, state Holdback, access level 3, L3 key commitment match, IPFS document decrypted, loser key ACL-blocked, collateral refunded to all three. Full record: docs/v3-auction-e2e-evidence.json; script: frontend/scripts/e2e-auction-v3-cusdc.mjs. Live panel on /auctions, /judge and /evidence. This is team-run testnet evidence, not traction; no independent audit and no real users yet.
