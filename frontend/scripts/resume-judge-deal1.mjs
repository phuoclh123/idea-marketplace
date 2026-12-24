// Resume judge deal 1 (idea V3 #5): finalize pending L1 escrow after relayer
// 503s, then buy L2/L3, verify doc + attachments from IPFS package.
// Evidence updated in docs/judge-3-deals-evidence.json. Testnet only.
import fs from "fs"; import os from "os"; import path from "path"; import crypto from "crypto";
import { createPublicClient, createWalletClient, http, keccak256, formatEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";

const RPC = process.env.BSC_TESTNET_RPC_URL ?? "https://bsc-testnet-dataseed.bnbchain.org";
const V3 = "0x3eb281bcf19952e0ac1a1cc3449c1610b73b6709";
const walletDir = path.join(os.homedir(), "workspace/testnet-airdrop/wallets");
const buyer = privateKeyToAccount(JSON.parse(fs.readFileSync(path.join(walletDir, "idea-marketplace-bidder1.json"), "utf8")).privateKey);
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const wallet = createWalletClient({ account: buyer, chain: bscTestnet, transport: http(RPC) });
const chain = { ...fheBscTestnet, network: RPC };
const sdk = new ZamaSDK(createConfig({ chains: [chain], publicClient: pub, walletClient: wallet, relayers: { [chain.id]: node() } }));
const evPath = new URL("../../docs/judge-3-deals-evidence.json", import.meta.url);
const ev = JSON.parse(fs.readFileSync(evPath, "utf8"));
const deal = ev.deals[0];
const ideaId = BigInt(deal.ideaId);
const prices = [1_000_000n, 5_000_000n, 25_000_000n];
let gasWei = 0n;
const save = () => fs.writeFileSync(evPath, JSON.stringify(ev, null, 2));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withRetry(label, fn, tries = 12) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try { return await fn(); } catch (e) {
      last = e; console.log(`${label} attempt ${i}/${tries}: ${String(e.message || e).slice(0, 140)}`);
      if (i < tries) await sleep(Math.min(60000, 15000 * i));
    }
  }
  throw last;
}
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
const read = (fn, args) => pub.readContract({ address: V3, abi: v3Abi, functionName: fn, args });
async function send(fn, args, label) {
  const hash = await wallet.writeContract({ address: V3, abi: v3Abi, functionName: fn, args });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  gasWei += receipt.gasUsed * (receipt.effectiveGasPrice ?? 0n);
  console.log(`${label}: tx ${hash} ${receipt.status}`);
  if (receipt.status !== "success") throw new Error(`${label} reverted`);
  deal.txs[label] = hash; save();
}
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const decWith = (key, bundle) => {
  const ct = Buffer.from(bundle.ciphertextB64, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(bundle.ivB64, "base64"));
  d.setAuthTag(ct.subarray(ct.length - 16));
  return Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]).toString("utf8");
};
const idea = await read("getIdea", [ideaId]);
const commitments = idea.keyCommitments;
console.log("idea", deal.ideaId, "access", Number(await read("accessLevel", [ideaId, buyer.address])));

// fetch package
const cid = deal.ciphertextURI.split("#")[0].slice("ipfs://".length);
const fetched = await (await fetch("https://gateway.pinata.cloud/ipfs/" + cid)).text();
deal.checks.ipfsFetchSha256Match = sha256(Buffer.from(fetched)) === deal.packageSha256;
const pkg = JSON.parse(fetched);

async function decryptChunks(level) {
  const handles = [];
  for (let i = 0; i < 4; i++) handles.push(await read("keyChunk", [ideaId, level, i]));
  const res = await withRetry(`decryptKeyL${level}`, () =>
    sdk.decryption.decryptValues(handles.map((h) => ({ encryptedValue: h, contractAddress: V3 }))));
  return Buffer.concat(handles.map((h) => Buffer.from(BigInt(res[h]).toString(16).padStart(16, "0"), "hex")));
}
async function finalize(escrowId, level) {
  const esc = await read("getEscrow", [escrowId]);
  console.log(`escrow ${escrowId} level ${level} state ${esc[6]} handle ${esc[11]}`);
  const reveal = await withRetry(`revealL${level}`, () => sdk.decryption.decryptPublicValues([esc[11]]));
  const paidEnough = Boolean(reveal.clearValues[esc[11]]);
  console.log(`L${level} paidEnough`, paidEnough);
  if (!paidEnough) throw new Error(`L${level} paid-enough=false`);
  await send("finalizeUnlock", [escrowId, reveal.abiEncodedClearValues, reveal.decryptionProof], `finalizeUnlockL${level}`);
}
async function buyLevel(level) {
  const access = Number(await read("accessLevel", [ideaId, buyer.address]));
  if (access >= level) { console.log(`already access ${access}, skip buy L${level}`); return; }
  // reuse pending escrow for this level if present
  const next = await read("nextEscrowId", []);
  for (let id = next - 1n; id >= 0n && id > next - 30n; id--) {
    const esc = await read("getEscrow", [id]);
    if (esc[0].toLowerCase() === buyer.address.toLowerCase() && esc[2] === ideaId && Number(esc[3]) === level && Number(esc[6]) === 1) {
      console.log(`reusing pending escrow ${id} for L${level}`);
      deal.escrows[`l${level}`] = id.toString(); save();
      if (Math.floor(Date.now()/1000) > Number(esc[7])) {
        console.log(`escrow ${id} reveal expired, refunding then reopening`);
        await send("refundOnRevealTimeout", [id], `refundExpiredL${level}`);
        break;
      }
      await finalize(id, level); return;
    }
  }
  const enc = await withRetry(`encryptL${level}`, () => sdk.encrypt({
    values: [{ value: prices[level - 1], type: "euint64" }], contractAddress: V3, userAddress: buyer.address }));
  const escrowId = await read("nextEscrowId", []);
  await send("openUnlock", [ideaId, level, enc.encryptedValues[0], enc.inputProof], `openUnlockL${level}`);
  deal.escrows[`l${level}`] = escrowId.toString(); save();
  await sleep(45000);
  await finalize(escrowId, level);
}

deal.escrows = deal.escrows ?? {};
await buyLevel(1);
deal.checks.accessAfterL1 = Number(await read("accessLevel", [ideaId, buyer.address]));
const docKey = await decryptChunks(1);
deal.checks.keyL1CommitmentMatch = keccak256(docKey) === commitments[0];
const doc = decWith(docKey, pkg.doc);
deal.checks.documentDecryptMatch =
  keccak256(Buffer.concat([Buffer.from(pkg.doc.saltB64, "base64"), Buffer.from(doc)])) === deal.contentHash;
try { const k = await decryptChunks(2); deal.checks.level2BlockedAtL1 = keccak256(k) !== commitments[1]; }
catch { deal.checks.level2BlockedAtL1 = true; }
console.log("after L1", JSON.stringify(deal.checks)); save();

await buyLevel(2);
deal.checks.accessAfterL2 = Number(await read("accessLevel", [ideaId, buyer.address]));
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
deal.checks.accessAfterL3 = Number(await read("accessLevel", [ideaId, buyer.address]));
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
deal.resumeGasTbnb = formatEther(gasWei);
save();
console.log("DEAL1 pass=", deal.pass, deal.link);
if (!deal.pass) process.exit(3);
process.exit(0);
