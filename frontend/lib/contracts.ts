// Contract addresses come from env after BSC testnet deployment.
// No hardcoded deployment is claimed here: empty env = not deployed yet.
export const REGISTRY_ADDRESS = process.env.NEXT_PUBLIC_REGISTRY_ADDRESS as `0x${string}` | undefined;
export const ESCROW_ADDRESS = process.env.NEXT_PUBLIC_ESCROW_ADDRESS as `0x${string}` | undefined;
export const AUCTION_ADDRESS = process.env.NEXT_PUBLIC_AUCTION_ADDRESS as `0x${string}` | undefined;
export const CONTRACTS_DEPLOYED = Boolean(REGISTRY_ADDRESS && ESCROW_ADDRESS && AUCTION_ADDRESS);

export const registryAbi = [
  { type: "function", name: "nextIdeaId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "listingFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "accessLevel", stateMutability: "view", inputs: [{ type: "uint256" }, { type: "address" }], outputs: [{ type: "uint8" }] },
  {
    type: "function", name: "getIdea", stateMutability: "view",
    inputs: [{ type: "uint256" }],
    outputs: [{ type: "tuple", components: [
      { name: "creator", type: "address" }, { name: "contentHash", type: "bytes32" },
      { name: "hookHash", type: "bytes32" }, { name: "ciphertextURI", type: "string" },
      { name: "category", type: "uint8" }, { name: "level1Price", type: "uint256" },
      { name: "level2Price", type: "uint256" }, { name: "fullPrice", type: "uint256" },
      { name: "createdAt", type: "uint64" }, { name: "active", type: "bool" },
      { name: "soldExclusive", type: "bool" },
    ] }],
  },
  {
    type: "function", name: "listIdea", stateMutability: "payable",
    inputs: [
      { name: "contentHash", type: "bytes32" }, { name: "hookHash", type: "bytes32" },
      { name: "ciphertextURI", type: "string" }, { name: "category", type: "uint8" },
      { name: "level1Price", type: "uint256" }, { name: "level2Price", type: "uint256" },
      { name: "fullPrice", type: "uint256" },
    ],
    outputs: [{ type: "uint256" }],
  },
  { type: "function", name: "publishWrappedKey", stateMutability: "nonpayable",
    inputs: [{ name: "ideaId", type: "uint256" }, { name: "buyer", type: "address" },
      { name: "wrappedKey", type: "bytes" }], outputs: [] },
  { type: "function", name: "wrappedKeyOf", stateMutability: "view",
    inputs: [{ name: "ideaId", type: "uint256" }, { name: "buyer", type: "address" }],
    outputs: [{ type: "bytes" }] },
] as const;

export const escrowAbi = [
  { type: "function", name: "unlockLevel", stateMutability: "payable",
    inputs: [{ name: "ideaId", type: "uint256" }, { name: "level", type: "uint8" }], outputs: [] },
  { type: "function", name: "buyFull", stateMutability: "payable",
    inputs: [{ name: "ideaId", type: "uint256" }], outputs: [] },
] as const;

export const auctionAbi = [
  { type: "function", name: "createAuction", stateMutability: "nonpayable",
    inputs: [{ name: "ideaId", type: "uint256" }, { name: "durationSeconds", type: "uint64" },
      { name: "collateral", type: "uint256" }, { name: "reserveCents", type: "uint256" }],
    outputs: [{ type: "uint256" }] },
  { type: "function", name: "placeBid", stateMutability: "payable",
    inputs: [{ name: "auctionId", type: "uint256" }, { name: "encryptedBid", type: "bytes32" },
      { name: "inputProof", type: "bytes" }], outputs: [] },
  { type: "function", name: "closeAuction", stateMutability: "nonpayable",
    inputs: [{ name: "auctionId", type: "uint256" }], outputs: [] },
  { type: "function", name: "nextAuctionId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "refundCollateral", stateMutability: "nonpayable",
    inputs: [{ name: "auctionId", type: "uint256" }], outputs: [] },
  { type: "function", name: "settle", stateMutability: "payable",
    inputs: [{ name: "auctionId", type: "uint256" }, { name: "abiEncodedCleartexts", type: "bytes" },
      { name: "decryptionProof", type: "bytes" }], outputs: [] },
  { type: "function", name: "cancelExpired", stateMutability: "nonpayable",
    inputs: [{ name: "auctionId", type: "uint256" }, { name: "abiEncodedCleartexts", type: "bytes" },
      { name: "decryptionProof", type: "bytes" }], outputs: [] },
  { type: "function", name: "weiPerCent", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "getAuction", stateMutability: "view",
    inputs: [{ name: "auctionId", type: "uint256" }],
    outputs: [{ type: "tuple", components: [
      { name: "ideaId", type: "uint256" }, { name: "seller", type: "address" },
      { name: "endTime", type: "uint64" }, { name: "collateral", type: "uint256" },
      { name: "reserveCents", type: "uint256" }, { name: "closed", type: "bool" },
      { name: "settled", type: "bool" }, { name: "bidderCount", type: "uint256" },
      { name: "cancelled", type: "bool" }, { name: "closedAt", type: "uint64" },
    ] }] },
] as const;

