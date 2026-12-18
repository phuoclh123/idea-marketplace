# IDEA MARKETPLACE — Demo Guide

Step-by-step demo of the confidential-finance core — FHE sealed-bid auction, escrow settlement, progressive paid disclosure — on BSC testnet (chain ID 97), plus the 3-minute pitch video script.

Deployed contracts (see [`deployment.json`](../deployment.json)):

- `IdeaRegistry`: `0xe6cecd1276ecaa73a7578aca181617526c9b1a62`
- `EscrowManager`: `0x7febab6507695e7ad21fc26dac1744bd9e244c80`
- `ConfidentialAuction`: `0x36791781aec2199e9954691b797d141d6d4b8ec4`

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
npm test          # expect 6/6 passing, incl. $2,000/$5,000/$10,000 sealed-bid scenario

# 2) Run the frontend against the deployed testnet contracts
cd ../frontend
cp .env.example .env.local
npm install
npm run dev       # http://localhost:3000
```

Fill `frontend/.env.local` with the deployed addresses:

```bash
NEXT_PUBLIC_BSC_TESTNET_RPC_URL=https://bsc-testnet-dataseed.bnbchain.org
NEXT_PUBLIC_REGISTRY_ADDRESS=0xe6cecd1276ecaa73a7578aca181617526c9b1a62
NEXT_PUBLIC_ESCROW_ADDRESS=0x7febab6507695e7ad21fc26dac1744bd9e244c80
NEXT_PUBLIC_AUCTION_ADDRESS=0x36791781aec2199e9954691b797d141d6d4b8ec4
```

If the addresses are left empty, the UI shows clearly labelled demo seed data instead of live listings — check this first if Explore looks static.

## Demo flow (matches Tests A–C)

### Test A — Seller lists an idea (document never leaves the browser in plaintext)

1. Connect the **seller** account; confirm the wallet is on BSC testnet (97).
2. Open **Submit Idea**. Fill in the structured template (situation → consequences → root cause → solution → vision), pick one of the 15 categories, write a safe Level-0 hook that does not reveal the core mechanism, and set Level 1 / Level 2 / full prices.
3. Submit. The browser encrypts the document with AES-256-GCM, computes the keccak256 content commitment, and calls `listIdea` with the listing fee.
4. Open **Explore**: the listing shows only safe metadata (category, hook, prices). Point out what is *not* visible: no title detail, no mechanism, no plaintext anywhere on-chain.

Evidence from our recorded run: `listIdea` tx `0xd3232828f457613ebdcd6c981b811203e7a7a0ffa5afbf495dc51653d1ff0f12`.

### Test B — Buyer unlocks progressively (pay a little, learn a little)

1. Switch to **bidder 1** and open the idea's detail page. Access level shows 0.
2. Unlock **Level 1**: approve the exact-price payment to `EscrowManager`. The title/problem layer becomes visible; proceeds split 95/5 seller/platform in the same transaction.
3. Unlock **Level 2**: preview layer (market opportunity, feasibility) becomes visible — still no proprietary mechanism. On-chain `accessLevel` for the buyer is now 2.
4. Try unlocking the same level again: the contract rejects it (`AlreadyUnlocked`). Access is granted only by `EscrowManager` after verified payment.

Evidence: Level 1 tx `0xeabc8be667f86a6d13dfe7948b2268bb9394777e696eaf8441d7bf05dfa2ef65`; Level 2 tx `0x733cafe851932a2c0b2908426b93f9c8ebec2846340db9697c5317743cbcc7e3`.

### Test C — Sealed-bid FHE auction (nobody sees any bid)

1. As the **seller**, create an auction for the idea: short duration for demo purposes (e.g. a few minutes), collateral 0.01 tBNB, reserve $1,000. (Our recorded evidence auction used a 1-hour duration.)
2. As **bidder 1**, open **Auctions**, enter a bid of **$2,000**, and submit. The frontend encrypts the amount with `@zama-fhe/sdk` (`bscTestnet` preset) and calls `placeBid` with the collateral. Show the transaction on the explorer: the calldata contains an encrypted handle + input proof — no readable amount, and the `BidPlaced` event carries no value.
3. As **bidder 2**, bid **$5,000** the same way. Emphasise: bidder 2 cannot see bidder 1's bid, the seller cannot see either bid, and the contract itself only holds an encrypted leader (`FHE.gt` + `FHE.select`).
4. Optionally show the guards: a second bid from the same address reverts (`AlreadyBid`); closing before `endTime` reverts (`AuctionNotEnded`).
5. After `endTime`, call `closeAuction`. Only the winner index and winning amount become publicly decryptable; the losing bid stays encrypted forever.
6. The revealed **winner** calls `settle` with payment: funds split 95/5 through `EscrowManager`, the idea is marked exclusively sold, and Level 3 access is granted to the winner.
7. The **loser** calls `refundCollateral` and reclaims the 0.01 tBNB deposit.

Evidence so far on testnet: `createAuction` tx `0x9c9daacefbecfad3bcdbc260f090b6c9254e02cd2ea216d8379834941acaf204`; encrypted $2,000 bid tx `0xccc1c9ff4646c8aaf9e6ab99b85de6c26f15b957423c2572c2092245722042cb`; encrypted $5,000 bid tx `0x2b8b249c2d5155c13afea30dc65de77d4df47fd431f2a141e180dcae2dafdcb1`. Steps 5–7 are proven in the local test suite (`npm test` in `contracts/`, three-bid scenario) and are pending on the recorded testnet auction until its end time — do not present testnet settle/refund txs until they exist. For a live recording, create a fresh short-duration auction in advance so close/settle/refund can be shown in one take.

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
| 2:00–2:30 | Settlement | Auction closes; winner + winning amount revealed; winner pays through escrow; 95/5 split | "At close, only the winner and winning price are decrypted. Settlement runs through escrow: 95% to the creator, 5% platform fee, exclusive sale recorded on-chain." |
| 2:30–3:00 | Reveal + refunds + close | Winner opens the full document (Level 3); losers reclaim collateral; end card with contract addresses | "The winner decrypts the full idea. Losers get their collateral back — and their bids stay encrypted forever. Sealed-bid auctions, escrow, and paid disclosure: price discovery for ideas, without giving the idea away. Live on BSC testnet today." |

Production notes:

- Pre-create a short-duration auction so close/settle/refund happen on camera; keep the recorded evidence tx hashes (above) on the end card or in the video description.
- Show the explorer transaction for a bid to prove no plaintext amount exists.
- State limitations honestly if asked: settlement verification is off-chain in v1, ciphertext hosting is a local-vault MVP, payments are tBNB pending confidential-token settlement (see [`ARCHITECTURE.md`](./ARCHITECTURE.md)).
