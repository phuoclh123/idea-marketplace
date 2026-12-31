# IDEA MARKETPLACE — Demo Guide

> **Status synced 31/12/2026:** Demo current V3 first (cUSDC, seller offline, sealed winning amount); V2 idea #87 / Auction #100 is historical seed evidence (87 ideas / 100 auctions, not traction; real users/revenue 0). Video 2:27 published https://youtu.be/hb5Apsq-RhU, X thread published, HackQuest submitted 29/12/2026 with prize wallet confirmed 10/10 on 31/12/2026; editable until 06:59 16/01/2027 VN.

Step-by-step demo of the confidential-finance core — FHE sealed-bid auction, escrow settlement, progressive paid disclosure — on BSC testnet (chain ID 97), plus the 3-minute pitch video script.

## Recorded evidence run — 1 seller, 3 sealed bids (BSC testnet)

Confidential-finance price discovery end to end: idea #87 listed by hash commitment, auction #100 opened (reserve $1,000), three sealed FHE bids ($2,000 / $3,500 / $5,000 — amounts are what the test wallets chose; on-chain they are euint64 ciphertexts), KMS reveal of the $5,000 winner only, escrow settle (95/5), all collateral refunded, winner access level 3. Losing bids were never decrypted. Visual timeline: https://idea-marketplace-zama.vercel.app/evidence · raw record: [`evidence-3bid.json`](./evidence-3bid.json).

| Step | Tx |
|---|---|
| listIdea | `0x97d2648e8a353779e189e0dd81f7368df43f5e54d8101bcd7b23852efd5c6562` |
| createAuction | `0x269d17fba6becf89668b8c92864a700e6007e6da9eb0743ed7b994f7126ce37e` |
| bidder1 | `0xfc18452200d784e7acab5533d4227203af30b6ffc1f26c5cdd23b4b7d5fe20d4` |
| bidder3 | `0xa130b97d19ee6787480c7db8a1e588cb9cecebcd2520e858952af5f71596d35f` |
| bidder2 | `0xda204d1ebaaeefa77bd97c17b44fbb678ae265a7095859560e2361d27c92f06a` |
| close | `0x12f18311b026637e4514317c099a4b67bd771d4b2d2367492fd37aa79c7850fd` |
| settle | `0xafb14506b367a475420a65cd854358136a8abd46bdb1c7fddd1f7f2833873cdd` |
| refund_bidder1 | `0xeb4db3700a77305fe6154c731ee1587b6fe975c486cf0ee98adefcd3c2aaa5f8` |
| refund_bidder3 | `0x4a4843b6b0fe1343f12c8022571082df392367d36c81d7c4cef4d9bd64d29712` |
| refund_bidder2 | `0x3e83d795c4c96750f778b9a5b06a0e30ae530e7c4ba02192c11cedbd53857bff` |


Deployed contracts (see [`deployment.json`](../deployment.json)):

- `IdeaRegistry`: `0xfb96018bf15b5ceedfa051022664fd5b5b40a4ae`
- `EscrowManager`: `0xcc46a1f442c035eebd9322de26088791c33f640f`
- `ConfidentialAuction`: `0x36f0fceb00d337734f34d5b471d73baa973becb4`

## The one-sentence story (open every demo with this)

> "This is a marketplace where people can trade intellectual property without exposing the information that gives it value."

Demo arc — one connected flow, never module-hopping: **Explore** (safe teaser, core hidden) → **idea dossier** (pay Level 1/2, judge quality) → **sealed-bid FHE auction** (three encrypted bids, losing valuations never revealed) → **escrow settle + Level 3 unlock** (winner pays 95/5, losers refunded, wrapped-key delivery). First-buyer framing while narrating: AI game studios scouting mechanics confidentially, startups buying validated dossiers per disclosure layer, idea-hunting funds running private price discovery. Present these as priority customer segments for the current testnet release; user and revenue figures are not part of this release. Seller-trust beats: browser-side AES-256-GCM, salted commitment, paid-level-only key wrapping; state the current limitations clearly (current V3 seller-offline cUSDC delivery with holdback/dispute paths; historical V2 labelled separately; testnet, no audit/user traction yet).

## Prerequisites

- Node.js 22+ and npm.
- A browser wallet (e.g. MetaMask) with **three BSC-testnet accounts**: one seller, two bidders. Testnet only — never use a mainnet wallet or real funds.
- Each account funded with a small amount of tBNB for gas, the listing fee, level unlocks, and auction collateral (the recorded evidence run used 0.01 tBNB collateral). tBNB is available from BNB Chain testnet faucets; note the official faucet may require a mainnet BNB balance as an anti-bot measure, so plan funding before recording.
- BSC testnet added to the wallet: chain ID `97`, RPC `https://bsc-testnet-dataseed.bnbchain.org`. The frontend also prompts a network switch on connect.

## Setup

