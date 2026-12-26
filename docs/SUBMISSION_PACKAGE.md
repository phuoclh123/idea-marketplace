# Submission package — IDEA MARKETPLACE (Zama track, BNB Privacy Hackathon)

Status 26/12/2026: **package NOT complete yet — 2 of 4 links still missing.**
Video file produced locally
(`video-20261225/idea-marketplace-zama-demo-final.mp4`, 2:54.7, 1920×1080,
English AI voiceover + burned captions; assembled from slides/screenshots,
not a live wallet screen recording). It has **not been uploaded**, so no
real video URL exists yet. The X thread below is drafted but **not posted**,
so no real thread URL exists yet (the 22/12 teaser
https://x.com/phuoclh133/status/2135390076167459232 is a teaser, not the
submission thread). Placeholders below stay until upload/posting actually
happen — no fake links. Next steps, in order: (1) Le approves the video,
(2) upload video and paste its URL, (3) post the X thread with the video
link, paste thread URL, (4) submit on HackQuest. Deadline 15/01/2027
23:59 UTC (06:59 16/01/2027 Vietnam); internal target 12/01/2027.
Live /judge verified 25/12/2026: shows current auction contract
`0xbdc27678b8d97b38aac80d488cc13429893e4616`, no old `0x19268f…` address.
Dispute wording fixed 25/12/2026 (see 2:30–3:00 segment): dispute flow
already exists in code; adjudication is still run by the platform.

## The 4 HackQuest links
1. Codebase: https://github.com/phuoclh123/idea-marketplace
2. Website: https://idea-marketplace-zama.vercel.app
3. X post/thread: [CHƯA LÀM — paste the real thread URL here after posting]
4. Video (3 min): [CHƯA LÀM — paste the real video URL here after uploading]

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

## Video script — max 3:00, English voiceover, screen capture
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

## X thread (English, each post ≤ 280 characters — count before posting)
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
7. Video demo (3 min) 👇 [attach video — CHƯA LÀM]

Tag @zama @BNBCHAIN, hashtag #ZamaDeveloperProgram (encouraged, not scored).

## Submission checklist
- [ ] 4 links above filled with real URLs (no placeholders).
- [ ] Every link opens in an incognito window (no login wall).
- [ ] Repo public, README matches live contract addresses.
- [ ] Website deployed from the final commit (check footer/evidence).
- [ ] Video ≤ 3:00, thread posted, both say testnet/no-audit/no-users.
- [ ] HackQuest form: Zama track selected, same GitHub account as the
      previous season (bonus-pool eligibility), wallet for any prize
      designated by Le himself.
