// V3 sealed attachments E2E on BSC testnet (97), 0 USD real.
// Seller lists with 5 real PNG images + 3 real files (PDF/TXT/CSV):
// image #1 sealed in the L2 bundle, images #2-5 + files in the L3 bundle,
// each bundle AES-256-GCM with its own key; the 3 level keys (doc/L2/L3)
// are FHE-escrowed at listing. Buyer buys L2 (5 cUSDC): opens image #1
// only, L3 chunks stay ACL-blocked. Buyer then buys L3 (25 cUSDC): opens
// every attachment, sha256 of each decrypted file matches the original.
// Ciphertext package is pinned to IPFS via the live signed-upload API and
// re-fetched from the gateway before decrypting. Seller never comes online
// after listing. Evidence -> docs/v3-attachments-evidence.json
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
const seller = load("deployer"), buyer = load("bidder2");
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const wallet = (account) => createWalletClient({ account, chain: bscTestnet, transport: http(RPC) });
const sdkFor = (account) => {
  const chain = { ...fheBscTestnet, network: RPC };
  return new ZamaSDK(createConfig({ chains: [chain], publicClient: pub, walletClient: wallet(account), relayers: { [chain.id]: node() } }));
};
const ev = { date: new Date().toISOString(), chainId: 97, v3: V3, token: CUSDC, seller: seller.address, buyer: buyer.address, txs: {}, attachments: [] };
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
];

// --- Real attachment bytes: 5 PNGs (generated, distinct) + PDF/TXT/CSV ---
const { deflateSync } = await import("zlib");
function pngBytes(seed) {
  const w = 64, h = 48, raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = y * (1 + w * 3) + 1 + x * 3;
    raw[o] = (x * 4 + seed * 40) % 256; raw[o + 1] = (y * 5 + seed * 70) % 256; raw[o + 2] = (seed * 110 + x + y) % 256;
  }
  const crcTable = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
  const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]);
}
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const att = (id, kind, name, mime, buf) => ({ id, kind, name, mime, size: buf.length, dataB64: buf.toString("base64"), _sha: sha256(buf) });
const images = [1, 2, 3, 4, 5].map((i) => att(`img${i}`, "image", `concept-${i}.png`, "image/png", pngBytes(i)));
const pdf = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\nIDEA attachment E2E " + ev.date + "\n");
const files = [
  att("file1", "file", "plan.pdf", "application/pdf", pdf),
  att("file2", "file", "notes.txt", "text/plain", Buffer.from("Sealed work notes. Level 3 only. " + ev.date + "\n")),
  att("file3", "file", "budget.csv", "text/csv", Buffer.from("item,cost\nprototype,100\nlaunch,500\n")),
];
for (const a of [...images, ...files]) ev.attachments.push({ name: a.name, kind: a.kind, mime: a.mime, size: a.size, sha256: a._sha, level: a.kind === "image" && a.id === "img1" ? 2 : 3 });
const strip = ({ _sha, ...rest }) => rest;

// --- Document + per-level AES-256 keys (doc / L2 media / L3 media) ---
const doc = "IDEA MARKETPLACE V3 attachments E2E: 5 sealed images + 3 sealed files, opened by level. " + ev.date;
const salt = crypto.randomBytes(32);
const contentHash = keccak256(Buffer.concat([salt, Buffer.from(doc)]));
const hookHash = keccak256(toBytes("V3 attachments: image #1 at Level 2, rest at Level 3, keys by FHE ACL"));
const keys = [crypto.randomBytes(32), crypto.randomBytes(32), crypto.randomBytes(32)];
const commitments = keys.map((k) => keccak256(k));
const encWith = (key, plaintext) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return { ciphertextB64: ct.toString("base64"), ivB64: iv.toString("base64") };
};
const pkg = {
  v: 3, contentHash, manifest: { images: images.length, files: files.length },
  doc: { ...encWith(keys[0], doc), saltB64: salt.toString("base64") },
  media: {
    l2: encWith(keys[1], JSON.stringify([strip(images[0])])),
    l3: encWith(keys[2], JSON.stringify([...images.slice(1), ...files].map(strip))),
  },
};
ev.manifest = pkg.manifest;
// Pin to IPFS via the live signed-upload API (no keys inside) — required here.
const body = JSON.stringify(pkg);
const sha = sha256(Buffer.from(body));
const ts = Date.now();
const signature = await seller.signMessage({ message: `IDEA MARKETPLACE ciphertext upload\nsha256:${sha}\nts:${ts}` });
const up = await fetch("https://idea-marketplace-zama.vercel.app/api/ciphertext", {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ package: body, sha256: sha, ts, signature }),
});
const upData = await up.json().catch(() => ({}));
console.log("ciphertext upload", up.status, JSON.stringify(upData));
if (!upData.uri?.startsWith("ipfs://")) throw new Error("IPFS pin failed: " + JSON.stringify(upData));
const ciphertextURI = upData.uri;
ev.ciphertextURI = ciphertextURI; ev.contentHash = contentHash; ev.packageSha256 = sha;