```bash
# 1) Verify contracts locally (optional but recommended before demoing)
cd contracts
npm install
npm test          # expect 8/8 passing, incl. $2,000/$5,000/$10,000 sealed-bid scenario

# 2) Run the frontend against the deployed testnet contracts
cd ../frontend
cp .env.example .env.local
npm install
npm run dev       # http://localhost:3000
```

Fill `frontend/.env.local` with the deployed addresses:

```bash
NEXT_PUBLIC_BSC_TESTNET_RPC_URL=https://bsc-testnet-dataseed.bnbchain.org
NEXT_PUBLIC_REGISTRY_ADDRESS=0xfb96018bf15b5ceedfa051022664fd5b5b40a4ae
NEXT_PUBLIC_ESCROW_ADDRESS=0xcc46a1f442c035eebd9322de26088791c33f640f
NEXT_PUBLIC_AUCTION_ADDRESS=0x36f0fceb00d337734f34d5b471d73baa973becb4
```

If the addresses are left empty, the UI shows clearly labelled demo seed data instead of live listings — check this first if Explore looks static.

## Demo flow (matches Tests A–C)

### Test A — Seller lists an idea (document never leaves the browser in plaintext)

1. Connect the **seller** account; confirm the wallet is on BSC testnet (97).
2. Open **Submit Idea**. Fill in the structured template (situation → consequences → root cause → solution → vision), pick one of the 15 categories, write a safe Level-0 hook that does not reveal the core mechanism, and set Level 1 / Level 2 / full prices.
3. Submit. The browser encrypts the document with AES-256-GCM, computes the keccak256 content commitment, and calls `listIdea` with the listing fee.
4. Open **Explore**: the listing shows only safe metadata (category, hook, prices). Point out what is *not* visible: no title detail, no mechanism, no plaintext anywhere on-chain.

Recorded v1 run (superseded contracts, same flow): `listIdea` tx `0xd3232828f457613ebdcd6c981b811203e7a7a0ffa5afbf495dc51653d1ff0f12`.

### Test B — Buyer unlocks progressively (pay a little, learn a little)

1. Switch to **bidder 1** and open the idea's detail page. Access level shows 0.
2. Unlock **Level 1**: approve the exact-price payment to `EscrowManager`. The title/problem layer becomes visible; proceeds split 95/5 seller/platform in the same transaction.
3. Unlock **Level 2**: preview layer (market opportunity, feasibility) becomes visible — still no proprietary mechanism. On-chain `accessLevel` for the buyer is now 2.
4. Try unlocking the same level again: the contract rejects it (`AlreadyUnlocked`). Access is granted only by `EscrowManager` after verified payment.

Recorded v1 run: Level 1 tx `0xeabc8be667f86a6d13dfe7948b2268bb9394777e696eaf8441d7bf05dfa2ef65`; Level 2 tx `0x733cafe851932a2c0b2908426b93f9c8ebec2846340db9697c5317743cbcc7e3`.

### Test C — Sealed-bid FHE auction (nobody sees any bid)

1. As the **seller**, create an auction for the idea: short duration for demo purposes (e.g. a few minutes), collateral 0.01 tBNB, reserve $1,000. (Our recorded evidence auction used a 1-hour duration.)
2. As **bidder 1**, open **Auctions**, enter a bid of **$2,000**, and submit. The frontend encrypts the amount with `@zama-fhe/sdk` (`bscTestnet` preset) and calls `placeBid` with the collateral. Show the transaction on the explorer: the calldata contains an encrypted handle + input proof — no readable amount, and the `BidPlaced` event carries no value.
3. As **bidder 2**, bid **$5,000** the same way. Emphasise: bidder 2 cannot see bidder 1's bid, the seller cannot see either bid, and the contract itself only holds an encrypted leader (`FHE.gt` + `FHE.select`).
4. Optionally show the guards: a second bid from the same address reverts (`AlreadyBid`); closing before `endTime` reverts (`AuctionNotEnded`).
5. After `endTime`, call `closeAuction`. Current V3: only winner index and reserve/paid booleans become public; winning and losing bids stay encrypted.
6. The revealed **winner** calls `settle` with payment: funds split 95/5 through `EscrowManager`, the idea is marked exclusively sold, and Level 3 access is granted to the winner.
7. The **loser** calls `refundCollateral` and reclaims the 0.01 tBNB deposit.

