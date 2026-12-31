# Submission package — IDEA MARKETPLACE (Zama track, BNB Privacy Hackathon)

Status synced 31/12/2026: **submitted on HackQuest 29/12/2026 — package
complete, all 4 links live, prize wallet added and confirmed 10/10 by Le
on 31/12/2026.**
Current video cut: **2:27 (147.3s, 1920×1080)** with live-signing segment
(1:30–2:12) for **Auction #5** on BSC testnet (see "Live-signing segment"
below; evidence `docs/live-signing-auction5-evidence.json`), published
29/12/2026 at https://youtu.be/hb5Apsq-RhU and swapped into HackQuest the
same day (supersedes the earlier 1:46 cut https://youtu.be/TMfKFwaThWM).
X thread published 29/12/2026 (7 posts):
https://x.com/phuoclh133/status/2137762370768543821 — follow-up post with
the 2:27 video: https://x.com/phuoclh133/status/2137842533468356891.
Catalogue numbers (live site is source of truth): **87 ideas / 100 auctions**
historical V2 seed/evidence, final evidence idea #87 / auction #100 — not
traction. Real users/revenue: **0**.
HackQuest submission sent 29/12/2026 (Zama track); editable until the deadline
15/01/2027 23:59 UTC (06:59 16/01/2027 Vietnam).
Live /judge verified: current auction contract
`0xbdc27678b8d97b38aac80d488cc13429893e4616`.
Dispute flow exists in code; adjudication is still run by the platform.

## The 4 HackQuest links
1. Codebase: https://github.com/phuoclh123/idea-marketplace
2. Website: https://idea-marketplace-zama.vercel.app
3. X post/thread: https://x.com/phuoclh133/status/2137762370768543821
4. Video: https://youtu.be/hb5Apsq-RhU (2:27 live-signing cut, current on
   HackQuest since 29/12/2026; earlier 1:46 cut https://youtu.be/TMfKFwaThWM
   superseded)

## Honest status (say exactly this, in video and thread)
- BSC **testnet** (chain 97), mock cUSDC, team-run evidence.
- **No independent audit, no mainnet, no real users/revenue yet (0).**
- Reserve price, collateral amount and wallet addresses are **public**;
  bids, balances, transferred amounts and the winning amount are sealed.
- The contract does **not** prevent selling the same idea twice across
  layer-sale and auction; exclusivity is a seller promise backed by
  holdback/dispute/reputation. A content hash proves existence, not
  ownership or uniqueness. FHE cannot stop copying after authorised unlock.

## No-wallet replay

Judges without a wallet: https://idea-marketplace-zama.vercel.app/replay — step-by-step replay of the real 25/12/2026 BSC testnet auction (evidence `docs/v3-auction-t6t7-evidence.json`), four perspectives (outsider/seller/winner/loser), BscScan link per step. Show this URL on screen during the video.

## Live-signing segment (new in the 2:27 cut, 1:30–2:12) — Auction #5
Team-run spare wallets signed real BSC testnet transactions (chain 97) on
ConfidentialAuctionV3 `0xbdc27678b8d97b38aac80d488cc13429893e4616`; the segment
shows each step with its tx hash (labelled LIVE SIGNING — BSC TESTNET,
team-run spare wallets, sped up). It is a dashboard recording of real signed
transactions, not a MetaMask popup recording. Reserve 10 cUSDC, collateral
2 cUSDC, sealed bids 20/35/28 cUSDC (amounts disclosed by the team for
verification; on-chain only winner index 1, meetsReserve=true and
paidEnough=true were revealed — the winning amount was never made publicly
decryptable). Winner `0x59F54ce3AC3df3ed1FB7492242CA8BABDB625ebD` paid an
encrypted 40 cUSDC (team-disclosed), accessLevel=3, opened `judge-file.txt`
(sha256 `0c77c349363f11bf14b0290f7ec8f459f7762cb3a4a8af2dcc976f63d9f84472`,
match), loser ACL-blocked, collateral refunded to all three bidders.
Key txs: createAuction
`0xdbc3f12342c1d237b1ade0141deebdd8163b78c64cc50ae3bd01416fbe04e259`;
placeBid `0x050d2e473c04dad5e959a7b42860460253b00f414e769abe35eb80fa772cd3b9`,
`0x8181f4250159937fb235df8cc24334aad10fde35ed9b362bb07afc9a90eca14b`,
`0x182f6fab3d20d55d3556e788f8d1c1d0d668a7d205399cf73a9b6d058efd5c28`;
close `0xc7c99c13db8958eb84a1f894d6fc9f600f58f72acc0d6cac6a45ca5322d7881f`;
revealClose `0x5d040eb15d2868e6b0680ebcdc03ef44b161d7ec953437e4d5f2d60a85ce9dc3`;
settle `0xcc9b6799655c9131e2ab14c1c10dbc3b14919aff01ac18dabe7df4d6fa58352b`;
finalize `0xcff5793aacda04f95172f09a2ab770c560d869927aed2bd5f547b008e7af8c73`.
refundCollateral `0xa289f384cddc21ff8bdc8261f42f6019b6cdabd964c947948292818762c2a915`,
`0x8ad8c193d9eb99e62e7fdf5bcad3a44b4cd6aa06dc71294f31a59dbe7eea95a9`,
`0xfb66049328f4a7b7888cbc8fb8a0b27bed6972dbb846a061f898fd5343d959e2`.
Full evidence: `docs/live-signing-auction5-evidence.json`
(pass: true, gas 0.0009892097 tBNB). Video file:
`video-20261229-live-signing/idea-marketplace-zama-demo-live-signing.mp4`,
sha256 `5192fb557d4a87f069ea80fec53c564aa7abf44c30bed2e692306777656dc836`.

