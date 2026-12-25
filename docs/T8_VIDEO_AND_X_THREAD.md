# T8 — Video script (3 min) + X thread draft (25/12/2026)

Status: **draft for Le to film/post himself.** Nothing recorded or posted.
Numbers below are team-run testnet evidence, labelled as such — not traction.
Real users/revenue: 0. No independent audit, no mainnet yet.

## Video script (~3:00, English voiceover, screen capture)
- 0:00–0:20 Hook: "This is a marketplace where people can trade
  intellectual property without exposing the information that gives it
  value." Show home + sealed listing cards (title hidden until paid).
- 0:20–0:50 Problem: selling an idea means revealing it; buyers won't pay
  for what they can't evaluate; sellers won't reveal before payment.
- 0:50–1:30 Layer sale: submit an idea, attach images/files, keys
  FHE-escrowed at listing; buyer pays cUSDC, content opens immediately,
  seller offline; refresh re-opens. Show L1→L2→L3 opening different media.
- 1:30–2:20 Sealed auction: 3 encrypted bids + cUSDC collateral; close
  reveals only winner index + meets-reserve; winning amount never
  revealed; winner pays encrypted amount, contract checks paid ≥ bid
  under FHE, splits 95/5 with holdback, refunds excess/collateral,
  ACL-grants keys; loser cannot decrypt.
- 2:20–2:45 Evidence: Judge page 3 links, Evidence tx list, CI/tests,
  honest limits (testnet, team-run, no audit/mainnet/users yet).
- 2:45–3:00 Close: "Where ideas can be valued without being exposed."
  Demo + repo links on screen.

## X thread draft (post with video, tag @zama @BNBCHAIN, #ZamaDeveloperProgram)
1. Selling an idea usually means giving it away. We built IDEA
   MARKETPLACE on @zama FHE + BNB Chain testnet: trade IP without
   exposing what makes it valuable. 🧵
2. Sellers seal the document + media; AES keys are escrowed under FHE at
   listing. Buyers unlock L1/L2/L3 paying confidential cUSDC — content
   opens immediately, seller offline.
3. Sealed auctions: bids + collateral in cUSDC, compared homomorphically.
   At close only the winner and a meets-reserve boolean are revealed.
   The winning amount is never made publicly decryptable.
4. Settlement is confidential too: paid ≥ winning bid is checked under
   FHE, 95/5 split with holdback, excess + collateral refunded encrypted.
5. Honest status: BSC testnet, team-run evidence, no audit/mainnet/users
   yet. Judge tour + every transaction: [demo]/judge [demo]/evidence
   Code: https://github.com/phuoclh123/idea-marketplace
6. Video demo 👇 [attach 3-min video]
