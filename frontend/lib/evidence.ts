// Real BSC testnet evidence run (docs/evidence-3bid.json): 1 seller lists,
// 3 sealed FHE bids ($2,000 / $3,500 / $5,000), KMS winner reveal ($5,000,
// winner index 2), escrow settle, collateral refunds. Losing bids never decrypted.
export const EVIDENCE = {
  ideaId: 87,
  auctionId: 100,
  seller: "0x17530d230CD746CDfb190192D16CCB99dC90d939",
  txs: {
    listIdea: "0x97d2648e8a353779e189e0dd81f7368df43f5e54d8101bcd7b23852efd5c6562",
    createAuction: "0x269d17fba6becf89668b8c92864a700e6007e6da9eb0743ed7b994f7126ce37e",
    bidder1: "0xfc18452200d784e7acab5533d4227203af30b6ffc1f26c5cdd23b4b7d5fe20d4",
    bidder3: "0xa130b97d19ee6787480c7db8a1e588cb9cecebcd2520e858952af5f71596d35f",
    bidder2: "0xda204d1ebaaeefa77bd97c17b44fbb678ae265a7095859560e2361d27c92f06a",
    close: "0x12f18311b026637e4514317c099a4b67bd771d4b2d2367492fd37aa79c7850fd",
    settle: "0xafb14506b367a475420a65cd854358136a8abd46bdb1c7fddd1f7f2833873cdd",
    refund_bidder1: "0xeb4db3700a77305fe6154c731ee1587b6fe975c486cf0ee98adefcd3c2aaa5f8",
    refund_bidder3: "0x4a4843b6b0fe1343f12c8022571082df392367d36c81d7c4cef4d9bd64d29712",
    refund_bidder2: "0x3e83d795c4c96750f778b9a5b06a0e30ae530e7c4ba02192c11cedbd53857bff",
  },
} as const;
