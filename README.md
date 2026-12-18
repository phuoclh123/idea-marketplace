# IDEA MARKETPLACE

**Confidential finance for idea and IP assets on BNB Chain — sealed-bid FHE auctions, escrow settlement, and progressive paid disclosure.**

Built for the BNB Privacy Hackathon, Zama track (Zama Developer Program Season 6: confidential onchain finance on BNB Chain).

*Ideas are everywhere. Execution is cheap. The right idea, in the right hands, is priceless.*

## The problem

An idea is the one asset you cannot show to a buyer before selling it: the moment you reveal the core mechanism, the buyer no longer needs to pay. Public auctions make it worse — every bid leaks how much each buyer values the asset, and losing bidders' valuations stay on-chain forever.

IDEA MARKETPLACE treats an idea as a financial asset and keeps its price discovery confidential:

1. **Sealed-bid auction with real FHE (Zama Protocol).** Bids are encrypted client-side as `euint64` values (USD cents) and compared homomorphically on-chain (`FHE.gt` + `FHE.select`). The contract tracks only an encrypted highest bid and an encrypted winner index. No bid value ever appears in plaintext on-chain, in events, or in storage. At close, only the winning amount and winner index become publicly decryptable; losing bids are never revealed.
2. **Escrow settlement.** The winner pays through `EscrowManager`, which splits proceeds 95% seller / 5% platform and marks the idea exclusively sold. Losing bidders reclaim their collateral.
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
| `IdeaRegistry` | `0xe6cecd1276ecaa73a7578aca181617526c9b1a62` | `0x8904c86efc24e18e731bfbb094f533ed2f8f97b4c5eb5329cc3db5af8751180d` |
| `EscrowManager` | `0x7febab6507695e7ad21fc26dac1744bd9e244c80` | `0x6663953a3eeed9c1c8a83cd7d6b107e5cc8165d7d9ed8456fc78f0b8254f933a` |
| `ConfidentialAuction` | `0x36791781aec2199e9954691b797d141d6d4b8ec4` | `0x8b44424c3fcebbe2f368c2708eb92196268d973cbf9e6cb48c7a5cebd2dbda34` |

Wiring (`setEscrowManager`): tx `0x6420635384d6d9f03d1d9ecc2e22b056acab3bfecf47271ec4629988927e1c0b`.

Transactions can be inspected on the BSC testnet explorer (testnet.bscscan.com) by hash. All three contracts are **source-verified on Sourcify (exact match, creation + runtime bytecode, chain 97)** — check any address at `https://sourcify.dev/server/v2/contract/97/<address>`. Sourcify also forwarded verification to BscScan; the BscScan display status has not been independently confirmed yet.

## On-chain evidence (BSC testnet, real FHE — no simulation)

End-to-end run against the deployed contracts, 17/12/2026:

- **Test A — list an idea** (`listIdea`, content-hash commitment + safe metadata):
  `0xd3232828f457613ebdcd6c981b811203e7a7a0ffa5afbf495dc51653d1ff0f12`
- **Test B — progressive unlock** (buyer pays Level 1, then Level 2; on-chain `accessLevel` reached 2 as expected):
  - Level 1: `0xeabc8be667f86a6d13dfe7948b2268bb9394777e696eaf8441d7bf05dfa2ef65`
  - Level 2: `0x733cafe851932a2c0b2908426b93f9c8ebec2846340db9697c5317743cbcc7e3`