// --- LIST on V3 ---
const chunks = keys.flatMap((k) => [0, 1, 2, 3].map((i) => BigInt("0x" + k.subarray(i * 8, i * 8 + 8).toString("hex"))));
const sellerSdk = sdkFor(seller);
const encKeys = await sellerSdk.encrypt({
  values: chunks.map((value) => ({ value, type: "euint64" })),
  contractAddress: V3, userAddress: seller.address,
});
const prices = [1_000_000n, 5_000_000n, 25_000_000n];
ev.pricesCusdc = ["1", "5", "25"];
const ideaId = await read(V3, v3Abi, "nextIdeaId", []);
await send(seller, V3, v3Abi, "listIdea",
  [contentHash, hookHash, ciphertextURI, 2, prices, commitments, encKeys.encryptedValues, encKeys.inputProof], "listIdeaV3");
ev.ideaId = ideaId.toString();
console.log("listed V3 attachments idea", ev.ideaId);

// --- Buyer funds + operator ---
const amount = 100_000_000n;
const bal = await read(USDC, erc20Abi, "balanceOf", [buyer.address]);
if (bal < amount) await send(buyer, USDC, erc20Abi, "mint", [buyer.address, amount], "mintUsdcMock");
await send(buyer, USDC, erc20Abi, "approve", [CUSDC, amount], "approveWrap");
await send(buyer, CUSDC, cusdcAbi, "wrap", [buyer.address, amount], "wrapCusdc");
await send(buyer, CUSDC, cusdcAbi, "setOperator", [V3, Math.floor(Date.now() / 1000) + 3600], "setOperator");
const buyerSdk = sdkFor(buyer);

async function buyLevel(level) {
  const encAmt = await buyerSdk.encrypt({
    values: [{ value: prices[level - 1], type: "euint64" }], contractAddress: V3, userAddress: buyer.address,
  });
  const escrowId = await read(V3, v3Abi, "nextEscrowId", []);
  await send(buyer, V3, v3Abi, "openUnlock", [ideaId, level, encAmt.encryptedValues[0], encAmt.inputProof], `openUnlockL${level}`);
  const esc = await read(V3, v3Abi, "getEscrow", [escrowId]);
  const reveal = await buyerSdk.decryption.decryptPublicValues([esc[11]]);
  const paidEnough = Boolean(reveal.clearValues[esc[11]]);
  console.log(`level ${level} paidEnough`, paidEnough);
  if (!paidEnough) throw new Error(`level ${level} paid-enough=false`);
  await send(buyer, V3, v3Abi, "finalizeUnlock", [escrowId, reveal.abiEncodedClearValues, reveal.decryptionProof], `finalizeUnlockL${level}`);
  return escrowId;
}
async function decryptChunks(level) {
  const handles = [];
  for (let i = 0; i < 4; i++) handles.push(await read(V3, v3Abi, "keyChunk", [ideaId, level, i]));
  const res = await buyerSdk.decryption.decryptValues(handles.map((h) => ({ encryptedValue: h, contractAddress: V3 })));
  const words = handles.map((h) => BigInt(res[h]));
  return Buffer.concat(words.map((w) => Buffer.from(w.toString(16).padStart(16, "0"), "hex")));
}
const decWith = (key, bundle) => {
  const ctBuf = Buffer.from(bundle.ciphertextB64, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(bundle.ivB64, "base64"));
  d.setAuthTag(ctBuf.subarray(ctBuf.length - 16));
  return Buffer.concat([d.update(ctBuf.subarray(0, ctBuf.length - 16)), d.final()]).toString("utf8");
};
// Re-fetch the package from IPFS gateway (buyer machine simulation).
const cid = ciphertextURI.slice("ipfs://".length);
let fetched = null;
for (const gw of ["https://gateway.pinata.cloud/ipfs/", "https://ipfs.io/ipfs/", "https://dweb.link/ipfs/"]) {
  try { const r = await fetch(gw + cid); if (r.ok) { fetched = await r.text(); ev.gateway = gw; break; } } catch {}
}
if (!fetched) throw new Error("IPFS gateway fetch failed");
ev.ipfsFetchSha256Match = sha256(Buffer.from(fetched)) === sha;
const remotePkg = JSON.parse(fetched);
console.log("ipfs fetch sha match", ev.ipfsFetchSha256Match, "manifest", JSON.stringify(remotePkg.manifest));

