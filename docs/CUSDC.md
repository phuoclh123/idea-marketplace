# Confidential USDC (cUSDCMock, ERC-7984) — BSC testnet

> **Status 24/12/2026:** cUSDC settlement is live in V3 for unlocks and auctions on BSC testnet (mock token). Design notes below are history where they say not yet live.

Verified on-chain 20/12/2026 against Zama's BSC-testnet deployment
(announced in Zama's multichain BNB Chain post, 15/12/2026):

| Contract | Address | On-chain check |
| --- | --- | --- |
| Confidential token registry | `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43` | Zama docs |
| cUSDCMock (ERC-7984) | `0xbD875FBC6048461f703691793049Da082CeF9e78` | name "Confidential USDC (Mock)", symbol cUSDCMock, 6 decimals, rate 1 |
| USDCMock (underlying) | `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` | name "USD Coin (Mock)", 6 decimals; `underlying()` of cUSDCMock returns this address |

## What is live in this release

- Account menu: **Mint + shield 100 cUSDC** — real `USDCMock.mint` ->
  `approve` -> `cUSDCMock.wrap` transactions; the resulting cUSDC balance
  is encrypted on-chain (`confidentialBalanceOf` returns a ciphertext
  handle, not an amount).
- Evidence (spare test wallet, 20/12/2026): mint
  `0x4321f9498d2dcd7c5bcb8ccefba918801bf3c56edaa041e14f505b96c9c67f04`,
  approve `0xad232d0646e8b3561f03c6b77c02d6b3da048a88f15d78d0f0dd4c5ed4cbeb02`,
  wrap `0x28417bcb7535cd6feb88e376ee8fd7be1ff326a5cc1783d5d816fad0e6b9f3d7`,
  all success on chain 97.

## Settlement status (honest scope)

Update 23/12/2026: v3 settlement is live in parallel — unlocks on
IdeaMarketplaceV3 and sealed-bid auctions (collateral + settlement, winning
amount never revealed) on ConfidentialAuctionV3 settle in cUSDC; legacy v2
listings/auctions still use tBNB and their evidence is untouched. The v3
migration was done as parallel contracts because the v2
`IdeaRegistry.escrowManager` is set-once: a new escrow cannot grant access
on the existing registry. The v3 design is:

1. Buyer encrypts the unlock price and calls `setOperator(escrow, until)`.
2. `unlockLevelConfidential` pulls the encrypted amount with
   `confidentialTransferFrom`, checks `FHE.ge(transferred, price)` and
   makes only that boolean publicly decryptable.
3. `finalize` verifies the KMS proof on-chain (`FHE.checkSignatures`);
   on success it splits 95/5 in cUSDC and grants access, on failure it
   refunds the buyer in full.

This is deliberately not rushed into the live registry: a botched
migration would break the existing 87 listings / 100 auctions and the
recorded FHE evidence. tBNB remains the settlement rail until v3 is
deployed, seeded and re-verified end-to-end.
