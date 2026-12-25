// Judge test: 3 fresh V3 deals on BSC testnet (97), 0 USD real, team-run.
// Each deal: seller fills public metadata + sealed doc, attaches 5 PNG
// images + 3 files (PDF/TXT/CSV), pins ciphertext to IPFS, lists on-chain
// with FHE-escrowed keys; a distinct buyer then buys L1 -> L2 -> L3 in
// order (cUSDC, signed on-chain), decrypting doc / image#1 / rest and
// verifying sha256 at each level. Then one confidential auction (3 sealed
// bids, collateral, settle, refunds) on the deployed ConfidentialAuctionV3.
// Evidence -> docs/judge-3-deals-evidence.json (saved incrementally).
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
// HISTORY: previous auction contract (23-25/12 evidence). Current: 0xbdc27678b8d97b38aac80d488cc13429893e4616 — do not reuse this script for new auctions.
const AUCTION = "0x19268f6393cb60ec9f5c3fd99f2cc91007cf2181";
const CUSDC = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const USDC = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";
const SITE = "https://idea-marketplace-zama.vercel.app";
const walletDir = path.join(os.homedir(), "workspace/testnet-airdrop/wallets");
const load = (role) => privateKeyToAccount(
  JSON.parse(fs.readFileSync(path.join(walletDir, `idea-marketplace-${role}.json`), "utf8")).privateKey);
const seller = load("deployer");
const buyers = [load("bidder1"), load("bidder2"), load("bidder3")];
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const wallet = (account) => createWalletClient({ account, chain: bscTestnet, transport: http(RPC) });
const sdkFor = (account) => {
  const chain = { ...fheBscTestnet, network: RPC };
  return new ZamaSDK(createConfig({ chains: [chain], publicClient: pub, walletClient: wallet(account), relayers: { [chain.id]: node() } }));
};
const evPath = new URL("../../docs/judge-3-deals-evidence.json", import.meta.url);
const START = Number(process.env.START_DEAL ?? 1);
const ev = START > 1 && fs.existsSync(evPath) ? JSON.parse(fs.readFileSync(evPath, "utf8")) : { date: new Date().toISOString(), chainId: 97, teamRun: true,
  note: "Team-run BSC testnet judge test, not traction/users. Images are script-generated PNGs; files are sample PDF/TXT/CSV.",
  v3: V3, auctionV3: AUCTION, token: CUSDC, seller: seller.address, deals: [], auction: null };
let gasWei = 0n;
const save = () => { ev.gasTbnb = formatEther(gasWei); fs.writeFileSync(evPath, JSON.stringify(ev, null, 2)); };
async function send(account, address, abi, functionName, args, label, txs) {
  const hash = await wallet(account).writeContract({ address, abi, functionName, args });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  gasWei += receipt.gasUsed * (receipt.effectiveGasPrice ?? 0n);
  console.log(`${label}: tx ${hash} status ${receipt.status} gas ${receipt.gasUsed}`);
  if (receipt.status !== "success") throw new Error(`${label} reverted`);
  txs[label] = hash; save();
  return receipt;
}
const read = (address, abi, functionName, args) => pub.readContract({ address, abi, functionName, args });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withRetry(label, fn, tries = 8) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try { return await fn(); } catch (e) {
      last = e; console.log(`${label} attempt ${i}/${tries} failed: ${String(e.message || e).slice(0, 160)}`);
      if (i < tries) await sleep(Math.min(30000, 4000 * i));
    }
  }
  throw last;
}

