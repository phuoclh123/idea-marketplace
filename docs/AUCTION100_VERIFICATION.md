# Auction #100 — independent transaction verification

Verified 20/12/2026 by reading each transaction receipt directly from BSC
testnet RPC (chain 97), independent of the frontend. All 10 transactions
succeeded (`status 0x1`); hashes match `docs/evidence-3bid.json` and the
Evidence/Judge pages. Losing bid amounts are not present in any receipt —
only the winning $5,000 was revealed by KMS at close.

| Step | Transaction (BscScan) | Block | Status | From → To | Value |
|---|---|---|---|---|---|
| List idea #87 | [`0x97d2648e…5c6562`](https://testnet.bscscan.com/tx/0x97d2648e8a353779e189e0dd81f7368df43f5e54d8101bcd7b23852efd5c6562) | 149422032 | success | `0x17530d230cd746cdfb190192d16ccb99dc90d939` → `0xfb96018bf15b5ceedfa051022664fd5b5b40a4ae` | 0.001 tBNB |
| Create auction #100 | [`0x269d17fb…6ce37e`](https://testnet.bscscan.com/tx/0x269d17fba6becf89668b8c92864a700e6007e6da9eb0743ed7b994f7126ce37e) | 149422035 | success | `0x17530d230cd746cdfb190192d16ccb99dc90d939` → `0x36f0fceb00d337734f34d5b471d73baa973becb4` | 0 tBNB |
| Sealed bid — Alice | [`0xfc184522…fe20d4`](https://testnet.bscscan.com/tx/0xfc18452200d784e7acab5533d4227203af30b6ffc1f26c5cdd23b4b7d5fe20d4) | 149422085 | success | `0x339b628c7c445b034da81796ee9663c05208b5f4` → `0x36f0fceb00d337734f34d5b471d73baa973becb4` | 1e-05 tBNB |
| Sealed bid — Charlie | [`0xa130b97d…96d35f`](https://testnet.bscscan.com/tx/0xa130b97d19ee6787480c7db8a1e588cb9cecebcd2520e858952af5f71596d35f) | 149422122 | success | `0x935225afea895e2bbaf8052132e72fb9ade9a0e7` → `0x36f0fceb00d337734f34d5b471d73baa973becb4` | 1e-05 tBNB |
| Sealed bid — Bob (winner) | [`0xda204d1e…92f06a`](https://testnet.bscscan.com/tx/0xda204d1ebaaeefa77bd97c17b44fbb678ae265a7095859560e2361d27c92f06a) | 149422159 | success | `0x59f54ce3ac3df3ed1fb7492242ca8babdb625ebd` → `0x36f0fceb00d337734f34d5b471d73baa973becb4` | 1e-05 tBNB |
| Close + KMS reveal winner only | [`0x12f18311…7850fd`](https://testnet.bscscan.com/tx/0x12f18311b026637e4514317c099a4b67bd771d4b2d2367492fd37aa79c7850fd) | 149422580 | success | `0x17530d230cd746cdfb190192d16ccb99dc90d939` → `0x36f0fceb00d337734f34d5b471d73baa973becb4` | 0 tBNB |
| Settle escrow 95/5 | [`0xafb14506…873cdd`](https://testnet.bscscan.com/tx/0xafb14506b367a475420a65cd854358136a8abd46bdb1c7fddd1f7f2833873cdd) | 149422590 | success | `0x59f54ce3ac3df3ed1fb7492242ca8babdb625ebd` → `0x36f0fceb00d337734f34d5b471d73baa973becb4` | 0.005 tBNB |
| Refund collateral — Alice | [`0xeb4db370…aaa5f8`](https://testnet.bscscan.com/tx/0xeb4db3700a77305fe6154c731ee1587b6fe975c486cf0ee98adefcd3c2aaa5f8) | 149422593 | success | `0x339b628c7c445b034da81796ee9663c05208b5f4` → `0x36f0fceb00d337734f34d5b471d73baa973becb4` | 0 tBNB |
| Refund collateral — Charlie | [`0x4a4843b6…d29712`](https://testnet.bscscan.com/tx/0x4a4843b6b0fe1343f12c8022571082df392367d36c81d7c4cef4d9bd64d29712) | 149422596 | success | `0x935225afea895e2bbaf8052132e72fb9ade9a0e7` → `0x36f0fceb00d337734f34d5b471d73baa973becb4` | 0 tBNB |
| Refund collateral — Bob | [`0x3e83d795…857bff`](https://testnet.bscscan.com/tx/0x3e83d795c4c96750f778b9a5b06a0e30ae530e7c4ba02192c11cedbd53857bff) | 149422599 | success | `0x59f54ce3ac3df3ed1fb7492242ca8babdb625ebd` → `0x36f0fceb00d337734f34d5b471d73baa973becb4` | 0 tBNB |

Contracts: IdeaRegistry `0xfb96018bf15b5ceedfa051022664fd5b5b40a4ae`,
ConfidentialAuction `0x36f0fceb00d337734f34d5b471d73baa973becb4`.
Settlement value 0.005 tBNB is the fixed testnet conversion of the $5,000
winning bid; collateral per bid was 0.00001 tBNB, refunded in full.
