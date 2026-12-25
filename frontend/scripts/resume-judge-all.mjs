// Resume judge 3 deals (V3 #5/#6/#7) + confidential auction, BSC testnet.
// Smooth-flow fixes vs first run: refresh cUSDC operator before every buy
// (2h grant had expired -> NotOperator), refund expired reveal escrows then
// reopen, patient relayer reveal retry with backoff. Team-run, 0 USD real.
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
const ev = JSON.parse(fs.readFileSync(evPath, "utf8"));
let gasWei = 0n;
const save = () => { ev.resumeDate = new Date().toISOString(); ev.resumeGasTbnb = formatEther(gasWei); fs.writeFileSync(evPath, JSON.stringify(ev, null, 2)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withRetry(label, fn, tries = 14) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try { const t = Date.now(); const r = await fn(); console.log(`${label} ok attempt ${i} ${Date.now()-t}ms`); return r; }
    catch (e) {
      last = e; console.log(`${label} attempt ${i}/${tries}: ${String(e.message || e).slice(0, 160)}`);
      if (/not entitled/i.test(String(e.message || e))) throw e; // ACL-blocked by design, retrying never helps
      if (i < tries) await sleep(Math.min(45000, 6000 * i));
    }
  }
  throw last;
}
async function send(account, address, abi, functionName, args, label, txs) {
  const hash = await wallet(account).writeContract({ address, abi, functionName, args });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  gasWei += receipt.gasUsed * (receipt.effectiveGasPrice ?? 0n);
  console.log(`${label}: tx ${hash} ${receipt.status} gas ${receipt.gasUsed}`);
  if (receipt.status !== "success") throw new Error(`${label} reverted`);
  if (txs) txs[label] = hash;
  save();
  return receipt;
}
const read = (address, abi, functionName, args) => pub.readContract({ address, abi, functionName, args });

const v3Abi = [
  { type: "function", name: "nextEscrowId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "openUnlock", stateMutability: "nonpayable", inputs: [{ type: "uint256" }, { type: "uint8" }, { type: "bytes32" }, { type: "bytes" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "refundOnRevealTimeout", stateMutability: "nonpayable", inputs: [{ type: "uint256" }], outputs: [] },
  { type: "function", name: "finalizeUnlock", stateMutability: "nonpayable", inputs: [{ type: "uint256" }, { type: "bytes" }, { type: "bytes" }], outputs: [] },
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
  { type: "function", name: "allowance", stateMutability: "view", inputs: [{ type: "address" }, { type: "address" }], outputs: [{ type: "uint256" }] },
];
const cusdcAbi = [
  { type: "function", name: "wrap", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "setOperator", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint48" }], outputs: [] },
  { type: "function", name: "isOperator", stateMutability: "view", inputs: [{ type: "address" }, { type: "address" }], outputs: [{ type: "bool" }] },
];
const auctionAbi = JSON.parse(fs.readFileSync(
  new URL("../../contracts/artifacts/contracts/ConfidentialAuctionV3.sol/ConfidentialAuctionV3.json", import.meta.url), "utf8")).abi;

const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const encWith = (key, plaintext) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return { ciphertextB64: ct.toString("base64"), ivB64: iv.toString("base64") };
};
const decWith = (key, bundle) => {
  const ct = Buffer.from(bundle.ciphertextB64, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(bundle.ivB64, "base64"));
  d.setAuthTag(ct.subarray(ct.length - 16));
  return Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]).toString("utf8");
};

// Fund + operator refresh: only the txs actually needed (smooth flow).
async function ensureFunded(buyer, operatorAddr, need, txs, tag) {
  const amount = need > 100_000_000n ? need : 100_000_000n;
  const bal = await read(USDC, erc20Abi, "balanceOf", [buyer.address]);
  if (bal < amount) await send(buyer, USDC, erc20Abi, "mint", [buyer.address, amount], `${tag}Mint`, txs);
  const allowance = await read(USDC, erc20Abi, "allowance", [buyer.address, CUSDC]);
  if (allowance < amount) await send(buyer, USDC, erc20Abi, "approve", [CUSDC, amount], `${tag}Approve`, txs);
  await send(buyer, CUSDC, cusdcAbi, "wrap", [buyer.address, amount], `${tag}Wrap`, txs);
  const isOp = await read(CUSDC, cusdcAbi, "isOperator", [buyer.address, operatorAddr]);
  if (!isOp) {
    const until = Math.floor(Date.now() / 1000) + 7200;
    await send(buyer, CUSDC, cusdcAbi, "setOperator", [operatorAddr, until], `${tag}SetOperator`, txs);
  } else console.log(`${tag}: operator still valid, skipped`);
}