Evidence on the current v2 contracts (auction #99, see `hardening-v2-evidence.json`): create `0x74fc92eacbee0e7915407a103a961da8c7502d2f9502d888f855bf7dd821ae00`; encrypted $2,000 bid `0x1955100da0fe1deaee6815cb75a69ed4b5e251ab80627df8d554fbd243076f50`; encrypted $5,000 bid `0x7bbde2f02a1927b3ac8ebc266b52fb647b0d95973f17a66296972605a1de1922`; close with KMS-verified reveal `0x50f87a5069ee7736d5972fb10eb6a88b2f440e1ad76e861c26db8df615ec2844`; settle `0x6f171f4d4b8bba3d32ddeec7401fb30d308848e76a53112592a28a33289032ed`; loser refund `0xcb858001fa02fcb070c3a19f2e5c08cf25cba32151f88275949afde5dc90b5aa`. The losing bid was never revealed; winner access level ended at 3. The catalogue was seeded to 86 ideas / 99 auctions on these contracts.

### Scripted alternative (no clicking)

The recorded evidence run was executed with scripts that expect locally stored, funded testnet wallet files outside the repo:

```bash
node contracts/scripts/deploy-and-e2e.mjs   # deploy + Test A/B + create auction, writes deployment.json
node frontend/scripts/place-bids.mjs        # Test C: two encrypted bids via @zama-fhe/sdk
```

Adapt the wallet-file paths to your own testnet wallets; never commit private keys.

## Troubleshooting

- **Wrong network:** switch the wallet to BSC testnet (chain 97); the UI prompts for this on connect.
- **Static-looking listings:** contract addresses missing from `frontend/.env.local` → demo seed fallback. Fill them in and restart `npm run dev`.
- **`BadCollateral`:** the bid transaction value must equal the auction's collateral exactly.
- **`AlreadyBid`:** one bid per address per auction — use a different bidder account.
- **`AuctionNotEnded` / `AuctionEnded`:** respect the auction `endTime` for bidding vs. closing.
- **Bid encryption slow or failing:** bid encryption goes through the Zama testnet relayer; check network connectivity and retry. Do not fall back to plaintext bids.

## 3-minute pitch video script

Lead with the confidential-finance core (sealed bids + escrow), not the catalogue. Timings total 3:00.

| Time | Segment | On screen | Narration beats |
|---|---|---|---|
| 0:00–0:30 | The problem + listing | Seller submits an AI-game idea; encryption happens in the browser; listing appears with safe metadata only | "An idea is the one asset you can't show before selling it. IDEA MARKETPLACE is confidential finance for idea and IP assets on BNB Chain. The document is AES-256-GCM encrypted client-side; only a hash commitment goes on-chain." |
| 0:30–1:15 | Progressive disclosure | Buyer unlocks Level 1, then Level 2; access level updates on-chain | "Buyers don't pay blind. Level 1 reveals the problem, Level 2 the market case — each a small escrowed payment, split 95/5 automatically. The core mechanism stays hidden until the deal closes." |
| 1:15–2:00 | Sealed bids | Three pseudonymous bidders submit encrypted bids ($2,000 / $5,000 / $10,000 in the scripted scenario); explorer view shows no readable amounts | "Now the auction. Every bid is FHE-encrypted with Zama Protocol and compared homomorphically on-chain. Nobody — not the seller, not rival bidders, not us — can see any bid. Losing valuations never leak." |
| 2:00–2:30 | Settlement | Auction closes; winner + booleans revealed, amount sealed; winner pays encrypted cUSDC through escrow; 95/5 split with holdback | "At close, only the winner and reserve/paid booleans are revealed — the winning price stays sealed. Settlement runs through cUSDC escrow: 95% to the creator with holdback, 5% platform fee, exclusive sale recorded on-chain." |
| 2:30–3:00 | Reveal + refunds + close | Winner opens the full document (Level 3); losers reclaim collateral; end card with contract addresses | "The winner decrypts the full idea. Losers get their collateral back — and their bids stay encrypted forever. Sealed-bid auctions, escrow, and paid disclosure: price discovery for ideas, without giving the idea away. Live on BSC testnet today." |

Production notes:

- Pre-create a short-duration auction so close/settle/refund happen on camera; keep the recorded evidence tx hashes (above) on the end card or in the video description.
- Show the explorer transaction for a bid to prove no plaintext amount exists.
- State the current limitations clearly: settlement reveal is KMS-verified on-chain in v2, but the creator must still publish the buyer-wrapped key (threshold/KMS key release is roadmap), ciphertext package v3 (document + media, no keys) pins to IPFS via Pinata (configured on production since 21/12/2026; local vault only as a labelled fallback), and payment uses tBNB at a fixed testnet conversion pending confidential-token (ERC-7984/cUSDT) settlement (see [`SECURITY_TRANSPARENCY.md`](./SECURITY_TRANSPARENCY.md)).
- Differentiation line for judges: this is not another encrypted payroll or dark pool — it is confidential capital allocation for IP: sealed-bid price discovery plus progressive paid disclosure, so an idea can be priced and sold without being given away.

## Submission package status (24 Dec 2026)

- Codebase: https://github.com/phuoclh123/idea-marketplace
- Live demo: https://idea-marketplace-zama.vercel.app (Judge: /judge, Evidence: /evidence)
- X teaser (published 22 Dec 2026): https://x.com/phuoclh133/status/2135390076167459232 — this is a teaser, **not** the final submission thread.
- 3-minute pitch video: **not recorded yet** — script in `docs/DEMO.md`; recording is pending final product freeze.
- Final X thread/article with video: **not published yet**; planned with the video before the HackQuest deadline (06:59 ICT 16 Jan 2027; internal target 12 Jan 2027).
- HackQuest submission: **not submitted yet**.
