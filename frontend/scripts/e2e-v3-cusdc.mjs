// V3 confidential settlement E2E on BSC testnet (97), 0 USD real.
// Seller lists with AES-256 keys escrowed under FHE (12 euint64 chunks),
// buyer pays cUSDC (ERC-7984) via operator + confidentialTransferFrom,
// anyone finalizes with the KMS proof, buyer user-decrypts the granted
// key chunks WITHOUT the seller coming online. Level-3 chunks must stay
// ACL-blocked for a level-2 buyer. Evidence -> docs/v3-e2e-evidence.json
// Keys: assistant-managed testnet wallets (600), never printed.
import fs from "fs"; import os from "os"; import path from "path"; import crypto from "crypto";
import { createPublicClient, createWalletClient, http, keccak256, toBytes, formatEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";

const RPC = process.env.BSC_TESTNET_RPC_URL ?? "https://bsc-testnet-dataseed.bnbchain.org";
const V3 = "0x3eb281bcf19952e0ac1a1cc3449c1610b73b6709";
const CUSDC = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const USDC = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";
const walletDir = path.join(os.homedir(), "workspace/testnet-airdrop/wallets");
const load = (role) => privateKeyToAccount(
  JSON.parse(fs.readFileSync(path.join(walletDir, `idea-marketplace-${role}.json`), "utf8")).privateKey);
const seller = load("deployer"), buyer = load("bidder1");
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const wallet = (account) => createWalletClient({ account, chain: bscTestnet, transport: http(RPC) });
const sdkFor = (account) => {
  const chain = { ...fheBscTestnet, network: RPC };
  return new ZamaSDK(createConfig({ chains: [chain], publicClient: pub, walletClient: wallet(account), relayers: { [chain.id]: node() } }));
};
const ev = { date: new Date().toISOString(), chainId: 97, v3: V3, token: CUSDC, seller: seller.address, buyer: buyer.address, txs: {} };
let gasWei = 0n;
async function send(account, address, abi, functionName, args, label) {
  const hash = await wallet(account).writeContract({ address, abi, functionName, args });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  gasWei += receipt.gasUsed * (receipt.effectiveGasPrice ?? 0n);
  console.log(`${label ?? functionName}: tx ${hash} status ${receipt.status} gas ${receipt.gasUsed}`);
  if (receipt.status !== "success") throw new Error(`${functionName} reverted`);
  ev.txs[label ?? functionName] = hash;
  return receipt;
}
const read = (address, abi, functionName, args) => pub.readContract({ address, abi, functionName, args });

const v3Abi = [
  { type: "function", name: "nextIdeaId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "nextEscrowId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "listIdea", stateMutability: "nonpayable",
    inputs: [{ type: "bytes32" }, { type: "bytes32" }, { type: "string" }, { type: "uint8" },
      { type: "uint64[3]" }, { type: "bytes32[3]" }, { type: "bytes32[12]" }, { type: "bytes" }],
    outputs: [{ type: "uint256" }] },
  { type: "function", name: "openUnlock", stateMutability: "nonpayable",
    inputs: [{ type: "uint256" }, { type: "uint8" }, { type: "bytes32" }, { type: "bytes" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "finalizeUnlock", stateMutability: "nonpayable",
    inputs: [{ type: "uint256" }, { type: "bytes" }, { type: "bytes" }], outputs: [] },
  { type: "function", name: "accessLevel", stateMutability: "view", inputs: [{ type: "uint256" }, { type: "address" }], outputs: [{ type: "uint8" }] },
  { type: "function", name: "keyChunk", stateMutability: "view", inputs: [{ type: "uint256" }, { type: "uint8" }, { type: "uint8" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "getEscrow", stateMutability: "view", inputs: [{ type: "uint256" }],
    outputs: [{ type: "address" }, { type: "address" }, { type: "uint256" }, { type: "uint8" }, { type: "uint64" },
      { type: "uint64" }, { type: "uint8" }, { type: "uint64" }, { type: "uint64" }, { type: "uint64" },
      { type: "bytes32" }, { type: "bytes32" }] },
  { type: "function", name: "getIdea", stateMutability: "view", inputs: [{ type: "uint256" }],
    outputs: [{ type: "tuple", components: [
      { name: "creator", type: "address" }, { name: "contentHash", type: "bytes32" }, { name: "hookHash", type: "bytes32" },
      { name: "ciphertextURI", type: "string" }, { name: "category", type: "uint8" },
      { name: "prices", type: "uint64[3]" }, { name: "keyCommitments", type: "bytes32[3]" },
      { name: "createdAt", type: "uint64" }, { name: "active", type: "bool" }, { name: "soldExclusive", type: "bool" }] }] },
];
const erc20Abi = [
  { type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] },
];
const cusdcAbi = [
  { type: "function", name: "wrap", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "setOperator", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint48" }], outputs: [] },
  { type: "function", name: "isOperator", stateMutability: "view", inputs: [{ type: "address" }, { type: "address" }], outputs: [{ type: "bool" }] },
];

// --- Document + per-level AES-256 keys (client-side only) ---
const doc = "IDEA MARKETPLACE V3 E2E document: confidential cUSDC settlement with FHE-escrowed keys, seller offline at delivery. " + ev.date;
const salt = crypto.randomBytes(32);
const contentHash = keccak256(Buffer.concat([salt, Buffer.from(doc)]));
const hookHash = keccak256(toBytes("V3: pay in confidential cUSDC, keys delivered by FHE ACL, seller offline"));
const keys = [crypto.randomBytes(32), crypto.randomBytes(32), crypto.randomBytes(32)];
const commitments = keys.map((k) => keccak256(k));
const encWith = (key, plaintext) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return { ciphertextB64: ct.toString("base64"), ivB64: iv.toString("base64") };
};
const pkg = {
  v: 3, contentHash, manifest: { images: 0, files: 0 },
  doc: { ...encWith(keys[0], doc), saltB64: salt.toString("base64") },
  media: { l2: encWith(keys[1], "Level 2 detail: " + doc), l3: encWith(keys[2], "Level 3 full: " + doc) },
};
// Pin ciphertext package to IPFS via the live signed-upload API (no keys inside).
let ciphertextURI = `local-vault://${contentHash}`;
try {
  const body = JSON.stringify(pkg);
  const sha = crypto.createHash("sha256").update(body).digest("hex");
  const ts = Date.now();
  const signature = await seller.signMessage({ message: `IDEA MARKETPLACE ciphertext upload\nsha256:${sha}\nts:${ts}` });
  const res = await fetch("https://idea-marketplace-zama.vercel.app/api/ciphertext", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ package: body, sha256: sha, ts, signature }),
  });
  const data = await res.json().catch(() => ({}));
  console.log("ciphertext upload", res.status, JSON.stringify(data));
  if (data.uri?.startsWith("ipfs://")) ciphertextURI = data.uri;
} catch (e) { console.log("ciphertext upload failed, local-vault label:", e.message); }
ev.ciphertextURI = ciphertextURI; ev.contentHash = contentHash;

// --- LIST: encrypt 12 key chunks for V3 + seller in one bundle ---
const chunks = keys.flatMap((k) => [0, 1, 2, 3].map((i) => BigInt("0x" + k.subarray(i * 8, i * 8 + 8).toString("hex"))));
const sellerSdk = sdkFor(seller);
const encKeys = await sellerSdk.encrypt({
  values: chunks.map((value) => ({ value, type: "euint64" })),
  contractAddress: V3, userAddress: seller.address,
});
const prices = [1_000_000n, 5_000_000n, 25_000_000n]; // 1 / 5 / 25 cUSDC (6 dp)
ev.pricesCusdc = ["1", "5", "25"];
const ideaId = await read(V3, v3Abi, "nextIdeaId", []);
await send(seller, V3, v3Abi, "listIdea",
  [contentHash, hookHash, ciphertextURI, 2, prices, commitments, encKeys.encryptedValues, encKeys.inputProof], "listIdeaV3");
ev.ideaId = ideaId.toString();
console.log("listed V3 idea", ev.ideaId);

// --- Buyer funds: mint + wrap 100 cUSDC (mock, free) ---
const amount = 100_000_000n;
const bal = await read(USDC, erc20Abi, "balanceOf", [buyer.address]);
if (bal < amount) await send(buyer, USDC, erc20Abi, "mint", [buyer.address, amount], "mintUsdcMock");
await send(buyer, USDC, erc20Abi, "approve", [CUSDC, amount], "approveWrap");
await send(buyer, CUSDC, cusdcAbi, "wrap", [buyer.address, amount], "wrapCusdc");

// --- OPEN unlock level 2 (5 cUSDC): short operator grant + encrypted amount ---
const until = Math.floor(Date.now() / 1000) + 3600;
await send(buyer, CUSDC, cusdcAbi, "setOperator", [V3, until], "setOperator");
console.log("isOperator", await read(CUSDC, cusdcAbi, "isOperator", [buyer.address, V3]));
const buyerSdk = sdkFor(buyer);
const encAmt = await buyerSdk.encrypt({
  values: [{ value: prices[1], type: "euint64" }], contractAddress: V3, userAddress: buyer.address,
});
const escrowId = await read(V3, v3Abi, "nextEscrowId", []);
await send(buyer, V3, v3Abi, "openUnlock", [ideaId, 2, encAmt.encryptedValues[0], encAmt.inputProof], "openUnlock");
ev.escrowId = escrowId.toString(); ev.level = 2;

// --- FINALIZE with KMS proof (anyone; seller does nothing) ---
const esc = await read(V3, v3Abi, "getEscrow", [escrowId]);
const paidEnoughHandle = esc[11];
console.log("escrow state", esc[6], "paidEnoughHandle", paidEnoughHandle);
const reveal = await buyerSdk.decryption.decryptPublicValues([paidEnoughHandle]);
console.log("paidEnough clear", JSON.stringify(reveal.clearValues, (_, v) => typeof v === "bigint" ? v.toString() : v));
ev.paidEnough = Boolean(reveal.clearValues[paidEnoughHandle]);
await send(buyer, V3, v3Abi, "finalizeUnlock", [escrowId, reveal.abiEncodedClearValues, reveal.decryptionProof], "finalizeUnlock");
const esc2 = await read(V3, v3Abi, "getEscrow", [escrowId]);
ev.escrowStateAfterFinalize = Number(esc2[6]); // 2 = Holdback
ev.holdbackCusdcBaseUnits = esc2[5].toString();
ev.accessLevelBuyer = Number(await read(V3, v3Abi, "accessLevel", [ideaId, buyer.address]));
console.log("finalized state", ev.escrowStateAfterFinalize, "holdback", ev.holdbackCusdcBaseUnits, "access", ev.accessLevelBuyer);

// --- Buyer user-decrypts granted key chunks (seller offline) ---
async function decryptChunks(level) {
  const handles = [];
  for (let i = 0; i < 4; i++) handles.push(await read(V3, v3Abi, "keyChunk", [ideaId, level, i]));
  const res = await buyerSdk.decryption.decryptValues(handles.map((h) => ({ encryptedValue: h, contractAddress: V3 })));
  const words = handles.map((h) => BigInt(res[h]));
  return Buffer.concat(words.map((w) => Buffer.from(w.toString(16).padStart(16, "0"), "hex")));
}
for (const level of [1, 2]) {
  const got = await decryptChunks(level);
  const ok = keccak256(got) === commitments[level - 1];
  console.log(`level ${level} key decrypt commitment match:`, ok);
  ev[`keyLevel${level}CommitmentMatch`] = ok;
  if (!ok) throw new Error(`level ${level} key mismatch`);
}
// Decrypt the actual document with the recovered level-1 key.
const l1Key = await decryptChunks(1);
const ctBuf = Buffer.from(pkg.doc.ciphertextB64, "base64");
const decipher = crypto.createDecipheriv("aes-256-gcm", l1Key, Buffer.from(pkg.doc.ivB64, "base64"));
decipher.setAuthTag(ctBuf.subarray(ctBuf.length - 16));
const plain = Buffer.concat([decipher.update(ctBuf.subarray(0, ctBuf.length - 16)), decipher.final()]).toString("utf8");
ev.documentDecryptMatch = plain === doc;
console.log("document decrypt match:", ev.documentDecryptMatch);
// Level 3 must remain ACL-blocked.
try {
  const l3 = await decryptChunks(3);
  ev.level3Blocked = keccak256(l3) !== commitments[2];
  console.log("level3 decrypt returned something, commitment match:", !ev.level3Blocked);
} catch (e) {
  ev.level3Blocked = true;
  console.log("level3 decrypt blocked as expected:", String(e.message || e).slice(0, 160));
}
ev.gasTbnb = formatEther(gasWei);
ev.sellerBalanceTbnb = formatEther(await pub.getBalance({ address: seller.address }));
ev.buyerBalanceTbnb = formatEther(await pub.getBalance({ address: buyer.address }));
fs.writeFileSync(new URL("../../docs/v3-e2e-evidence.json", import.meta.url), JSON.stringify(ev, null, 2));
console.log("EVIDENCE", JSON.stringify(ev, null, 2));
if (!ev.paidEnough || ev.accessLevelBuyer !== 2 || !ev.documentDecryptMatch || !ev.level3Blocked) process.exit(3);
console.log("V3 E2E PASS");
