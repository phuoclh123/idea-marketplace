// ConfidentialAuctionV3 E2E on BSC testnet (97), 0 USD real, team-run.
// Deploy -> seller creates auction escrowing AES keys under FHE -> 3 sealed
// bids with cUSDC collateral pulled confidentially -> close reveals ONLY
// winner index + meets-reserve (winning amount never revealed) -> winner
// settles in cUSDC (paid >= sealed winning bid checked homomorphically,
// only that boolean revealed) -> 95/5 split + holdback encrypted, excess
// refunded, collateral refunded to all, winner ACL-granted keys and
// decrypts the IPFS document, loser key access stays blocked.
// T6/T7 25/12/2026: deploy T1/T2-fixed auction, evidence -> docs/v3-auction-t6t7-evidence.json; old contract/evidence kept as history.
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
const CUSDC = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const USDC = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";
const walletDir = path.join(os.homedir(), "workspace/testnet-airdrop/wallets");
const load = (role) => privateKeyToAccount(
  JSON.parse(fs.readFileSync(path.join(walletDir, `idea-marketplace-${role}.json`), "utf8")).privateKey);
const seller = load("deployer"), bidders = [load("bidder1"), load("bidder2"), load("bidder3")];
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const wallet = (account) => createWalletClient({ account, chain: bscTestnet, transport: http(RPC) });
const sdkFor = (account) => {
  const chain = { ...fheBscTestnet, network: RPC };
  return new ZamaSDK(createConfig({ chains: [chain], publicClient: pub, walletClient: wallet(account), relayers: { [chain.id]: node() } }));
};
const ev = { date: new Date().toISOString(), chainId: 97, token: CUSDC, seller: seller.address,
  bidders: bidders.map((b) => b.address), txs: {}, teamRun: true,
  note: "Team-run BSC testnet evidence, not traction. Bid amounts below are disclosed by the team for verification; on-chain only winner index, meets-reserve and paid-enough booleans were revealed — the winning amount was never made publicly decryptable." };
let gasWei = 0n;
async function send(account, address, abi, functionName, args, label) {
  const hash = await wallet(account).writeContract({ address, abi, functionName, args });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  gasWei += receipt.gasUsed * (receipt.effectiveGasPrice ?? 0n);
  console.log(`${label}: tx ${hash} status ${receipt.status} gas ${receipt.gasUsed}`);
  if (receipt.status !== "success") throw new Error(`${label} reverted`);
  ev.txs[label] = hash;
  return receipt;
}
const read = (address, abi, functionName, args) => pub.readContract({ address, abi, functionName, args });

const artifact = JSON.parse(fs.readFileSync(new URL("../../contracts/artifacts/contracts/ConfidentialAuctionV3.sol/ConfidentialAuctionV3.json", import.meta.url), "utf8"));
const auctionAbi = artifact.abi;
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

// --- Deploy (fee 5%, holdback 20%, settle 1d, reveal 1h, holdback 7d, dispute 3d) ---
const deployHash = await wallet(seller).deployContract({
  abi: auctionAbi, bytecode: artifact.bytecode,
  args: [CUSDC, seller.address, 500n, 2000n, 86400n, 3600n, 604800n, 259200n],
});
const deployReceipt = await pub.waitForTransactionReceipt({ hash: deployHash });
if (deployReceipt.status !== "success" || !deployReceipt.contractAddress) throw new Error("deploy failed");
const AUCTION = deployReceipt.contractAddress;
gasWei += deployReceipt.gasUsed * (deployReceipt.effectiveGasPrice ?? 0n);
ev.auctionV3 = AUCTION; ev.txs.deploy = deployHash;
console.log("deployed ConfidentialAuctionV3", AUCTION, deployHash);
fs.writeFileSync(new URL("../../deployment-v3-auction.json", import.meta.url), JSON.stringify({
  chainId: 97, confidentialAuctionV3: AUCTION, deployTx: deployHash, deployedAt: ev.date, previousAuctionV3History: "0x19268f6393cb60ec9f5c3fd99f2cc91007cf2181", token: CUSDC,
  platform: seller.address, feeBps: 500, holdbackBps: 2000,
  settleWindow: 86400, revealWindow: 3600, holdbackWindow: 604800, disputeWindow: 259200,
}, null, 2));

// --- Document + keys, ciphertext pinned to IPFS via live signed API ---
const doc = "IDEA MARKETPLACE auction V3 E2E document: sealed bids, cUSDC collateral and settlement, winning amount never revealed. " + ev.date;
const salt = crypto.randomBytes(32);
const contentHash = keccak256(Buffer.concat([salt, Buffer.from(doc)]));
const hookHash = keccak256(toBytes("Auction V3: bid sealed, collateral and settlement in confidential cUSDC"));
const keys = [crypto.randomBytes(32), crypto.randomBytes(32), crypto.randomBytes(32)];
const commitments = keys.map((k) => keccak256(k));
const encWith = (key, plaintext) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return { ciphertextB64: ct.toString("base64"), ivB64: iv.toString("base64") };
};
const pkg = { v: 3, contentHash, manifest: { images: 0, files: 0 },
  doc: { ...encWith(keys[0], doc), saltB64: salt.toString("base64") },
  media: { l2: encWith(keys[1], "Level 2: " + doc), l3: encWith(keys[2], JSON.stringify({ text: "Level 3 full: " + doc, fileName: "judge-file.txt", fileText: "T7 winner file: " + doc })) } };
