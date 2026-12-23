import fs from "fs"; import os from "os"; import path from "path"; import crypto from "crypto";
process.chdir("/home/hatch/workspace/idea-marketplace/frontend");
const { createPublicClient, createWalletClient, http, keccak256, formatEther } = await import("viem");
const { privateKeyToAccount } = await import("viem/accounts");
const { bscTestnet } = await import("viem/chains");
const { ZamaSDK } = await import("@zama-fhe/sdk");
const { node } = await import("@zama-fhe/sdk/node");
const { createConfig } = await import("@zama-fhe/sdk/viem");
const { bscTestnet: fheBscTestnet } = await import("@zama-fhe/sdk/chains");
const RPC = "https://bsc-testnet-dataseed.bnbchain.org";
const V3 = "0x3eb281bcf19952e0ac1a1cc3449c1610b73b6709";
const walletDir = path.join(os.homedir(), "workspace/testnet-airdrop/wallets");
const load = (r) => privateKeyToAccount(JSON.parse(fs.readFileSync(path.join(walletDir, `idea-marketplace-${r}.json`), "utf8")).privateKey);
const seller = load("deployer"), buyer = load("bidder1");
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const wallet = (a) => createWalletClient({ account: a, chain: bscTestnet, transport: http(RPC) });
const chain = { ...fheBscTestnet, network: RPC };
const buyerSdk = new ZamaSDK(createConfig({ chains: [chain], publicClient: pub, walletClient: wallet(buyer), relayers: { [chain.id]: node() } }));
const abi = [
  { type: "function", name: "finalizeUnlock", stateMutability: "nonpayable", inputs: [{ type: "uint256" }, { type: "bytes" }, { type: "bytes" }], outputs: [] },
  { type: "function", name: "accessLevel", stateMutability: "view", inputs: [{ type: "uint256" }, { type: "address" }], outputs: [{ type: "uint8" }] },
  { type: "function", name: "keyChunk", stateMutability: "view", inputs: [{ type: "uint256" }, { type: "uint8" }, { type: "uint8" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "getEscrow", stateMutability: "view", inputs: [{ type: "uint256" }],
    outputs: [{ type: "address" }, { type: "address" }, { type: "uint256" }, { type: "uint8" }, { type: "uint64" }, { type: "uint64" }, { type: "uint8" }, { type: "uint64" }, { type: "uint64" }, { type: "uint64" }, { type: "bytes32" }, { type: "bytes32" }] },
  { type: "function", name: "getIdea", stateMutability: "view", inputs: [{ type: "uint256" }],
    outputs: [{ type: "tuple", components: [
      { name: "creator", type: "address" }, { name: "contentHash", type: "bytes32" }, { name: "hookHash", type: "bytes32" },
      { name: "ciphertextURI", type: "string" }, { name: "category", type: "uint8" }, { name: "prices", type: "uint64[3]" },
      { name: "keyCommitments", type: "bytes32[3]" }, { name: "createdAt", type: "uint64" }, { name: "active", type: "bool" }, { name: "soldExclusive", type: "bool" }] }] },
];
const read = (f, args) => pub.readContract({ address: V3, abi, functionName: f, args });
const ideaId = 1n, escrowId = 1n;
const idea = await read("getIdea", [ideaId]);
console.log("idea", idea.creator, idea.ciphertextURI, idea.prices.map(String));
let esc = await read("getEscrow", [escrowId]);
console.log("escrow state", esc[6], "level", esc[3], "price", esc[4].toString(), "revealDeadline", new Date(Number(esc[7]) * 1000).toISOString());
let finalizeTx = null;
if (Number(esc[6]) === 1) {
  const reveal = await buyerSdk.decryption.decryptPublicValues([esc[11]]);
  console.log("paidEnough", reveal.clearValues[esc[11]]);
  finalizeTx = await wallet(buyer).writeContract({ address: V3, abi, functionName: "finalizeUnlock", args: [escrowId, reveal.abiEncodedClearValues, reveal.decryptionProof] });
  const r = await pub.waitForTransactionReceipt({ hash: finalizeTx });
  console.log("finalize tx", finalizeTx, r.status, "gas", r.gasUsed.toString());
  if (r.status !== "success") throw new Error("finalize reverted");
}
esc = await read("getEscrow", [escrowId]);
const access = Number(await read("accessLevel", [ideaId, buyer.address]));
console.log("state after", esc[6], "holdback", esc[5].toString(), "access", access);
async function decryptChunks(level) {
  const handles = [];
  for (let i = 0; i < 4; i++) handles.push(await read("keyChunk", [ideaId, level, i]));
  const res = await buyerSdk.decryption.decryptValues(handles.map((h) => ({ encryptedValue: h, contractAddress: V3 })));
  return Buffer.concat(handles.map((h) => Buffer.from(BigInt(res[h]).toString(16).padStart(16, "0"), "hex")));
}
const out = { finalizeTx, state: Number(esc[6]), holdback: esc[5].toString(), access };
for (const level of [1, 2]) {
  const k = await decryptChunks(level);
  out[`keyLevel${level}Match`] = keccak256(k) === idea.keyCommitments[level - 1];
  console.log(`level${level} key commitment match`, out[`keyLevel${level}Match`]);
  if (level === 1) out._l1 = k;
}
// Fetch ciphertext from IPFS gateway and decrypt document with recovered key.
const cid = idea.ciphertextURI.replace("ipfs://", "");
const pkgRes = await fetch(`https://gateway.pinata.cloud/ipfs/${cid}`);
const pkg = await pkgRes.json();
console.log("ipfs fetch", pkgRes.status, "pkg v", pkg.v, "contentHash match", pkg.contentHash === idea.contentHash);
const ct = Buffer.from(pkg.doc.ciphertextB64, "base64");
const dec = crypto.createDecipheriv("aes-256-gcm", out._l1, Buffer.from(pkg.doc.ivB64, "base64"));
dec.setAuthTag(ct.subarray(ct.length - 16));
const plain = Buffer.concat([dec.update(ct.subarray(0, ct.length - 16)), dec.final()]).toString("utf8");
out.documentDecryptOk = plain.startsWith("IDEA MARKETPLACE V3 E2E document");
console.log("document decrypt ok", out.documentDecryptOk, JSON.stringify(plain.slice(0, 90)));
try {
  const l3 = await decryptChunks(3);
  out.level3Blocked = keccak256(l3) !== idea.keyCommitments[2];
  console.log("level3 returned, match", !out.level3Blocked);
} catch (e) { out.level3Blocked = true; console.log("level3 blocked:", String(e.message || e).slice(0, 200)); }
delete out._l1;
out.sellerBal = formatEther(await pub.getBalance({ address: seller.address }));
out.buyerBal = formatEther(await pub.getBalance({ address: buyer.address }));
console.log("RESULT", JSON.stringify(out));
