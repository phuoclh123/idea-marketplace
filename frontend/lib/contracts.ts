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