// --- Buy L2: image #1 only, L3 blocked ---
ev.escrowL2 = (await buyLevel(2)).toString();
ev.accessAfterL2 = Number(await read(V3, v3Abi, "accessLevel", [ideaId, buyer.address]));
const l2Key = await decryptChunks(2);
ev.keyL2CommitmentMatch = keccak256(l2Key) === commitments[1];
const l2Opened = JSON.parse(decWith(l2Key, remotePkg.media.l2));
ev.l2Opened = l2Opened.map((a) => a.name);
ev.l2ImageSha256Match = l2Opened.length === 1 && sha256(Buffer.from(l2Opened[0].dataB64, "base64")) === images[0]._sha;
try {
  const l3try = await decryptChunks(3);
  ev.level3BlockedAtL2 = keccak256(l3try) !== commitments[2];
} catch (e) {
  ev.level3BlockedAtL2 = true;
  console.log("level3 blocked at L2 as expected:", String(e.message || e).slice(0, 120));
}
console.log("after L2 access", ev.accessAfterL2, "opened", ev.l2Opened, "shaMatch", ev.l2ImageSha256Match, "l3Blocked", ev.level3BlockedAtL2);

// --- Buy L3: everything opens, hashes match ---
ev.escrowL3 = (await buyLevel(3)).toString();
ev.accessAfterL3 = Number(await read(V3, v3Abi, "accessLevel", [ideaId, buyer.address]));
const l3Key = await decryptChunks(3);
ev.keyL3CommitmentMatch = keccak256(l3Key) === commitments[2];
const l3Opened = JSON.parse(decWith(l3Key, remotePkg.media.l3));
ev.l3Opened = l3Opened.map((a) => a.name);
const originals = new Map([...images, ...files].map((a) => [a.name, a._sha]));
ev.l3AllSha256Match = l3Opened.length === 7 &&
  l3Opened.every((a) => sha256(Buffer.from(a.dataB64, "base64")) === originals.get(a.name));
const docKey = await decryptChunks(1);
ev.documentDecryptMatch = decWith(docKey, remotePkg.doc) === doc;
console.log("after L3 access", ev.accessAfterL3, "opened", ev.l3Opened, "allShaMatch", ev.l3AllSha256Match, "docMatch", ev.documentDecryptMatch);

ev.gasTbnb = formatEther(gasWei);
fs.writeFileSync(new URL("../../docs/v3-attachments-evidence.json", import.meta.url), JSON.stringify(ev, null, 2));
console.log("EVIDENCE", JSON.stringify(ev, null, 2));
const pass = ev.ipfsFetchSha256Match && ev.accessAfterL2 === 2 && ev.l2ImageSha256Match &&
  ev.level3BlockedAtL2 && ev.accessAfterL3 === 3 && ev.l3AllSha256Match && ev.documentDecryptMatch;
if (!pass) process.exit(3);
console.log("V3 ATTACHMENTS E2E PASS");

process.exit(0);