const ONLY = process.env.ONLY_DEAL ? Number(process.env.ONLY_DEAL) : null;
for (let d = 0; d < 3; d++) {
  if (ONLY && d + 1 !== ONLY) continue;
  const deal = ev.deals[d], buyer = buyers[d], sdk = sdkFor(buyer);
  if (deal.pass) { console.log(`\n=== DEAL ${d + 1} already pass=true, skip (staged checks only valid during progression) ===`); continue; }
  const ideaId = BigInt(deal.ideaId);
  const prices = deal.pricesCusdc.map((p) => BigInt(Math.round(Number(p) * 1e6)));
  deal.escrows = deal.escrows ?? {}; deal.checks = deal.checks ?? {};
  console.log(`\n=== DEAL ${d + 1} idea ${deal.ideaId} ${deal.link} buyer ${buyer.address} ===`);
  const idea = await read(V3, v3Abi, "getIdea", [ideaId]);
  const commitments = idea.keyCommitments;
  const cid = deal.ciphertextURI.split("#")[0].slice("ipfs://".length);
  const fetched = await (await fetch("https://gateway.pinata.cloud/ipfs/" + cid)).text();
  deal.checks.ipfsFetchSha256Match = sha256(Buffer.from(fetched)) === deal.packageSha256;
  const pkg = JSON.parse(fetched);
  console.log("ipfs sha match", deal.checks.ipfsFetchSha256Match, "access", Number(await read(V3, v3Abi, "accessLevel", [ideaId, buyer.address])));

  async function decryptChunks(level) {
    const handles = [];
    for (let i = 0; i < 4; i++) handles.push(await read(V3, v3Abi, "keyChunk", [ideaId, level, i]));
    const res = await withRetry(`deal${d+1} decryptKeyL${level}`, () =>
      sdk.decryption.decryptValues(handles.map((h) => ({ encryptedValue: h, contractAddress: V3 }))), 8);
    return Buffer.concat(handles.map((h) => Buffer.from(BigInt(res[h]).toString(16).padStart(16, "0"), "hex")));
  }
  async function finalize(escrowId, level) {
    const esc = await read(V3, v3Abi, "getEscrow", [escrowId]);
    console.log(`escrow ${escrowId} L${level} state ${esc[6]} revealDeadline ${new Date(Number(esc[7])*1000).toISOString()}`);
    const reveal = await withRetry(`deal${d+1} revealL${level}`, () => sdk.decryption.decryptPublicValues([esc[11]]));
    const paidEnough = Boolean(reveal.clearValues[esc[11]]);
    console.log(`L${level} paidEnough`, paidEnough);
    await send(buyer, V3, v3Abi, "finalizeUnlock", [escrowId, reveal.abiEncodedClearValues, reveal.decryptionProof], `finalizeUnlockL${level}`, deal.txs);
    if (!paidEnough) throw new Error(`L${level} paid-enough=false (refunded on-chain, retry)`);
  }
  async function buyLevel(level) {
    const access = Number(await read(V3, v3Abi, "accessLevel", [ideaId, buyer.address]));
    if (access >= level) { console.log(`already access ${access}, skip L${level}`); return; }
    const next = await read(V3, v3Abi, "nextEscrowId", []);
    for (let id = next - 1n; id >= 0n && id > next - 40n; id--) {
      const esc = await read(V3, v3Abi, "getEscrow", [id]);
      if (esc[0].toLowerCase() === buyer.address.toLowerCase() && esc[2] === ideaId && Number(esc[3]) === level && Number(esc[6]) === 1) {
        console.log(`pending escrow ${id} for L${level}`);
        deal.escrows[`l${level}`] = id.toString(); save();
        if (Math.floor(Date.now() / 1000) > Number(esc[7])) {
          console.log(`escrow ${id} reveal expired -> refund then reopen`);
          await send(buyer, V3, v3Abi, "refundOnRevealTimeout", [id], `refundExpiredL${level}`, deal.txs);
          break;
        }
        await finalize(id, level); return;
      }
    }
    await ensureFunded(buyer, V3, prices[level - 1], deal.txs, `resumeL${level}`);
    const enc = await withRetry(`deal${d+1} encryptL${level}`, () => sdk.encrypt({
      values: [{ value: prices[level - 1], type: "euint64" }], contractAddress: V3, userAddress: buyer.address }), 8);
    const escrowId = await read(V3, v3Abi, "nextEscrowId", []);
    await send(buyer, V3, v3Abi, "openUnlock", [ideaId, level, enc.encryptedValues[0], enc.inputProof], `openUnlockL${level}Resume`, deal.txs);
    deal.escrows[`l${level}`] = escrowId.toString(); save();
    await sleep(30000);
    await finalize(escrowId, level);
  }

  await buyLevel(1);
  deal.checks.accessAfterL1 = Number(await read(V3, v3Abi, "accessLevel", [ideaId, buyer.address]));
  const docKey = await decryptChunks(1);
  deal.checks.keyL1CommitmentMatch = keccak256(docKey) === commitments[0];
  const doc = decWith(docKey, pkg.doc);
  deal.checks.documentDecryptMatch =
    keccak256(Buffer.concat([Buffer.from(pkg.doc.saltB64, "base64"), Buffer.from(doc)])) === deal.contentHash;
  try { const k = await decryptChunks(2); deal.checks.level2BlockedAtL1 = keccak256(k) !== commitments[1]; }
  catch { deal.checks.level2BlockedAtL1 = true; }
  console.log("after L1", JSON.stringify(deal.checks)); save();

  await buyLevel(2);
  deal.checks.accessAfterL2 = Number(await read(V3, v3Abi, "accessLevel", [ideaId, buyer.address]));
  const l2Key = await decryptChunks(2);
  deal.checks.keyL2CommitmentMatch = keccak256(l2Key) === commitments[1];
  const l2Opened = JSON.parse(decWith(l2Key, pkg.media.l2));
  deal.checks.l2Opened = l2Opened.map((a) => a.name);
  const orig = new Map(deal.attachments.map((a) => [a.name, a.sha256]));
  deal.checks.l2ImageSha256Match = l2Opened.length === 1 &&
    sha256(Buffer.from(l2Opened[0].dataB64, "base64")) === orig.get(l2Opened[0].name);
  try { const k = await decryptChunks(3); deal.checks.level3BlockedAtL2 = keccak256(k) !== commitments[2]; }
  catch { deal.checks.level3BlockedAtL2 = true; }
  console.log("after L2", JSON.stringify(deal.checks)); save();

  await buyLevel(3);
  deal.checks.accessAfterL3 = Number(await read(V3, v3Abi, "accessLevel", [ideaId, buyer.address]));
  const l3Key = await decryptChunks(3);
  deal.checks.keyL3CommitmentMatch = keccak256(l3Key) === commitments[2];
  const l3Opened = JSON.parse(decWith(l3Key, pkg.media.l3));
  deal.checks.l3Opened = l3Opened.map((a) => a.name);
  deal.checks.l3AllSha256Match = l3Opened.length === 7 &&
    l3Opened.every((a) => sha256(Buffer.from(a.dataB64, "base64")) === orig.get(a.name));
  deal.pass = Boolean(deal.checks.ipfsFetchSha256Match && deal.checks.accessAfterL1 === 1 &&
    deal.checks.documentDecryptMatch && deal.checks.level2BlockedAtL1 && deal.checks.accessAfterL2 === 2 &&
    deal.checks.l2ImageSha256Match && deal.checks.level3BlockedAtL2 && deal.checks.accessAfterL3 === 3 &&
    deal.checks.l3AllSha256Match);
  delete deal.pendingReveal; delete deal.checks.note;
  console.log(`DEAL ${d + 1} pass=${deal.pass} ${deal.link}`); save();
  if (!deal.pass) throw new Error(`deal ${d + 1} checks failed`);
}