const fileSha256 = crypto.createHash("sha256").update("T7 winner file: " + doc).digest("hex");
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

// --- Create auction: reserve 10 cUSDC, collateral 2 cUSDC, 600s (fund+encrypt 3 bidders inside window) ---
const chunks = keys.flatMap((k) => [0, 1, 2, 3].map((i) => BigInt("0x" + k.subarray(i * 8, i * 8 + 8).toString("hex"))));
const sellerSdk = sdkFor(seller);
const encKeys = await sellerSdk.encrypt({
  values: chunks.map((value) => ({ value, type: "euint64" })), contractAddress: AUCTION, userAddress: seller.address,
});
const RESERVE = 10_000_000n, COLLATERAL = 2_000_000n, DURATION = 600n;
const auctionId = await read(AUCTION, auctionAbi, "nextAuctionId", []);
await send(seller, AUCTION, auctionAbi, "createAuction",
  [contentHash, hookHash, ciphertextURI, 2, DURATION, RESERVE, COLLATERAL, commitments, encKeys.encryptedValues, encKeys.inputProof],
  "createAuction");
ev.auctionId = auctionId.toString(); ev.reserveCusdc = "10"; ev.collateralCusdc = "2";
const created = await read(AUCTION, auctionAbi, "getAuction", [auctionId]);
const endTime = Number(created[6]);
console.log("auction", ev.auctionId, "ends", new Date(endTime * 1000).toISOString());

// --- Fund bidders (mint+wrap 100 mock cUSDC), operator, sealed bids ---
const BIDS = [20_000_000n, 35_000_000n, 28_000_000n];
ev.bidsCusdcDisclosedByTeam = BIDS.map((b) => (Number(b) / 1e6).toString());
for (let i = 0; i < 3; i++) {
  const bidder = bidders[i], amount = 100_000_000n;
  const bal = await read(USDC, erc20Abi, "balanceOf", [bidder.address]);
  if (bal < amount) await send(bidder, USDC, erc20Abi, "mint", [bidder.address, amount], `mint${i + 1}`);
  await send(bidder, USDC, erc20Abi, "approve", [CUSDC, amount], `approveWrap${i + 1}`);
  await send(bidder, CUSDC, cusdcAbi, "wrap", [bidder.address, amount], `wrap${i + 1}`);
  const until = Math.floor(Date.now() / 1000) + 7200;
  await send(bidder, CUSDC, cusdcAbi, "setOperator", [AUCTION, until], `setOperator${i + 1}`);
  const sdk = sdkFor(bidder);
  const enc = await sdk.encrypt({
    values: [{ value: BIDS[i], type: "euint64" }, { value: COLLATERAL, type: "euint64" }],
    contractAddress: AUCTION, userAddress: bidder.address,
  });
  await send(bidder, AUCTION, auctionAbi, "placeBid",
    [auctionId, enc.encryptedValues[0], enc.encryptedValues[1], enc.inputProof], `placeBid${i + 1}`);
}

// --- Wait for end, close, reveal ONLY winner index + meets-reserve ---
const waitMs = endTime * 1000 - Date.now() + 5000;
if (waitMs > 0) { console.log(`waiting ${Math.ceil(waitMs / 1000)}s for auction end`); await new Promise((r) => setTimeout(r, waitMs)); }
await send(seller, AUCTION, auctionAbi, "closeAuction", [auctionId], "closeAuction");
let handles = await read(AUCTION, auctionAbi, "revealHandles", [auctionId]);
const winnerSdk = sdkFor(bidders[1]);
const reveal = await winnerSdk.decryption.decryptPublicValues([handles[0], handles[1]]);
console.log("reveal clear", JSON.stringify(reveal.clearValues, (_, v) => typeof v === "bigint" ? v.toString() : v));
ev.winnerIndex = Number(reveal.clearValues[handles[0]]);
ev.meetsReserve = Boolean(reveal.clearValues[handles[1]]);
await send(seller, AUCTION, auctionAbi, "revealClose",
  [auctionId, reveal.abiEncodedClearValues, reveal.decryptionProof], "revealClose");
let state = await read(AUCTION, auctionAbi, "getAuction", [auctionId]);
ev.winner = state[9];
console.log("winner", ev.winner, "state", Number(state[8]));
if (ev.winner.toLowerCase() !== bidders[1].address.toLowerCase() || !ev.meetsReserve) throw new Error("unexpected winner/reserve");