// --- V3 confidential settlement (parallel to v2, deployed 23/12/2026) ---
// IdeaMarketplaceV3: cUSDC (ERC-7984) escrow unlock + FHE-escrowed keys.
// v2 registry/auction/evidence are untouched; auction V3 (below) settles in cUSDC.
export const V3_ADDRESS = (process.env.NEXT_PUBLIC_V3_ADDRESS ??
  "0x3eb281bcf19952e0ac1a1cc3449c1610b73b6709") as `0x${string}`;
export const CUSDC_ADDRESS = "0xbD875FBC6048461f703691793049Da082CeF9e78" as const;
export const USDC_MOCK_ADDRESS = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC" as const;

export const v3Abi = [
  { type: "function", name: "nextIdeaId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "nextEscrowId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "accessLevel", stateMutability: "view", inputs: [{ type: "uint256" }, { type: "address" }], outputs: [{ type: "uint8" }] },
  { type: "function", name: "keyChunk", stateMutability: "view", inputs: [{ type: "uint256" }, { type: "uint8" }, { type: "uint8" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "getIdea", stateMutability: "view", inputs: [{ type: "uint256" }],
    outputs: [{ type: "tuple", components: [
      { name: "creator", type: "address" }, { name: "contentHash", type: "bytes32" },
      { name: "hookHash", type: "bytes32" }, { name: "ciphertextURI", type: "string" },
      { name: "category", type: "uint8" }, { name: "prices", type: "uint64[3]" },
      { name: "keyCommitments", type: "bytes32[3]" }, { name: "createdAt", type: "uint64" },
      { name: "active", type: "bool" }, { name: "soldExclusive", type: "bool" },
    ] }] },
  { type: "function", name: "getEscrow", stateMutability: "view", inputs: [{ type: "uint256" }],
    outputs: [
      { name: "buyer", type: "address" }, { name: "seller", type: "address" },
      { name: "ideaId", type: "uint256" }, { name: "level", type: "uint8" },
      { name: "price", type: "uint64" }, { name: "holdbackAmount", type: "uint64" },
      { name: "state", type: "uint8" }, { name: "revealDeadline", type: "uint64" },
      { name: "holdbackReleaseAt", type: "uint64" }, { name: "disputeDeadline", type: "uint64" },
      { name: "encPaid", type: "bytes32" }, { name: "encPaidEnough", type: "bytes32" },
    ] },
  { type: "function", name: "listIdea", stateMutability: "nonpayable",
    inputs: [{ name: "contentHash", type: "bytes32" }, { name: "hookHash", type: "bytes32" },
      { name: "ciphertextURI", type: "string" }, { name: "category", type: "uint8" },
      { name: "prices", type: "uint64[3]" }, { name: "keyCommitments", type: "bytes32[3]" },
      { name: "keyChunks", type: "bytes32[12]" }, { name: "inputProof", type: "bytes" }],
    outputs: [{ type: "uint256" }] },
  { type: "function", name: "openUnlock", stateMutability: "nonpayable",
    inputs: [{ name: "ideaId", type: "uint256" }, { name: "level", type: "uint8" },
      { name: "encAmount", type: "bytes32" }, { name: "inputProof", type: "bytes" }],
    outputs: [{ type: "uint256" }] },
  { type: "function", name: "finalizeUnlock", stateMutability: "nonpayable",
    inputs: [{ name: "escrowId", type: "uint256" }, { name: "abiEncodedCleartexts", type: "bytes" },
      { name: "decryptionProof", type: "bytes" }], outputs: [] },
  { type: "function", name: "refundOnRevealTimeout", stateMutability: "nonpayable",
    inputs: [{ name: "escrowId", type: "uint256" }], outputs: [] },
  { type: "function", name: "pendingEscrowOf", stateMutability: "view",
    inputs: [{ type: "bytes32" }], outputs: [{ type: "uint256" }] },
] as const;

export const cusdcAbi = [
  { type: "function", name: "confidentialBalanceOf", stateMutability: "view",
    inputs: [{ name: "account", type: "address" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "wrap", stateMutability: "nonpayable",
    inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "setOperator", stateMutability: "nonpayable",
    inputs: [{ name: "operator", type: "address" }, { name: "until", type: "uint48" }], outputs: [] },
  { type: "function", name: "isOperator", stateMutability: "view",
    inputs: [{ name: "holder", type: "address" }, { name: "operator", type: "address" }], outputs: [{ type: "bool" }] },
] as const;

export const usdcMockAbi = [
  { type: "function", name: "mint", stateMutability: "nonpayable",
    inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "approve", stateMutability: "nonpayable",
    inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "balanceOf", stateMutability: "view",
    inputs: [{ name: "account", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "allowance", stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }], outputs: [{ type: "uint256" }] },
] as const;

// --- Auction V3: sealed bids + cUSDC collateral/settlement (redeployed 25/12/2026, T1/T2 fixes; previous 0x19268f…ceb2181 is history) ---
// ConfidentialAuctionV3 runs parallel to the v2 tBNB auction; v2 evidence
// (87 ideas / 100 auctions / Auction #100) is untouched. The winning amount
// is never made publicly decryptable — only winner index, meets-reserve and
// paid-enough booleans are revealed.
export const AUCTION_V3_ADDRESS = (process.env.NEXT_PUBLIC_AUCTION_V3_ADDRESS ??
  "0xbdc27678b8d97b38aac80d488cc13429893e4616") as `0x${string}`;

export const auctionV3Abi = [
  { type: "function", name: "nextAuctionId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "hasBid", stateMutability: "view", inputs: [{ type: "uint256" }, { type: "address" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "collateralClaimed", stateMutability: "view", inputs: [{ type: "uint256" }, { type: "address" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "accessLevel", stateMutability: "view", inputs: [{ type: "uint256" }, { type: "address" }], outputs: [{ type: "uint8" }] },
  { type: "function", name: "keyChunk", stateMutability: "view", inputs: [{ type: "uint256" }, { type: "uint8" }, { type: "uint8" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "getAuction", stateMutability: "view", inputs: [{ type: "uint256" }],
    outputs: [
      { name: "seller", type: "address" }, { name: "contentHash", type: "bytes32" },
      { name: "ciphertextURI", type: "string" }, { name: "category", type: "uint8" },
      { name: "reserve", type: "uint64" }, { name: "collateral", type: "uint64" },
      { name: "endTime", type: "uint64" }, { name: "settleDeadline", type: "uint64" },
      { name: "state", type: "uint8" }, { name: "winner", type: "address" },
      { name: "bidderCount", type: "uint256" }, { name: "keyCommitments", type: "bytes32[3]" },
    ] },
  { type: "function", name: "revealHandles", stateMutability: "view", inputs: [{ type: "uint256" }],
    outputs: [{ type: "bytes32" }, { type: "bytes32" }, { type: "bytes32" }, { type: "bytes32" }] },
  { type: "function", name: "placeBid", stateMutability: "nonpayable",
    inputs: [{ type: "uint256" }, { type: "bytes32" }, { type: "bytes32" }, { type: "bytes" }], outputs: [] },
  { type: "function", name: "closeAuction", stateMutability: "nonpayable", inputs: [{ type: "uint256" }], outputs: [] },
  { type: "function", name: "revealClose", stateMutability: "nonpayable",
    inputs: [{ type: "uint256" }, { type: "bytes" }, { type: "bytes" }], outputs: [] },
  { type: "function", name: "settle", stateMutability: "nonpayable",
    inputs: [{ type: "uint256" }, { type: "bytes32" }, { type: "bytes" }], outputs: [] },
  { type: "function", name: "finalizeSettlement", stateMutability: "nonpayable",
    inputs: [{ type: "uint256" }, { type: "bytes" }, { type: "bytes" }], outputs: [] },
  { type: "function", name: "refundCollateral", stateMutability: "nonpayable", inputs: [{ type: "uint256" }], outputs: [] },
  { type: "function", name: "deadlines", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "uint64" }, { type: "uint64" }, { type: "uint64" }, { type: "uint64" }] },
  { type: "function", name: "expireUnrevealedClose", stateMutability: "nonpayable", inputs: [{ type: "uint256" }], outputs: [] },
  { type: "function", name: "refundPaymentTimeout", stateMutability: "nonpayable", inputs: [{ type: "uint256" }], outputs: [] },
  { type: "function", name: "cancelExpired", stateMutability: "nonpayable", inputs: [{ type: "uint256" }], outputs: [] },
  { type: "function", name: "disputeHoldback", stateMutability: "nonpayable", inputs: [{ type: "uint256" }], outputs: [] },
  { type: "function", name: "releaseHoldback", stateMutability: "nonpayable", inputs: [{ type: "uint256" }], outputs: [] },
  { type: "function", name: "claimDisputeTimeout", stateMutability: "nonpayable", inputs: [{ type: "uint256" }], outputs: [] },
  { type: "function", name: "createAuction", stateMutability: "nonpayable",
    inputs: [{ name: "contentHash", type: "bytes32" }, { name: "hookHash", type: "bytes32" },
      { name: "ciphertextURI", type: "string" }, { name: "category", type: "uint8" },
      { name: "durationSeconds", type: "uint64" }, { name: "reserve", type: "uint64" },
      { name: "collateral", type: "uint64" }, { name: "keyCommitments", type: "bytes32[3]" },
      { name: "keyChunks", type: "bytes32[12]" }, { name: "inputProof", type: "bytes" }],
    outputs: [{ type: "uint256" }] },
  { type: "function", name: "collateralHandle", stateMutability: "view",
    inputs: [{ type: "uint256" }, { type: "address" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "bestBidHandle", stateMutability: "view",
    inputs: [{ type: "uint256" }, { type: "address" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "paymentTimeoutExtensions", stateMutability: "view",
    inputs: [{ type: "uint256" }], outputs: [{ type: "uint8" }] },
  { type: "function", name: "bidderIndex", stateMutability: "view",
    inputs: [{ type: "uint256" }, { type: "address" }], outputs: [{ type: "uint256" }] },
] as const;