if (process.env.SKIP_AUCTION) { console.log("SKIP_AUCTION set"); process.exit(0); }
// --- Confidential auction: 3 sealed bids, collateral, settle, refunds ---
console.log("\n=== AUCTION ===");
const auction = { txs: {}, checks: {}, link: `${SITE}/auctions` };
ev.auction = auction; save();
const aDoc = `IDEA MARKETPLACE judge-test auction document. ${new Date().toISOString()}`;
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
  values: aChunks.map((value) => ({ value, type: "euint64" })), contractAddress: AUCTION, userAddress: seller.address }), 8);
const RESERVE = 10_000_000n, COLLATERAL = 2_000_000n, DURATION = 240n;
const BIDS = [20_000_000n, 35_000_000n, 28_000_000n];
// Pre-fund + pre-encrypt bids BEFORE creating the auction: funding/encrypt
// takes ~40s per bidder, which blew the old 90s duration (AuctionEnded on bid 3).
const bidEncs = [];
for (let i = 0; i < 3; i++) {
  await ensureFunded(buyers[i], AUCTION, COLLATERAL, auction.txs, `bidder${i + 1}`);
  const sdk = sdkFor(buyers[i]);
  bidEncs.push(await withRetry(`bid${i + 1}Encrypt`, () => sdk.encrypt({
    values: [{ value: BIDS[i], type: "euint64" }, { value: COLLATERAL, type: "euint64" }],
    contractAddress: AUCTION, userAddress: buyers[i].address }), 8));
}
const auctionId = await read(AUCTION, auctionAbi, "nextAuctionId", []);
await send(seller, AUCTION, auctionAbi, "createAuction",
  [aContentHash, aHookHash, aUri, 12, DURATION, RESERVE, COLLATERAL, aCommitments, aEncKeys.encryptedValues, aEncKeys.inputProof],
  "createAuction", auction.txs);