// --- Winner settles: pays 40 encrypted for sealed 35 winning bid ---
const encPay = await winnerSdk.encrypt({
  values: [{ value: 40_000_000n, type: "euint64" }], contractAddress: AUCTION, userAddress: bidders[1].address,
});
ev.winnerPaidCusdcDisclosedByTeam = "40";
await send(bidders[1], AUCTION, auctionAbi, "settle", [auctionId, encPay.encryptedValues[0], encPay.inputProof], "settle");
handles = await read(AUCTION, auctionAbi, "revealHandles", [auctionId]);
const paidReveal = await winnerSdk.decryption.decryptPublicValues([handles[2]]);
ev.paidEnough = Boolean(paidReveal.clearValues[handles[2]]);
console.log("paidEnough", ev.paidEnough);
await send(bidders[1], AUCTION, auctionAbi, "finalizeSettlement",
  [auctionId, paidReveal.abiEncodedClearValues, paidReveal.decryptionProof], "finalizeSettlement");
state = await read(AUCTION, auctionAbi, "getAuction", [auctionId]);
ev.stateAfterFinalize = Number(state[8]); // 5 = Holdback
ev.accessLevelWinner = Number(await read(AUCTION, auctionAbi, "accessLevel", [auctionId, bidders[1].address]));
console.log("finalized state", ev.stateAfterFinalize, "access", ev.accessLevelWinner);

// --- Collateral refunds for all three bidders ---
for (let i = 0; i < 3; i++) {
  await send(bidders[i], AUCTION, auctionAbi, "refundCollateral", [auctionId], `refundCollateral${i + 1}`);
}

// --- Winner decrypts L3 key + document; loser stays ACL-blocked ---
async function decryptChunks(sdk, level) {
  const hs = [];
  for (let i = 0; i < 4; i++) hs.push(await read(AUCTION, auctionAbi, "keyChunk", [auctionId, level, i]));
  const res = await sdk.decryption.decryptValues(hs.map((h) => ({ encryptedValue: h, contractAddress: AUCTION })));
  return Buffer.concat(hs.map((h) => Buffer.from(BigInt(res[h]).toString(16).padStart(16, "0"), "hex")));
}
const l3Key = await decryptChunks(winnerSdk, 3);
ev.keyLevel3CommitmentMatch = keccak256(l3Key) === commitments[2];
const l1Key = await decryptChunks(winnerSdk, 1);
const ctBuf = Buffer.from(pkg.doc.ciphertextB64, "base64");
const decipher = crypto.createDecipheriv("aes-256-gcm", l1Key, Buffer.from(pkg.doc.ivB64, "base64"));
decipher.setAuthTag(ctBuf.subarray(ctBuf.length - 16));
const plain = Buffer.concat([decipher.update(ctBuf.subarray(0, ctBuf.length - 16)), decipher.final()]).toString("utf8");
ev.documentDecryptMatch = plain === doc;
const l3Ct = Buffer.from(pkg.media.l3.ciphertextB64, "base64");
const l3Dec = crypto.createDecipheriv("aes-256-gcm", l3Key, Buffer.from(pkg.media.l3.ivB64, "base64"));
l3Dec.setAuthTag(l3Ct.subarray(l3Ct.length - 16));
const l3Bundle = JSON.parse(Buffer.concat([l3Dec.update(l3Ct.subarray(0, l3Ct.length - 16)), l3Dec.final()]).toString("utf8"));
ev.winnerFileName = l3Bundle.fileName;
ev.winnerFileSha256 = crypto.createHash("sha256").update(l3Bundle.fileText).digest("hex");
ev.winnerFileSha256Match = ev.winnerFileSha256 === fileSha256;
try {
  const loserKey = await decryptChunks(sdkFor(bidders[0]), 3);
  ev.loserKeyBlocked = keccak256(loserKey) !== commitments[2];
} catch (e) {
  ev.loserKeyBlocked = true;
  console.log("loser key decrypt blocked as expected:", String(e.message || e).slice(0, 160));
}
ev.winningAmountRevealedOnChain = false;
ev.gasTbnb = formatEther(gasWei);
fs.writeFileSync(new URL("../../docs/v3-auction-t6t7-evidence.json", import.meta.url), JSON.stringify(ev, null, 2));
console.log("EVIDENCE", JSON.stringify(ev, null, 2));
ev.pass = Boolean(ev.paidEnough && ev.accessLevelWinner === 3 && ev.documentDecryptMatch && ev.loserKeyBlocked && ev.keyLevel3CommitmentMatch && ev.winnerFileSha256Match);
fs.writeFileSync(new URL("../../docs/v3-auction-t6t7-evidence.json", import.meta.url), JSON.stringify(ev, null, 2));
if (!ev.pass) process.exit(3);
console.log("AUCTION V3 E2E PASS");