- **Test C — sealed-bid FHE auction** (reserve $1,000, collateral 0.01 tBNB, 1-hour duration):
  - `createAuction`: `0x9c9daacefbecfad3bcdbc260f090b6c9254e02cd2ea216d8379834941acaf204`
  - Bidder 1, encrypted bid of $2,000 via `@zama-fhe/sdk` `bscTestnet` preset: `0xccc1c9ff4646c8aaf9e6ab99b85de6c26f15b957423c2572c2092245722042cb`
  - Bidder 2, encrypted bid of $5,000: `0x2b8b249c2d5155c13afea30dc65de77d4df47fd431f2a141e180dcae2dafdcb1`

  Both bids succeeded on testnet; neither bid amount is readable on-chain. Closing the auction, public decryption of the winner, settlement, and loser collateral refund after `endTime` are the next recorded steps (see limitations). The full auction lifecycle — including a three-bid $2,000/$5,000/$10,000 scenario, winner selection, settlement, refunds, duplicate-bid rejection, below-reserve rejection, and the 95/5 split — is covered by the local contract test suite (6/6 passing on the FHEVM local mock stack).

## How it works

```
Seller browser ──AES-256-GCM──▶ ciphertext (MVP: local browser vault; IPFS/object storage next)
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
npm test        # 6/6 unit tests on the local FHEVM mock stack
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
NEXT_PUBLIC_REGISTRY_ADDRESS=0xe6cecd1276ecaa73a7578aca181617526c9b1a62
NEXT_PUBLIC_ESCROW_ADDRESS=0x7febab6507695e7ad21fc26dac1744bd9e244c80
NEXT_PUBLIC_AUCTION_ADDRESS=0x36791781aec2199e9954691b797d141d6d4b8ec4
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

- **Settlement verification is off-chain in v1.** At auction close, the winning amount and winner index are made publicly decryptable; `settle()` checks the caller is the revealed winner and the amount meets the reserve, but on-chain KMS signature verification of the decrypted values is not yet implemented. The wei amount paid is supplied at settlement time and is not yet cryptographically bound on-chain to the winning bid.
- **Ciphertext storage is a local browser vault in the MVP.** The registry stores a ciphertext URI designed for IPFS/object storage, but the current frontend keeps ciphertext locally; production key wrapping/release per entitled buyer is future work.
- **Payments are native tBNB, not a confidential token.** Bid *amounts* are FHE-encrypted, but unlock/settlement payments and collateral are public native-token transfers. Confidential-token (cUSDT-style) settlement is the planned next step once token addresses on BSC testnet are verified.
- **Auction close/settle/refund on testnet are pending** the recorded auction's `endTime`; the lifecycle is proven in local tests and the bids are proven on testnet, but we do not claim the testnet settlement txs yet.
- **Legal IP:** payment grants access and commercial rights under the deal terms recorded by the parties; the platform does not claim automatic global IP title transfer.
- Testnet only. No mainnet deployment, no real-money flow.

## Roadmap

1. On-chain KMS decryption-proof verification in `settle()`; bind paid amount to winning bid.
2. Confidential-token settlement (wrap/transfer) so payment amounts are encrypted too.
3. IPFS/object-storage ciphertext hosting with per-buyer envelope key release gated by on-chain access level.
4. Private deal room (encrypted negotiation), licensing tiers — **planned, not yet implemented**.
5. Idea bounties, idea journal, royalty marketplace, corporate subscriptions, agent API — **planned**.

## Security rules we hold

- No plaintext idea documents on-chain or in events/logs — hash commitments only.
- Losing bids are never decrypted or revealed.
- Only `EscrowManager` can grant access levels or mark an exclusive sale in the registry.
- No private keys in the repository. Platform fee 5% (500 bps, capped at 2000 bps in code).


## V2 advisor upgrade (Phase 0–2)

- Full audit: `docs/AUDIT_V2.md` (working / partial / demo / broken / missing / security).
- Idea Detail is an investment-style dossier (problem, solution overview, target market, business model, feasibility, competitive landscape, commercial opportunity, locked levels). Demo listings carry illustrative structured data labelled DEMO; on-chain listings without public metadata say so — nothing is invented.
- Transparent client-side Idea Scoring from public data only (10 criteria, reasons, missing fields shown; estimate, not an investment guarantee) and an Idea Hunter that ranks live listings against capital/skills/category/time with match reasons.
- Seller profiles are derived from on-chain listings/sales only. Deal Room, Bounty and Journal remain roadmap items and are labelled planned in the UI.
