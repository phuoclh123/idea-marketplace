# Pitch Deck — IDEA MARKETPLACE (10 slides)
1. Problem: ideas/IP are priced in public; buyers leak budgets, sellers leak the asset.
2. Solution: Confidential IP Capital Marketplace — sealed-bid licensing + layered paid disclosure.
3. Why FHE: bid amounts compared as ciphertext (euint64, FHE.gt/select); losers never revealed. Documents use AES-256-GCM — FHE protects amounts.
4. Workflow: seal → L1/L2 unlocks → sealed-bid auction → escrow 95/5 → collateral refunds.
5. Architecture: User → Frontend → Zama FHE SDK → encrypted input → BSC → FHE contract → settlement.
6. Live evidence: auction #1 tx chain on homepage/Trust; 86 ideas, 98 auctions testnet; 10/10 e2e rounds.
7. Business model: 5% settlement fee, listing/unlock fees; licensing deal types.
8. Security model: data-classification table; honest limits (browser-vault key, metadata leakage, no-salt hash) + roadmap threshold/KMS, salt, hardening.
9. Roadmap: Deal Room, Idea Bounty, Journal (planned), confidential-token settlement, mainnet after audit.
10. Why win: real FHE confidential-finance use case, verifiable txs, end-to-end product, honest security story.
