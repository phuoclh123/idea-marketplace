# IDEA MARKETPLACE — Whitepaper v1.1 (24 December 2026)

**The Global Exchange of Human Ideas.** Live demo: https://idea-marketplace-zama.vercel.app
The product currently runs on **BNB Smart Chain Testnet (chain 97)**. No real funds are involved; testnet assets have no monetary value.

## 1. Summary
AI is making execution cheap, but valuable ideas still die in notebooks because creators cannot protect or monetize them, and buyers cannot evaluate them without exposure. IDEA MARKETPLACE is a confidential marketplace where ideas are sealed, discovered, evaluated, bought, licensed and auctioned — with privacy enforced by cryptography, not promises.

## 2. The problem
Creators fear revealing an idea before payment; buyers fear revealing identity, budget and commercial intent. There is no trusted venue where an idea can be priced, compared and traded like an asset. Informal channels leak, undervalue, and leave no proof of who had what, when.

## 3. The solution
Layered disclosure: a public teaser, paid preview layers, and a sealed core document. Buyers pay progressively as conviction grows. When several buyers want the same idea, a sealed-bid auction computes the winner under Fully Homomorphic Encryption (Zama FHE) — losing bids are never revealed.

## 4. Product today (live, testnet)
Idea listing with hash commitment; Level 1/2 unlocks and full purchase through escrow; confidential FHE auctions; Explore search/filters; Idea Hunter matching; transparent idea scoring; seller profiles; social login with embedded wallets (Google/email/X via Privy); display prices in tBNB, USDC, USDT or FDUSD as reference conversion — current V3 settlement is confidential cUSDC on BSC testnet; legacy V2/demo used tBNB.

## 5. Security architecture
Documents are encrypted client-side with AES-256-GCM; only a keccak256 hash commitment and metadata go on-chain — plaintext never does. Auction bids are encrypted as FHE `euint64` values and compared on-chain without decryption; in current V3 only winner index and reserve/paid-enough booleans are revealed — winning/losing amounts stay sealed (historical V2 revealed its winning amount). Access rights are recorded on-chain and gate decryption. FHE protects bid amounts, not identity or legal ownership; a hash proves existence and integrity at a time, not copyright.

## 6. Business model
A small listing fee, progressive unlock payments, and a 5% platform fee on completed sales and auction settlements (seller receives 95%). No platform token is required to use the marketplace today.

## 7. Market
Idea creators, indie builders, game studios, startups, investors and corporate innovation teams. Adjacent markets — IP licensing, startup acquisition marketplaces, AI tooling — show willingness to pay for validated opportunities; a sealed, tradable idea layer does not yet exist at scale.

## 8. Roadmap — Coming soon
- Phase 1 (live, testnet): core marketplace, FHE auctions, scoring, Hunter, social login.
- Phase 2 — Coming soon: private Deal Room with offers and licensing negotiation.
- Phase 3 — Coming soon: Idea Bounty reverse marketplace and Idea Journal.
- Phase 4: cUSDC settlement live in V3 on testnet; next licence/dispute evidence, independent audit, mainnet when Zama FHE is live on BSC mainnet, corporate accounts.

## 9. Tokenomics — Coming soon
No token has been issued and none is needed to use the product today. If a token is introduced, its supply, allocation and utility will be published here before any sale or distribution. Nothing in this document is an offer or promise of a token.

## 10. Risks & legal
An abstract idea is not automatically protected by copyright; rights transferred depend on the written agreement between buyer and seller and on local law. On-chain payment records a deal; it does not by itself transfer legal title. Smart contracts are unaudited MVP code — do not use with real funds until an audited mainnet release.

## 11. Team & contact
Built by an independent team for the BNB Chain × Zama Privacy Hackathon. Code: https://github.com/phuoclh123/idea-marketplace · Demo: https://idea-marketplace-zama.vercel.app

## Appendix: stablecoin reference (mainnet)
Display conversion only today. Well-known BNB Smart Chain **mainnet** contracts (verify with issuers before any mainnet integration; no official BSC testnet deployments were found, so none are used):
- USDT `0x55d398326f99059fF775485246999027B3197955`
- USDC `0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d`
- FDUSD `0xc5f0f7b66764F6ec8C8Dff7BA683102295E16409` (First Digital USD; Binance promoted FDUSD as BUSD wound down)