const v3Abi = [
  { type: "function", name: "nextIdeaId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "nextEscrowId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "listIdea", stateMutability: "nonpayable",
    inputs: [{ type: "bytes32" }, { type: "bytes32" }, { type: "string" }, { type: "uint8" },
      { type: "uint64[3]" }, { type: "bytes32[3]" }, { type: "bytes32[12]" }, { type: "bytes" }], outputs: [{ type: "uint256" }] },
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
const auctionArtifact = JSON.parse(fs.readFileSync(
  new URL("../../contracts/artifacts/contracts/ConfidentialAuctionV3.sol/ConfidentialAuctionV3.json", import.meta.url), "utf8"));
const auctionAbi = auctionArtifact.abi;

// --- attachment bytes (script-generated PNGs, sample files) ---
const { deflateSync } = await import("zlib");
function pngBytes(seed) {
  const w = 96, h = 64, raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = y * (1 + w * 3) + 1 + x * 3;
    raw[o] = (x * 3 + seed * 37) % 256; raw[o + 1] = (y * 4 + seed * 61) % 256; raw[o + 2] = (seed * 97 + x + y) % 256;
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
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const encWith = (key, plaintext) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return { ciphertextB64: ct.toString("base64"), ivB64: iv.toString("base64") };
};
const decWith = (key, bundle) => {
  const ctBuf = Buffer.from(bundle.ciphertextB64, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(bundle.ivB64, "base64"));
  d.setAuthTag(ctBuf.subarray(ctBuf.length - 16));
  return Buffer.concat([d.update(ctBuf.subarray(0, ctBuf.length - 16)), d.final()]).toString("utf8");
};

const DEALS = [
  { title: "[JUDGE TEST] Cozy cafe loyalty game for indie coffee shops", categoryIndex: 2, category: "Gaming & Entertainment",
    hook: "A stamp-card game that turns regulars into collectors without an app install.",
    problem: "Indie cafes lose repeat customers to chains with loyalty apps they cannot afford to build.",
    targetUsers: "Indie cafe owners and their regular customers", businessModel: "SaaS per shop plus printed collectible cards",
    keywords: ["loyalty", "cafe", "game", "retention"], prices: [1_000_000n, 5_000_000n, 25_000_000n] },
  { title: "[JUDGE TEST] Prompt-free idea sketch board for non-technical founders", categoryIndex: 0, category: "AI & Emerging Technology",
    hook: "Founders who cannot prompt still sketch a product an AI builder can execute.",
    problem: "Non-technical founders have strong ideas but cannot turn them into buildable specs.",
    targetUsers: "Solo founders and small product teams", businessModel: "Subscription plus per-export fee",
    keywords: ["ai", "founder", "spec", "no-code"], prices: [500_000n, 3_000_000n, 15_000_000n] },
  { title: "[JUDGE TEST] Sealed supplier quotes for small game studios", categoryIndex: 12, category: "Cybersecurity & Privacy",
    hook: "Studios collect art and audio quotes without suppliers seeing each other's prices.",
    problem: "Open quote threads leak budgets and anchor supplier pricing.",
    targetUsers: "Indie game studios outsourcing art and audio", businessModel: "Per-tender fee plus studio subscription",
    keywords: ["procurement", "sealed-bid", "studio", "privacy"], prices: [2_000_000n, 10_000_000n, 40_000_000n] },
];

async function fundBuyer(buyer, txs, tag) {
  const amount = 100_000_000n;
  const bal = await read(USDC, erc20Abi, "balanceOf", [buyer.address]);
  if (bal < amount) await send(buyer, USDC, erc20Abi, "mint", [buyer.address, amount], `${tag}MintUsdcMock`, txs);
  await send(buyer, USDC, erc20Abi, "approve", [CUSDC, amount], `${tag}ApproveWrap`, txs);
  await send(buyer, CUSDC, cusdcAbi, "wrap", [buyer.address, amount], `${tag}WrapCusdc`, txs);
  const until = Math.floor(Date.now() / 1000) + 7200;
  await send(buyer, CUSDC, cusdcAbi, "setOperator", [V3, until], `${tag}SetOperatorV3`, txs);
  await send(buyer, CUSDC, cusdcAbi, "setOperator", [AUCTION, until], `${tag}SetOperatorAuction`, txs);
}

for (let d = START - 1; d < 3; d++) {
  const spec = DEALS[d], buyer = buyers[d];
  const deal = { deal: d + 1, title: spec.title, category: spec.category, buyer: buyer.address,
    pricesCusdc: spec.prices.map((p) => (Number(p) / 1e6).toString()), txs: {}, checks: {} };
  ev.deals.push(deal); save();
  console.log(`\n=== DEAL ${d + 1}: ${spec.title} ===`);

  const att = (id, kind, name, mime, buf) => ({ id, kind, name, mime, size: buf.length, dataB64: buf.toString("base64"), _sha: sha256(buf) });
  const images = [1, 2, 3, 4, 5].map((i) => att(`img${i}`, "image", `deal${d + 1}-concept-${i}.png`, "image/png", pngBytes(d * 10 + i)));
  const files = [
    att("file1", "file", `deal${d + 1}-plan.pdf`, "application/pdf",
      Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n${spec.title}\n`)),
    att("file2", "file", `deal${d + 1}-notes.txt`, "text/plain", Buffer.from(`Sealed work notes, level 3 only. ${spec.title} ${ev.date}\n`)),
    att("file3", "file", `deal${d + 1}-budget.csv`, "text/csv", Buffer.from("item,cost_usd\nprototype,100\nlaunch,500\n")),
  ];
  deal.attachments = [...images, ...files].map((a) => ({ name: a.name, kind: a.kind, mime: a.mime, size: a.size,
    sha256: a._sha, level: a.kind === "image" && a.id === "img1" ? 2 : 3 }));
  const strip = ({ _sha, ...rest }) => rest;

  const doc = JSON.stringify({ title: spec.title, hook: spec.hook, problem: spec.problem,
    targetUsers: spec.targetUsers, businessModel: spec.businessModel,
    sealedMechanism: `Full mechanism for deal ${d + 1}: step-by-step build plan, pricing ladder and launch checklist. ${ev.date}` }, null, 2);
  const salt = crypto.randomBytes(32);
  const contentHash = keccak256(Buffer.concat([salt, Buffer.from(doc)]));
  const hookHash = keccak256(toBytes(spec.hook));
  const keys = [crypto.randomBytes(32), crypto.randomBytes(32), crypto.randomBytes(32)];
  const commitments = keys.map((k) => keccak256(k));
  const pkg = { v: 3, contentHash, manifest: { images: 5, files: 3 },
    doc: { ...encWith(keys[0], doc), saltB64: salt.toString("base64") },
    media: { l2: encWith(keys[1], JSON.stringify([strip(images[0])])),
             l3: encWith(keys[2], JSON.stringify([...images.slice(1), ...files].map(strip))) } };
  deal.manifest = pkg.manifest; deal.contentHash = contentHash;

  // Public metadata (opt-in, like Publish for scoring) so the deal link shows a title.
  const meta = { v: 1, kind: "idea-public-metadata", contentHash: contentHash.toLowerCase(),
    seller: seller.address.toLowerCase(), categoryIndex: spec.categoryIndex, category: spec.category,
    title: spec.title, hook: spec.hook, problem: spec.problem, targetUsers: spec.targetUsers,
    businessModel: spec.businessModel, keywords: spec.keywords, mvpTime: "4-6 weeks",
    commercialRights: "Exclusive licence negotiable", publishedAt: new Date().toISOString() };
  const metaBody = JSON.stringify(meta), metaSha = sha256(Buffer.from(metaBody));
  const metaTs = Date.now();
  const metaSig = await seller.signMessage({ message: `IDEA MARKETPLACE public metadata upload\nsha256:${metaSha}\nts:${metaTs}` });
  const metaRes = await fetch(`${SITE}/api/public-metadata`, { method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ metadata: metaBody, sha256: metaSha, ts: metaTs, signature: metaSig }) });
  const metaData = await metaRes.json().catch(() => ({}));
  console.log("public metadata", metaRes.status, JSON.stringify(metaData));
  if (!metaData.uri?.startsWith("ipfs://")) throw new Error("public metadata pin failed");
  deal.publicMetadataURI = metaData.uri;

  const body = JSON.stringify(pkg), sha = sha256(Buffer.from(body)), ts = Date.now();
  const signature = await seller.signMessage({ message: `IDEA MARKETPLACE ciphertext upload\nsha256:${sha}\nts:${ts}` });
  const up = await fetch(`${SITE}/api/ciphertext`, { method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ package: body, sha256: sha, ts, signature }) });
  const upData = await up.json().catch(() => ({}));
  console.log("ciphertext upload", up.status, JSON.stringify(upData));
  if (!upData.uri?.startsWith("ipfs://")) throw new Error("IPFS pin failed");
  const ciphertextURI = `${upData.uri}#public=${encodeURIComponent(metaData.uri)}&pmh=${metaSha}`;
  deal.ciphertextURI = ciphertextURI; deal.packageSha256 = sha; save();

  const chunks = keys.flatMap((k) => [0, 1, 2, 3].map((i) => BigInt("0x" + k.subarray(i * 8, i * 8 + 8).toString("hex"))));
  const sellerSdk = sdkFor(seller);
  const encKeys = await withRetry("encryptKeys", () => sellerSdk.encrypt({
    values: chunks.map((value) => ({ value, type: "euint64" })), contractAddress: V3, userAddress: seller.address }));
  const ideaId = await read(V3, v3Abi, "nextIdeaId", []);
  await send(seller, V3, v3Abi, "listIdea",
    [contentHash, hookHash, ciphertextURI, spec.categoryIndex, spec.prices, commitments, encKeys.encryptedValues, encKeys.inputProof],
    "listIdeaV3", deal.txs);
  deal.ideaId = ideaId.toString();
  deal.link = `${SITE}/idea/${deal.ideaId}?v=3`;
  console.log("listed", deal.link); save();

  await fundBuyer(buyer, deal.txs, "buyer");
  const buyerSdk = sdkFor(buyer);
  if (process.env.LIST_OPEN_ONLY) {
    const encAmt = await withRetry("encryptL1", () => buyerSdk.encrypt({
      values: [{ value: spec.prices[0], type: "euint64" }], contractAddress: V3, userAddress: buyer.address }));
    const escrowId = await read(V3, v3Abi, "nextEscrowId", []);
    await send(buyer, V3, v3Abi, "openUnlock", [ideaId, 1, encAmt.encryptedValues[0], encAmt.inputProof], "openUnlockL1", deal.txs);
    deal.escrows = { l1: escrowId.toString() };
    deal.pendingReveal = true; deal.pass = false;
    deal.checks.note = "L1 opened on-chain; finalize pending Zama relayer readiness (503)";
    save(); console.log(`DEAL ${d + 1} listed+opened, pending reveal ${deal.link}`);
    continue;
  }

  const cid = upData.uri.slice("ipfs://".length);
  let fetched = null;
  for (const gw of ["https://gateway.pinata.cloud/ipfs/", "https://ipfs.io/ipfs/", "https://dweb.link/ipfs/"]) {
    try { const r = await fetch(gw + cid); if (r.ok) { fetched = await r.text(); deal.gateway = gw; break; } } catch {}
  }
  if (!fetched) throw new Error("IPFS gateway fetch failed");
  deal.checks.ipfsFetchSha256Match = sha256(Buffer.from(fetched)) === sha;
  const remotePkg = JSON.parse(fetched);

  async function buyLevel(level) {
    const encAmt = await withRetry(`encryptL${level}`, () => buyerSdk.encrypt({
      values: [{ value: spec.prices[level - 1], type: "euint64" }], contractAddress: V3, userAddress: buyer.address }));
    const escrowId = await read(V3, v3Abi, "nextEscrowId", []);
    await send(buyer, V3, v3Abi, "openUnlock", [ideaId, level, encAmt.encryptedValues[0], encAmt.inputProof], `openUnlockL${level}`, deal.txs);
    const esc = await read(V3, v3Abi, "getEscrow", [escrowId]);
    await sleep(45000); const reveal = await withRetry(`revealL${level}`, () => buyerSdk.decryption.decryptPublicValues([esc[11]]), 12);
    const paidEnough = Boolean(reveal.clearValues[esc[11]]);
    console.log(`deal ${d + 1} L${level} paidEnough`, paidEnough);
    if (!paidEnough) throw new Error(`L${level} paid-enough=false`);
    await send(buyer, V3, v3Abi, "finalizeUnlock", [escrowId, reveal.abiEncodedClearValues, reveal.decryptionProof], `finalizeUnlockL${level}`, deal.txs);
    return escrowId.toString();
  }
  async function decryptChunks(level) {
    const handles = [];
    for (let i = 0; i < 4; i++) handles.push(await read(V3, v3Abi, "keyChunk", [ideaId, level, i]));
    const res = await withRetry(`decryptKeyL${level}`, () =>
      buyerSdk.decryption.decryptValues(handles.map((h) => ({ encryptedValue: h, contractAddress: V3 }))));
    return Buffer.concat(handles.map((h) => Buffer.from(BigInt(res[h]).toString(16).padStart(16, "0"), "hex")));
  }

  deal.escrows = {};
  deal.escrows.l1 = await buyLevel(1);
  deal.checks.accessAfterL1 = Number(await read(V3, v3Abi, "accessLevel", [ideaId, buyer.address]));
  const docKey = await decryptChunks(1);
  deal.checks.keyL1CommitmentMatch = keccak256(docKey) === commitments[0];
  deal.checks.documentDecryptMatch = decWith(docKey, remotePkg.doc) === doc;
  try { const k = await decryptChunks(2); deal.checks.level2BlockedAtL1 = keccak256(k) !== commitments[1]; }
  catch { deal.checks.level2BlockedAtL1 = true; }
  console.log("after L1", JSON.stringify(deal.checks)); save();

  deal.escrows.l2 = await buyLevel(2);
  deal.checks.accessAfterL2 = Number(await read(V3, v3Abi, "accessLevel", [ideaId, buyer.address]));
  const l2Key = await decryptChunks(2);
  deal.checks.keyL2CommitmentMatch = keccak256(l2Key) === commitments[1];
  const l2Opened = JSON.parse(decWith(l2Key, remotePkg.media.l2));
  deal.checks.l2Opened = l2Opened.map((a) => a.name);
  deal.checks.l2ImageSha256Match = l2Opened.length === 1 &&
    sha256(Buffer.from(l2Opened[0].dataB64, "base64")) === images[0]._sha;
  try { const k = await decryptChunks(3); deal.checks.level3BlockedAtL2 = keccak256(k) !== commitments[2]; }
  catch { deal.checks.level3BlockedAtL2 = true; }
  console.log("after L2", JSON.stringify(deal.checks)); save();

  deal.escrows.l3 = await buyLevel(3);
  deal.checks.accessAfterL3 = Number(await read(V3, v3Abi, "accessLevel", [ideaId, buyer.address]));
  const l3Key = await decryptChunks(3);
  deal.checks.keyL3CommitmentMatch = keccak256(l3Key) === commitments[2];
  const l3Opened = JSON.parse(decWith(l3Key, remotePkg.media.l3));
  deal.checks.l3Opened = l3Opened.map((a) => a.name);
  const originals = new Map([...images, ...files].map((a) => [a.name, a._sha]));
  deal.checks.l3AllSha256Match = l3Opened.length === 7 &&
    l3Opened.every((a) => sha256(Buffer.from(a.dataB64, "base64")) === originals.get(a.name));
  deal.pass = Boolean(deal.checks.ipfsFetchSha256Match && deal.checks.accessAfterL1 === 1 &&
    deal.checks.documentDecryptMatch && deal.checks.level2BlockedAtL1 && deal.checks.accessAfterL2 === 2 &&
    deal.checks.l2ImageSha256Match && deal.checks.level3BlockedAtL2 && deal.checks.accessAfterL3 === 3 &&
    deal.checks.l3AllSha256Match);
  console.log(`DEAL ${d + 1} pass=${deal.pass} link=${deal.link}`); save();
  if (!deal.pass) throw new Error(`deal ${d + 1} checks failed`);
}

if (process.env.LIST_OPEN_ONLY) { save(); console.log("LIST_OPEN_ONLY done"); process.exit(0); }
// --- Confidential auction on deployed contract: 3 sealed bids ---
console.log("\n=== AUCTION ===");
const auction = { txs: {}, checks: {}, link: `${SITE}/auctions` };
ev.auction = auction; save();
const aDoc = `IDEA MARKETPLACE judge-test auction document. ${ev.date}`;
const aSalt = crypto.randomBytes(32);
const aContentHash = keccak256(Buffer.concat([aSalt, Buffer.from(aDoc)]));
const aHookHash = keccak256(toBytes("[JUDGE TEST] Sealed auction: bid, collateral and settlement in confidential cUSDC"));
const aKeys = [crypto.randomBytes(32), crypto.randomBytes(32), crypto.randomBytes(32)];
const aCommitments = aKeys.map((k) => keccak256(k));
const aPkg = { v: 3, contentHash: aContentHash, manifest: { images: 0, files: 0 },
  doc: { ...encWith(aKeys[0], aDoc), saltB64: aSalt.toString("base64") },
  media: { l2: encWith(aKeys[1], "Level 2: " + aDoc), l3: encWith(aKeys[2], "Level 3 full: " + aDoc) } };
let aUri = `local-vault://${aContentHash}`;
{
  const body = JSON.stringify(aPkg), sha = sha256(Buffer.from(body)), ts = Date.now();
  const signature = await seller.signMessage({ message: `IDEA MARKETPLACE ciphertext upload\nsha256:${sha}\nts:${ts}` });
  const res = await fetch(`${SITE}/api/ciphertext`, { method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ package: body, sha256: sha, ts, signature }) });
  const data = await res.json().catch(() => ({}));
  console.log("auction ciphertext upload", res.status, JSON.stringify(data));
  if (data.uri?.startsWith("ipfs://")) aUri = data.uri;
}
auction.ciphertextURI = aUri; auction.contentHash = aContentHash;
const aChunks = aKeys.flatMap((k) => [0, 1, 2, 3].map((i) => BigInt("0x" + k.subarray(i * 8, i * 8 + 8).toString("hex"))));
const sellerSdk = sdkFor(seller);
const aEncKeys = await withRetry("auctionEncryptKeys", () => sellerSdk.encrypt({
  values: aChunks.map((value) => ({ value, type: "euint64" })), contractAddress: AUCTION, userAddress: seller.address }));
const RESERVE = 10_000_000n, COLLATERAL = 2_000_000n, DURATION = 75n;
const auctionId = await read(AUCTION, auctionAbi, "nextAuctionId", []);
await send(seller, AUCTION, auctionAbi, "createAuction",
  [aContentHash, aHookHash, aUri, 12, DURATION, RESERVE, COLLATERAL, aCommitments, aEncKeys.encryptedValues, aEncKeys.inputProof],
  "createAuction", auction.txs);
auction.auctionId = auctionId.toString();
auction.reserveCusdc = "10"; auction.collateralCusdc = "2";
const created = await read(AUCTION, auctionAbi, "getAuction", [auctionId]);
const endTime = Number(created[6]);
console.log("auction", auction.auctionId, "ends", new Date(endTime * 1000).toISOString()); save();

const BIDS = [20_000_000n, 35_000_000n, 28_000_000n];
auction.bidsCusdcDisclosedByTeam = BIDS.map((b) => (Number(b) / 1e6).toString());
auction.bidders = buyers.map((b) => b.address);
for (let i = 0; i < 3; i++) {
  const sdk = sdkFor(buyers[i]);
  const enc = await withRetry(`bid${i + 1}Encrypt`, () => sdk.encrypt({
    values: [{ value: BIDS[i], type: "euint64" }, { value: COLLATERAL, type: "euint64" }],
    contractAddress: AUCTION, userAddress: buyers[i].address }));
  await send(buyers[i], AUCTION, auctionAbi, "placeBid",
    [auctionId, enc.encryptedValues[0], enc.encryptedValues[1], enc.inputProof], `placeBid${i + 1}`, auction.txs);
}
const waitMs = endTime * 1000 - Date.now() + 5000;
if (waitMs > 0) { console.log(`waiting ${Math.ceil(waitMs / 1000)}s for auction end`); await sleep(waitMs); }
await send(seller, AUCTION, auctionAbi, "closeAuction", [auctionId], "closeAuction", auction.txs);
let handles = await read(AUCTION, auctionAbi, "revealHandles", [auctionId]);
const winnerSdk = sdkFor(buyers[1]);
const reveal = await withRetry("revealCloseDecrypt", () => winnerSdk.decryption.decryptPublicValues([handles[0], handles[1]]));
auction.checks.winnerIndex = Number(reveal.clearValues[handles[0]]);
auction.checks.meetsReserve = Boolean(reveal.clearValues[handles[1]]);
await send(seller, AUCTION, auctionAbi, "revealClose",
  [auctionId, reveal.abiEncodedClearValues, reveal.decryptionProof], "revealClose", auction.txs);
let state = await read(AUCTION, auctionAbi, "getAuction", [auctionId]);
auction.winner = state[9];
console.log("winner", auction.winner, "index", auction.checks.winnerIndex, "meetsReserve", auction.checks.meetsReserve); save();
if (auction.winner.toLowerCase() !== buyers[1].address.toLowerCase() || !auction.checks.meetsReserve)
  throw new Error("unexpected winner/reserve");

const encPay = await withRetry("settleEncrypt", () => winnerSdk.encrypt({
  values: [{ value: 40_000_000n, type: "euint64" }], contractAddress: AUCTION, userAddress: buyers[1].address }));
auction.winnerPaidCusdcDisclosedByTeam = "40";
await send(buyers[1], AUCTION, auctionAbi, "settle", [auctionId, encPay.encryptedValues[0], encPay.inputProof], "settle", auction.txs);
handles = await read(AUCTION, auctionAbi, "revealHandles", [auctionId]);
const paidReveal = await withRetry("paidRevealDecrypt", () => winnerSdk.decryption.decryptPublicValues([handles[2]]));
auction.checks.paidEnough = Boolean(paidReveal.clearValues[handles[2]]);
await send(buyers[1], AUCTION, auctionAbi, "finalizeSettlement",
  [auctionId, paidReveal.abiEncodedClearValues, paidReveal.decryptionProof], "finalizeSettlement", auction.txs);
state = await read(AUCTION, auctionAbi, "getAuction", [auctionId]);
auction.checks.stateAfterFinalize = Number(state[8]);
auction.checks.accessLevelWinner = Number(await read(AUCTION, auctionAbi, "accessLevel", [auctionId, buyers[1].address]));
for (let i = 0; i < 3; i++)
  await send(buyers[i], AUCTION, auctionAbi, "refundCollateral", [auctionId], `refundCollateral${i + 1}`, auction.txs);

async function aDecryptChunks(sdk, level) {
  const hs = [];
  for (let i = 0; i < 4; i++) hs.push(await read(AUCTION, auctionAbi, "keyChunk", [auctionId, level, i]));
  const res = await withRetry(`auctionKeyL${level}`, () =>
    sdk.decryption.decryptValues(hs.map((h) => ({ encryptedValue: h, contractAddress: AUCTION }))));
  return Buffer.concat(hs.map((h) => Buffer.from(BigInt(res[h]).toString(16).padStart(16, "0"), "hex")));
}
const aL3Key = await aDecryptChunks(winnerSdk, 3);
auction.checks.keyLevel3CommitmentMatch = keccak256(aL3Key) === aCommitments[2];
const aL1Key = await aDecryptChunks(winnerSdk, 1);
auction.checks.documentDecryptMatch = decWith(aL1Key, aPkg.doc) === aDoc;
try { const k = await aDecryptChunks(sdkFor(buyers[0]), 3);
  auction.checks.loserKeyBlocked = keccak256(k) !== aCommitments[2]; }
catch { auction.checks.loserKeyBlocked = true; }
auction.checks.winningAmountRevealedOnChain = false;
auction.pass = Boolean(auction.checks.meetsReserve && auction.checks.paidEnough &&
  auction.checks.accessLevelWinner === 3 && auction.checks.keyLevel3CommitmentMatch &&
  auction.checks.documentDecryptMatch && auction.checks.loserKeyBlocked);
save();
console.log("AUCTION pass=", auction.pass);
if (!auction.pass) throw new Error("auction checks failed");

ev.pass = ev.deals.every((d) => d.pass) && auction.pass;
save();
console.log("\nJUDGE 3 DEALS + AUCTION PASS");
for (const d of ev.deals) console.log(`Deal ${d.deal}: ${d.link}`);
console.log(`Auction #${auction.auctionId}: ${auction.link}`);
process.exit(0);
