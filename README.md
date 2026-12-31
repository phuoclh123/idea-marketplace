# IDEA MARKETPLACE

[![CI](https://github.com/phuoclh123/idea-marketplace/actions/workflows/ci.yml/badge.svg)](https://github.com/phuoclh123/idea-marketplace/actions/workflows/ci.yml)

**Confidential finance for idea and IP assets on BNB Chain — sealed-bid FHE auctions, escrow settlement, and progressive paid disclosure.**

Built for the BNB Privacy Hackathon, Zama track (Zama Developer Program Season 6: confidential onchain finance on BNB Chain).

*Ideas are everywhere. Execution is cheap. The right idea, in the right hands, is priceless.*

**Confidential finance, not just a marketplace:** sealed-bid price discovery without leaking valuations, private capital allocation into IP assets, and confidential licensing settled through escrow — the private-placement / sealed-tender pattern applied to ideas. Live demo: https://idea-marketplace-zama.vercel.app · Current V3 evidence first (completed 3-bid cUSDC auction, winning amount sealed, seller offline; historical V2 below): https://idea-marketplace-zama.vercel.app/evidence

> **This is a marketplace where people can trade intellectual property without exposing the information that gives it value.**

## Priority customer segments

IDEA MARKETPLACE is currently in its testnet release phase. The segments below represent our initial target market; user and revenue figures will be reported as the marketplace grows:

- **AI game studios** — execute fast, need differentiated mechanics/worlds, scout concepts confidentially so rivals cannot copy the direction.
- **Startups & product teams** — buy validated problem/solution dossiers instead of months of discovery, paying per disclosure layer as conviction grows.
- **Idea-hunting funds & scouts** — private price discovery on IP assets, like a sealed tender, before committing to build or license.

## Why a seller can list here

- The document is AES-256-GCM encrypted in the seller's browser; only a salted hash commitment and safe metadata go on-chain.
- Buyers cannot copy the core before paying: each level opens only after on-chain payment. Current V3 keys are escrowed under FHE at listing time and ACL-granted to the buyer.
- Current V3 scope: payment opens content immediately with the seller offline; unlocks and auctions settle in cUSDC with holdback/dispute paths. Legacy V2 required seller-online wrapped-key delivery and revealed its winning amount. Real users/revenue: 0; evidence is team-run testnet, and 87 ideas / 100 auctions are historical V2 seed/evidence, not traction. See Trust & Security / `docs/SECURITY_TRANSPARENCY.md`.

## One connected flow (marketplace + auction, not separate modules)

Explore (safe teasers) → idea dossier (paid Level 1/2 unlocks) → sealed-bid FHE auction (valuations never revealed) → cUSDC escrow settlement + immediate Level 3 unlock via FHE-escrowed keys. The marketplace creates the supply of IP assets and the buyers; the auction allocates commercialisation rights under private valuations. Verifiable run: https://idea-marketplace-zama.vercel.app/evidence

## Public-data score (rule-based, not AI)

Cards, sorting and the detail panel show a **public-data score**: a deterministic formula (`frontend/lib/scoring.ts`, version `public-data-v1`) computed in the browser from public Level-1 fields only — 0 USD, no LLM/API, no sealed content, no market data. It measures completeness/specificity of public disclosure, not idea quality or value. Listings without public text fields show "Not enough public data" instead of an invented number; no score is stored or self-declared. Sellers can opt in at submit ("Publish for scoring", off by default) to pin an exact-previewed public Level-1 summary to IPFS — hash-bound into the package manifest and the on-chain URI fragment — so real listings get a computed score immediately with no contract change. A separate AI score over that public summary is prepared via Groq Free (`/api/score`, fixed rubric, 0 USD, waiting state on quota exhaustion) and stays honestly labelled "not configured" until the owner sets `GROQ_API_KEY` on Vercel. Methodology and limitations: [`docs/SCORING.md`](./docs/SCORING.md).

## The problem

An idea is the one asset you cannot show to a buyer before selling it: the moment you reveal the core mechanism, the buyer no longer needs to pay. Public auctions make it worse — every bid leaks how much each buyer values the asset, and losing bidders' valuations stay on-chain forever.

IDEA MARKETPLACE treats an idea as a financial asset and keeps its price discovery confidential:

1. **Sealed-bid auction with real FHE (Zama Protocol).** Bids are encrypted client-side as `euint64` values (USD cents) and compared homomorphically on-chain (`FHE.gt` + `FHE.select`). The contract tracks only an encrypted highest bid and an encrypted winner index. No bid value ever appears in plaintext on-chain, in events, or in storage. In current V3, only winner index plus meets-reserve/paid-enough booleans become public; winning and losing amounts are never publicly decrypted. Historical V2 revealed its winning amount.
2. **Escrow settlement.** Current V3 winner pays an encrypted cUSDC amount; the contract verifies paid ≥ winning bid under FHE, splits 95/5 with holdback, refunds excess/collateral and ACL-grants keys. Legacy V2 used `EscrowManager`/tBNB.
3. **Progressive paid disclosure (Level 0–3).** Buyers pay small amounts to unlock deeper layers before committing to a full acquisition, so neither side has to trust the other with the whole asset up front:
   - **Level 0 (free):** category, safe teaser hook, format, seller reputation. No core mechanism.
   - **Level 1 (design target ~$0.10):** full title, problem statement, detailed hook.
   - **Level 2 (seller-priced, design target $1–5):** preliminary explanation, market opportunity, applications, feasibility. Still no proprietary mechanism.
   - **Level 3 (deal price):** full document plus commercial rights under the deal terms, via fixed price or the sealed-bid auction.
4. **Client-side document encryption.** The idea document is encrypted in the browser with AES-256-GCM (WebCrypto). Only a keccak256 content commitment, a hook hash, safe metadata, and a ciphertext pointer go on-chain. Plaintext never touches the chain.

The marketplace/discovery layer (15 categories, from AI & Emerging Tech to Crazy Ideas) sits on top of this confidential-finance core.

## Deployed on BSC testnet (chain ID 97)

Deployed 17/12/2026. Source of truth: [`deployment.json`](./deployment.json).

| Contract | Address | Deploy tx |
|---|---|---|
| `IdeaRegistry` | `0xfb96018bf15b5ceedfa051022664fd5b5b40a4ae` | `0xb58e7efec8bb41bd0c7d40eb05886e882fa82a9d4533959341f137faae936980` |
| `EscrowManager` | `0xcc46a1f442c035eebd9322de26088791c33f640f` | `0x7c10d3208a9c52c4e3a4961e390c5d389df9b0ca3a3698d05b6e026b10744a09` |
| `ConfidentialAuction` | `0x36f0fceb00d337734f34d5b471d73baa973becb4` | `0x6efbde32f6971e63b4de0f46e68b328f620ab0ab0538cba9835b8f980e2f7d72` |

Wiring (`setEscrowManager`): tx `0x6420635384d6d9f03d1d9ecc2e22b056acab3bfecf47271ec4629988927e1c0b`.

Transactions can be inspected on the BSC testnet explorer (testnet.bscscan.com) by hash. All three contracts are **source-verified on Sourcify (exact match, creation + runtime bytecode, chain 97)** — check any address at `https://sourcify.dev/server/v2/contract/97/<address>`. Sourcify also forwarded verification to BscScan; the BscScan display status has not been independently confirmed yet (checked 25/12/2026: Sourcify API for current ConfidentialAuctionV3 `0xbdc27678b8d97b38aac80d488cc13429893e4616` returns match=exact_match, creationMatch=exact_match, runtimeMatch=exact_match, verifiedAt 2026-12-25T05:35:17Z; BscScan testnet page returned HTTP 403 to our checker, so its source display is CHƯA KIỂM / not independently confirmed).

## On-chain evidence (BSC testnet, real FHE — no simulation)

End-to-end run recorded 17/12/2026 on the superseded v1 contracts (same flow; current v2 addresses are in the table above):

- **Test A — list an idea** (`listIdea`, content-hash commitment + safe metadata):
  `0xd3232828f457613ebdcd6c981b811203e7a7a0ffa5afbf495dc51653d1ff0f12`
- **Test B — progressive unlock** (buyer pays Level 1, then Level 2; on-chain `accessLevel` reached 2 as expected):
  - Level 1: `0xeabc8be667f86a6d13dfe7948b2268bb9394777e696eaf8441d7bf05dfa2ef65`
  - Level 2: `0x733cafe851932a2c0b2908426b93f9c8ebec2846340db9697c5317743cbcc7e3`
- **Test C — sealed-bid FHE auction** (reserve $1,000, collateral 0.01 tBNB, 1-hour duration):
  - `createAuction`: `0x9c9daacefbecfad3bcdbc260f090b6c9254e02cd2ea216d8379834941acaf204`
  - Bidder 1, encrypted bid of $2,000 via `@zama-fhe/sdk` `bscTestnet` preset: `0xccc1c9ff4646c8aaf9e6ab99b85de6c26f15b957423c2572c2092245722042cb`
  - Bidder 2, encrypted bid of $5,000: `0x2b8b249c2d5155c13afea30dc65de77d4df47fd431f2a141e180dcae2dafdcb1`

  Both bids succeeded on testnet; neither bid amount is readable on-chain. The full lifecycle has since been proven on the current v2 contracts: evidence auction #99 closed with a KMS-verified reveal ($5,000 winner, losing bid never revealed), settled through escrow, and refunded the loser's collateral — tx hashes in [`docs/DEMO.md`](./docs/DEMO.md) and `docs/hardening-v2-evidence.json`. The local contract test suite passes 58/58 on the FHEVM local mock stack (44 v2 + 8 v3 unlock + 6 v3 auction), plus 44 frontend logic tests, run in CI on every push.

## How it works

```
Seller browser ──AES-256-GCM──▶ ciphertext package v3 (no keys) ──signed upload──▶ IPFS/Pinata (local-vault fallback)
Current V3: seller escrows keys under FHE at listing ──▶ cUSDC payment ──▶ ACL grant, buyer opens immediately (seller offline)
Legacy V2: seller ECDH-wrapped paid levels after payment (seller online) — historical only
      │
      └─ keccak256 commitment + safe metadata ──▶ IdeaRegistry (BSC testnet)
Buyer ──pay Level 1/2──▶ EscrowManager ──95/5 split──▶ seller / platform
      └─ access level granted on-chain only by EscrowManager
Bidders ──encrypted euint64 bids (@zama-fhe/sdk)──▶ ConfidentialAuction
      └─ FHE.gt + FHE.select keep encrypted leader; close reveals winner only
Winner ──pay──▶ EscrowManager.settleAuction ──▶ exclusive sale recorded
Losers ──▶ collateral refund
```

See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for the four security layers, flows, and threat model, and [`docs/DEMO.md`](./docs/DEMO.md) for a step-by-step demo and the 3-minute video script. Zama-on-BSC verification notes (official sources, chain ID 97, protocol addresses) are in [`docs/zama-bsc-verification.md`](./docs/zama-bsc-verification.md).

## Run it

### Contracts (Hardhat 3 + Zama FHEVM)

```bash
cd contracts
npm install
npm test        # 58/58 contract tests on the local FHEVM mock stack
npm run compile
```

Key dependencies: `@fhevm/solidity` 0.14.9 (contains the BSC testnet chain-97 config), `@fhevm/hardhat-plugin-v3` 0.14.2, solc 0.8.27, EVM cancun. Node 22+ recommended.

The testnet deployment + Test A/B/C run was executed with `contracts/scripts/deploy-and-e2e.mjs` and the sealed bids with `frontend/scripts/place-bids.mjs`. Both scripts expect locally stored, funded BSC-testnet wallet files outside the repository and write `deployment.json`. Never commit private keys; testnet wallets only.

### Frontend (Next.js 15 + TypeScript + Tailwind + wagmi/viem)

```bash
cd frontend
cp .env.example .env.local   # fill in the three contract addresses above
npm install
npm run dev
```

`.env.local`:

```bash
NEXT_PUBLIC_BSC_TESTNET_RPC_URL=https://bsc-testnet-dataseed.bnbchain.org
NEXT_PUBLIC_REGISTRY_ADDRESS=0xfb96018bf15b5ceedfa051022664fd5b5b40a4ae
NEXT_PUBLIC_ESCROW_ADDRESS=0xcc46a1f442c035eebd9322de26088791c33f640f
NEXT_PUBLIC_AUCTION_ADDRESS=0x36f0fceb00d337734f34d5b471d73baa973becb4
```

Routes: Home, Explore (reads listings from `IdeaRegistry`), Submit Idea (client-side AES-256-GCM + content commitment + `listIdea`), Idea Detail (Level 1/2 unlock via `EscrowManager`), Auctions (bid encryption via `@zama-fhe/sdk` 3.9.2 `bscTestnet` preset + `placeBid` with collateral). Connect a wallet on BSC testnet (chain 97); the UI prompts a network switch when needed. When contract addresses are not configured, the UI falls back to clearly labelled demo seed data.

## Repository layout

- `contracts/contracts/` — `IdeaRegistry.sol`, `EscrowManager.sol`, `ConfidentialAuction.sol`
- `contracts/test/` — unit tests (auction lifecycle, fee split, access control)
- `contracts/scripts/deploy-and-e2e.mjs` — testnet deploy + Test A/B/C
- `frontend/` — Next.js app; `frontend/scripts/place-bids.mjs` — scripted sealed bids
- `docs/` — architecture, demo guide, Zama/BSC verification notes
- `deployment.json` — deployed addresses and deploy tx hashes
- `BUILD_PLAN.md`, `PROGRESS.md` — build plan and dated progress log (Vietnamese)

## Honest limitations (MVP status)

- **Settlement is KMS-verified on-chain (v2).** `settle()` verifies Zama KMS signatures via `FHE.checkSignatures` and binds payment to the winning bid (`msg.value == winningCents * weiPerCent`). Winner must settle within 7 days or anyone can cancel: losers refund, winner collateral slashes to seller. Live evidence: `docs/hardening-v2-evidence.json`.
- **Ciphertext storage:** package v3 (no keys inside) uploads to IPFS via Pinata, configured on production since 21/12/2026 (Lighthouse supported as a second provider; server-only secret, wallet-signed uploads); the seller's local vault remains only as a labelled fallback if the provider is unreachable. Per-buyer wrapped-key delivery (ECDH P-256 + HKDF + AES-256-GCM, blob on-chain) and passphrase recovery backup are live; on v2 listings the seller must be online to deliver; on v3 listings keys are escrowed under FHE at list time and delivered by ACL grant with the seller offline.
- **Confidential settlement live (v3), legacy v2 honestly labelled.** Unlocks on `IdeaMarketplaceV3` (`0x3eb281bcf19952e0ac1a1cc3449c1610b73b6709`) settle in confidential cUSDC (ERC-7984) with FHE-escrowed keys and a 20% seller-share holdback. Sealed-bid auctions on `ConfidentialAuctionV3` (`0xbdc27678b8d97b38aac80d488cc13429893e4616`, redeployed 25/12/2026 with winner-collateral/re-bid fixes; previous `0x19268f6393cb60ec9f5c3fd99f2cc91007cf2181` is history) now pull collateral and settle in cUSDC too: a bid only counts if its full collateral arrived (checked homomorphically), at close only the winner index and a meets-reserve boolean are revealed, and the winning amount is never made publicly decryptable — the winner pays an encrypted amount, the contract verifies paid ≥ winning bid under FHE, splits 95/5 with holdback, refunds excess/collateral and ACL-grants the keys. Real team-run E2E on current contract 25/12/2026 (deploy Sourcify exact_match, 3 bids, winner settled, keys/file decrypted sha256-match, loser ACL-blocked, collateral refunded) in `docs/v3-auction-t6t7-evidence.json`; previous-contract E2E 23/12/2026 is history in `docs/v3-auction-e2e-evidence.json`; branch coverage (dispute resolve/timeout, reveal/payment timeouts, holdback release, short-pay retry, exclusive race, below-reserve, under-collateralised whale, winner-default slash, zero-bid) run live 23/12/2026 on parallel short-window test instances of the same bytecode — 43 checks, 111 txs in `docs/v3-branch-evidence.json`; live panels on `/auctions`, `/judge` and `/evidence`. Sealed attachments proven end-to-end 23/12/2026: V3 listing #3 carries 5 PNG images + 3 files (PDF/TXT/CSV) in IPFS-pinned AES bundles — Level 2 opened image #1 only (Level 3 ACL-blocked), Level 3 opened all remaining items with sha256 matching originals (`docs/v3-attachments-evidence.json`). Legacy v2 listings/auctions still settle in public tBNB and their evidence is untouched. Tier prices/reserve are public, so cUSDC hides balances/transferred amounts and the winning bid, not listed prices. Exclusivity wording (T5 option b, approved 25/12/2026): full access is seller-promised exclusivity enforced by holdback/dispute/reputation, not a cross-contract lock between layer sale and auction; a content hash proves existence, not ownership or uniqueness.
- **Full lifecycle proven on testnet (v2):** 87 ideas / 100 auctions in the historical V2 catalogue (seed/team-run, not traction), final evidence idea #87 / auction #100 closed, KMS-revealed ($5,000 winner), settled and collateral refunded — tx hashes in `docs/hardening-v2-evidence.json`. Contract tests 58/58, frontend logic tests 44/44, CI on every push.
- **Legal IP:** payment grants access and commercial rights under the deal terms recorded by the parties; the platform does not claim automatic global IP title transfer.
- Testnet only. No mainnet deployment, no real-money flow.

## Roadmap

Measured FHE/mainnet cost table (gas from the auction #100 evidence run,
USD scenarios, HCU estimate) and the full mainnet-readiness roadmap:
`docs/MAINNET_READINESS.md`, also on the Trust and Judge pages.

1. IPFS ciphertext pinning in production — live on Pinata since 21/12/2026; next dual-pin (second provider / Filecoin).
2. Confidential-token settlement (v3, cUSDC ERC-7984) — live for unlocks and sealed-bid auctions (collateral + settlement, winning amount never revealed) since 23/12/2026.
3. Threshold/KMS automated key release for v2 listings (v3 FHE key escrow already delivers seller-offline).
4. Dispute & escrow-hold terms, then independent audit + bug bounty on v3.
5. BSC mainnet launch when Zama Protocol is live on BSC mainnet.
6. Private deal room (encrypted negotiation), licensing tiers, idea bounties, idea journal, royalty marketplace, corporate subscriptions, agent API — **planned, not yet implemented**.

## Security rules we hold

- No plaintext idea documents on-chain or in events/logs — hash commitments only.
- Losing bids are never decrypted or revealed.
- Only `EscrowManager` can grant access levels or mark an exclusive sale in the registry.
- No private keys in the repository. Platform fee 5% (500 bps, capped at 2000 bps in code).


## V2 advisor upgrade (Phase 0–2)

- Full audit: `docs/AUDIT_V2.md` (working / partial / demo / broken / missing / security).
- Idea Detail is an investment-style dossier (problem, solution overview, target market, business model, feasibility, competitive landscape, commercial opportunity, locked levels). Demo listings carry illustrative structured data labelled DEMO; on-chain listings without public metadata say so — metadata is shown only when the seller has published it.
- Transparent client-side Idea Scoring from public data only (10 criteria, reasons, missing fields shown; estimate, not an investment guarantee) and an Idea Hunter that ranks live listings against capital/skills/category/time with match reasons.
- Seller profiles are derived from on-chain listings/sales only. Deal Room, Bounty and Journal remain roadmap items and are labelled planned in the UI.

## Submission package status (synced 31 Dec 2026)

- Codebase: https://github.com/phuoclh123/idea-marketplace
- Live demo: https://idea-marketplace-zama.vercel.app (No-wallet replay: /replay, Judge: /judge, Evidence: /evidence)
- X teaser (published 22 Dec 2026): https://x.com/phuoclh133/status/2135390076167459232 — this is a teaser, **not** the final submission thread.
- Demo video (published 29 Dec 2026, 2:27 live-signing cut currently on HackQuest): https://youtu.be/hb5Apsq-RhU (supersedes the earlier 1:46 cut https://youtu.be/TMfKFwaThWM)
- Updated video cut (approved 29 Dec 2026, **2:27 / 147.3s**, published https://youtu.be/hb5Apsq-RhU and swapped into HackQuest 29 Dec 2026): adds a live-signing segment (1:30–2:12) — Auction #5 on BSC testnet, team-run spare wallets signing real transactions (sealed bids 20/35/28 cUSDC team-disclosed, winner index 1, meetsReserve and paidEnough revealed, winning amount never publicly decryptable, winner opened `judge-file.txt` sha256-matched, loser ACL-blocked, collateral refunded). Evidence: `docs/live-signing-auction5-evidence.json`. X follow-up with the new video: https://x.com/phuoclh133/status/2137842533468356891.
- Final X thread/article with video: **published 29 Dec 2026 (7 posts)**: https://x.com/phuoclh133/status/2137762370768543821. (HackQuest deadline 06:59 ICT 16 Jan 2027).
- HackQuest submission: **submitted 29 Dec 2026** (BNB Privacy Hackathon, Zama track, 4 links: codebase, website, X thread, video); prize wallet added and confirmed 10/10 by Le on 31 Dec 2026. Editable until 06:59 ICT 16 Jan 2027.