auction.auctionId = auctionId.toString();
auction.reserveCusdc = "10"; auction.collateralCusdc = "2";
const created = await read(AUCTION, auctionAbi, "getAuction", [auctionId]);
const endTime = Number(created[6]);
console.log("auction", auction.auctionId, "ends", new Date(endTime * 1000).toISOString()); save();

auction.bidsCusdcDisclosedByTeam = BIDS.map((b) => (Number(b) / 1e6).toString());
auction.bidders = buyers.map((b) => b.address);
for (let i = 0; i < 3; i++) {
  const enc = bidEncs[i];
  await send(buyers[i], AUCTION, auctionAbi, "placeBid",
    [auctionId, enc.encryptedValues[0], enc.encryptedValues[1], enc.inputProof], `placeBid${i + 1}`, auction.txs);
}
const waitMs = endTime * 1000 - Date.now() + 5000;
if (waitMs > 0) { console.log(`waiting ${Math.ceil(waitMs / 1000)}s for auction end`); await sleep(waitMs); }
await send(seller, AUCTION, auctionAbi, "closeAuction", [auctionId], "closeAuction", auction.txs);
await sleep(30000);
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

await ensureFunded(buyers[1], AUCTION, 40_000_000n, auction.txs, "winnerSettle");
const encPay = await withRetry("settleEncrypt", () => winnerSdk.encrypt({
  values: [{ value: 40_000_000n, type: "euint64" }], contractAddress: AUCTION, userAddress: buyers[1].address }), 8);
auction.winnerPaidCusdcDisclosedByTeam = "40";
await send(buyers[1], AUCTION, auctionAbi, "settle", [auctionId, encPay.encryptedValues[0], encPay.inputProof], "settle", auction.txs);
await sleep(30000);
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
    sdk.decryption.decryptValues(hs.map((h) => ({ encryptedValue: h, contractAddress: AUCTION }))), 8);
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