## Video script (1:46 published cut; 2:27 cut adds the segment above) — English voiceover, real screen recording
- **0:00–0:30 Problem.** Screen: home + sealed listing cards.
  "Selling an idea usually means giving it away: buyers won't pay for
  what they can't evaluate, and sellers won't reveal before payment.
  IDEA MARKETPLACE lets people trade intellectual property without
  exposing the information that gives it value."
- **0:30–1:00 What is encrypted, who can decrypt.** Screen: submit form
  + privacy table. "The document, images and files are AES-encrypted in
  the browser. The AES keys are escrowed under Zama FHE at listing.
  Bids, collateral and settlement move in confidential cUSDC. Only the
  buyer who paid — or the auction winner — gets ACL access to the keys.
  The seller never needs to come online to deliver."
- **1:00–2:30 Sealed auction, three wallets.** Screen: /auctions panel,
  three wallets bidding; close; reveal; settle; winner download; loser
  attempt. "Three sealed bids with cUSDC collateral. A bid only counts
  if its full collateral arrived — checked homomorphically. At close,
  only the winner and a meets-reserve boolean are revealed; the winning
  amount is never made publicly decryptable. The winner decrypts their
  own bid, pays an encrypted amount, and the contract verifies
  paid-at-least-the-bid under FHE, splits 95/5 with a holdback, refunds
  excess and collateral, and grants the keys. The winner opens the
  document and files. The loser is ACL-blocked."
- **2:30–3:00 Limits + mainnet roadmap.** Screen: /evidence + /trust.
  "Honest limits: this is BSC testnet with mock tokens and team-run
  evidence — no audit, no mainnet, no real users yet. Reserve,
  collateral and addresses are public, and exclusivity is a seller
  promise, not yet a cross-contract lock. The dispute flow already
  exists in code — holdback freeze, platform resolution, timeout refund
  to the buyer — but adjudication is still run by the platform, not a
  decentralised court. Next: Zama on BNB mainnet, threshold/KMS
  hardening, independent audit. Where ideas
  can be valued without being exposed." Show demo + repo links.

## X thread (published 29/12/2026, 7 posts)
1. Selling an idea usually means giving it away. IDEA MARKETPLACE on
   @zama FHE + BNB Chain testnet lets people trade IP without exposing
   what makes it valuable. 🧵
2. Sellers seal the document, images and files; AES keys are escrowed
   under FHE at listing. Buyers unlock L1/L2/L3 paying confidential
   cUSDC — content opens immediately, seller offline.
3. Sealed auctions: bids + collateral in cUSDC, compared
   homomorphically. At close only the winner and a meets-reserve
   boolean are revealed. The winning amount is never publicly
   decryptable.
4. Settlement is confidential too: paid ≥ winning bid is checked under
   FHE, 95/5 split with holdback, excess + collateral refunded. Losers
   stay ACL-blocked from the keys.
5. Honest status: BSC testnet, mock cUSDC, team-run evidence. No audit,
   no mainnet, no real users yet. Reserve, collateral and addresses are
   public; exclusivity is a seller promise, not a contract lock.
6. Judge tour + every transaction: https://idea-marketplace-zama.vercel.app/judge
   https://idea-marketplace-zama.vercel.app/evidence
   Code: https://github.com/phuoclh123/idea-marketplace
7. Video demo 👇 https://youtu.be/TMfKFwaThWM (as posted 29/12; follow-up post carries the current 2:27 cut https://youtu.be/hb5Apsq-RhU)

Tag @zama @BNBCHAIN, hashtag #ZamaDeveloperProgram (encouraged, not scored).

## Submission checklist
- [x] 4 links above filled with real URLs (no placeholders).
- [x] Every link opens in an incognito window (no login wall).
- [x] Repo public, README matches live contract addresses.
- [x] Website deployed from the final commit (check footer/evidence).
- [x] Video 1:46 published, thread posted, both say testnet/no-audit/no-users.
- [x] Video 2:27 live-signing cut (Auction #5) uploaded to YouTube
      (https://youtu.be/hb5Apsq-RhU), swapped into HackQuest 29/12/2026,
      X follow-up posted; README + this file synced 31/12/2026.
- [x] HackQuest form submitted 29/12/2026: Zama track selected, same GitHub account as the
      previous season (bonus-pool eligibility), wallet for any prize
      designated by Le himself and confirmed added 10/10 on 31/12/2026.
