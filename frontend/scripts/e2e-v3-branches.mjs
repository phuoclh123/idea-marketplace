// V3 branch coverage E2E on BSC testnet (97), 0 USD real, team-run.
// Production V3 windows are reveal 1h / holdback 7d / dispute 3d / settle 1d,
// so timeout branches cannot be exercised live there in one session. This
// script deploys PARALLEL TEST instances of the exact same bytecode with
// minimum constructor windows (60-180s) and runs every branch that was
// previously local-test-only, on-chain, with real FHE + cUSDC:
//   Marketplace: dispute->resolve(buyer), dispute->resolve(seller),
//     dispute timeout default, holdback release, reveal timeout refund,
//     short-pay refund + retry, exclusive L3 race (loser refunded),
//     early-release / double-finalize revert txs.
//   Auction: below-reserve collateral refunds, under-collateralised whale
//     cannot win, short settle refund + retry, dispute resolve,
//     payment reveal timeout + retry, holdback release, dispute timeout,
//     winner-default slash + loser refund, zero-bid close, double-refund
//     revert tx.
// Evidence -> docs/v3-branch-evidence.json (written incrementally).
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
const seller = load("deployer");
const buyers = [load("bidder1"), load("bidder2"), load("bidder3"), load("bidder4"), load("bidder5"), load("bidder6")];
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const wallet = (account) => createWalletClient({ account, chain: bscTestnet, transport: http(RPC) });
const sdkCache = new Map();
const sdkFor = (account) => {
  if (!sdkCache.has(account.address)) {
    const chain = { ...fheBscTestnet, network: RPC };
    sdkCache.set(account.address, new ZamaSDK(createConfig({
      chains: [chain], publicClient: pub, walletClient: wallet(account), relayers: { [chain.id]: node() } })));
  }
  return sdkCache.get(account.address);
};

const evPath = new URL("../../docs/v3-branch-evidence.json", import.meta.url);
const ev = {
  date: new Date().toISOString(), chainId: 97, token: CUSDC, sellerPlatform: seller.address,
  buyers: buyers.map((b) => b.address), teamRun: true,
  note: "Team-run BSC testnet branch evidence, not traction. Parallel TEST instances of the same V3 bytecode with minimum windows (production: reveal 1h/holdback 7d/dispute 3d/settle 1d) so timeout branches run live. Amounts disclosed by team for verification; on-chain reveals are only the booleans/index stated per scenario.",
  scenarios: {},
};
let gasWei = 0n;
const save = () => { ev.gasTbnbSoFar = formatEther(gasWei); fs.writeFileSync(evPath, JSON.stringify(ev, null, 2)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitUntil(unixSec, label) {
  const ms = unixSec * 1000 - Date.now() + 4000;
  if (ms > 0) { console.log(`waiting ${Math.ceil(ms / 1000)}s (${label})`); await sleep(ms); }
}
async function send(scen, account, address, abi, functionName, args, label) {
  const hash = await wallet(account).writeContract({ address, abi, functionName, args });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  gasWei += receipt.gasUsed * (receipt.effectiveGasPrice ?? 0n);
  console.log(`[${scen}] ${label}: ${hash} ${receipt.status} gas ${receipt.gasUsed}`);
  if (receipt.status !== "success") throw new Error(`${scen}/${label} reverted`);
  (ev.scenarios[scen].txs ??= {})[label] = hash; save();
  return receipt;
}
async function sendExpectRevert(scen, account, address, abi, functionName, args, label) {
  const hash = await wallet(account).writeContract({ address, abi, functionName, args, gas: 2_000_000n });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  gasWei += receipt.gasUsed * (receipt.effectiveGasPrice ?? 0n);
  console.log(`[${scen}] ${label} (expect revert): ${hash} ${receipt.status}`);
  (ev.scenarios[scen].txs ??= {})[label] = hash;
  ev.scenarios[scen][label + "RevertedOnChain"] = receipt.status === "reverted"; save();
  if (receipt.status !== "reverted") throw new Error(`${scen}/${label} should have reverted`);
  return receipt;
}
const read = (address, abi, functionName, args) => pub.readContract({ address, abi, functionName, args });
const blockTs = async (receipt) => Number((await pub.getBlock({ blockNumber: receipt.blockNumber })).timestamp);
const check = (scen, key, cond) => {
  ev.scenarios[scen][key] = Boolean(cond); save();
  console.log(`[${scen}] check ${key}: ${Boolean(cond)}`);
  if (!cond) throw new Error(`${scen} check failed: ${key}`);
};

const mktArtifact = JSON.parse(fs.readFileSync(new URL("../../contracts/artifacts/contracts/IdeaMarketplaceV3.sol/IdeaMarketplaceV3.json", import.meta.url), "utf8"));
const aucArtifact = JSON.parse(fs.readFileSync(new URL("../../contracts/artifacts/contracts/ConfidentialAuctionV3.sol/ConfidentialAuctionV3.json", import.meta.url), "utf8"));
const mktAbi = mktArtifact.abi, aucAbi = aucArtifact.abi;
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
const C = (n) => BigInt(Math.round(n * 1e6)); // cUSDC base units

async function deploy(scen, artifact, args, label) {
  const hash = await wallet(seller).deployContract({ abi: artifact.abi, bytecode: artifact.bytecode, args });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success" || !receipt.contractAddress) throw new Error(`deploy ${label} failed`);
  gasWei += receipt.gasUsed * (receipt.effectiveGasPrice ?? 0n);
  console.log(`deployed ${label}: ${receipt.contractAddress} tx ${hash}`);
  ev.scenarios[scen] = { contract: receipt.contractAddress, txs: { deploy: hash } }; save();
  return receipt.contractAddress;
}
async function fundAndOperate(scen, account, contract) {
  const amount = C(200);
  const bal = await read(USDC, erc20Abi, "balanceOf", [account.address]);
  if (bal < amount) await send(scen, account, USDC, erc20Abi, "mint", [account.address, amount], `mint-${account.address.slice(2, 8)}`);
  await send(scen, account, USDC, erc20Abi, "approve", [CUSDC, amount], `approve-${account.address.slice(2, 8)}`);
  await send(scen, account, CUSDC, cusdcAbi, "wrap", [account.address, amount], `wrap-${account.address.slice(2, 8)}`);
  const until = Math.floor(Date.now() / 1000) + 4 * 3600;
  await send(scen, account, CUSDC, cusdcAbi, "setOperator", [contract, until], `operator-${account.address.slice(2, 8)}`);
}
const freshSdk = (account) => {
  const chain = { ...fheBscTestnet, network: RPC };
  return new ZamaSDK(createConfig({ chains: [chain], publicClient: pub,
    walletClient: wallet(account), relayers: { [chain.id]: node() } }));
};
function makeKeys() {
  const keys = [crypto.randomBytes(32), crypto.randomBytes(32), crypto.randomBytes(32)];
  return { commitments: keys.map((k) => keccak256(k)),
    chunks: keys.flatMap((k) => [0, 1, 2, 3].map((i) => BigInt("0x" + k.subarray(i * 8, i * 8 + 8).toString("hex")))) };
}
const encKeysFor = async (contract, chunks) => sdkFor(seller).encrypt({
  values: chunks.map((value) => ({ value, type: "euint64" })), contractAddress: contract, userAddress: seller.address });
const encAmount = async (account, contract, values) => sdkFor(account).encrypt({
  values: values.map((value) => ({ value, type: "euint64" })), contractAddress: contract, userAddress: account.address });
// FHE input encryption has ~50s fixed relayer latency but parallelises:
// pre-encrypt every bundle in batches BEFORE any deadline clock starts.
const PRE = {};
async function precompute(jobs) {
  for (let i = 0; i < jobs.length; i += 4) {
    const batch = jobs.slice(i, i + 4);
    console.log(`pre-encrypt batch ${i / 4 + 1}: ${batch.map(([n]) => n).join(", ")}`);
    await Promise.all(batch.map(async ([name, fn]) => {
      for (let attempt = 1; ; attempt++) {
        try { PRE[name] = await fn(); break; }
        catch (e) {
          console.log(`pre-encrypt ${name} attempt ${attempt} failed: ${String(e.message || e).slice(0, 120)}`);
          if (attempt >= 4) throw e;
          await sleep(15000 * attempt);
        }
      }
    }));
  }
  console.log("pre-encryption done");
}

// ================= Test instances =================
// Marketplace: reveal 180s, holdback 150s, dispute 60s.
// Auction: settle 180s, reveal 60s, holdback 150s, dispute 60s, duration 90s.
const M = await deploy("marketplaceTestInstance", mktArtifact, [CUSDC, seller.address, 500n, 2000n, 180n, 150n, 60n], "IdeaMarketplaceV3-test");
ev.scenarios.marketplaceTestInstance.windows = { revealSec: 180, holdbackSec: 150, disputeSec: 60, feeBps: 500, holdbackBps: 2000 }; save();
const A = await deploy("auctionTestInstance", aucArtifact, [CUSDC, seller.address, 500n, 2000n, 180n, 60n, 150n, 60n], "ConfidentialAuctionV3-test");
ev.scenarios.auctionTestInstance.windows = { settleSec: 180, revealSec: 60, holdbackSec: 150, disputeSec: 60, durationSec: 90 }; save();
for (const b of buyers) await fundAndOperate("marketplaceTestInstance", b, M);
for (const b of buyers) {
  const until = Math.floor(Date.now() / 1000) + 4 * 3600;
  await send("auctionTestInstance", b, CUSDC, cusdcAbi, "setOperator", [A, until], `operator-${b.address.slice(2, 8)}`);
}
const keyBundles = {};
for (const n of ["ideaA", "ideaB", "aucBelow", "aucWhale", "aucSlash", "aucPayTimeout", "aucDisputeTimeout", "aucZero"])
  keyBundles[n] = makeKeys();
await precompute([
  ...Object.entries(keyBundles).map(([n, kb]) => [`keys-${n}`,
    async () => ({ commitments: kb.commitments, enc: await encKeysFor(n.startsWith("idea") ? M : A, kb.chunks) })]),
  ["open-disputeBuyer", () => encAmount(buyers[0], M, [C(5)])],
  ["open-disputeSeller", () => encAmount(buyers[1], M, [C(5)])],
  ["open-disputeTimeout", () => encAmount(buyers[2], M, [C(5)])],
  ["open-holdback", () => encAmount(buyers[3], M, [C(5)])],
  ["open-revealTimeout", () => encAmount(buyers[4], M, [C(1)])],
  ["open-short", () => encAmount(buyers[5], M, [C(1)])],
  ["open-shortRetry", () => encAmount(buyers[5], M, [C(5)])],
  ["open-raceA", () => encAmount(buyers[0], M, [C(25)])],
  ["open-raceB", () => encAmount(buyers[1], M, [C(25)])],
  ["bid-below5", () => encAmount(buyers[0], A, [C(5), C(2)])],
  ["bid-below8", () => encAmount(buyers[1], A, [C(8), C(2)])],
  ["bid-whale", () => encAmount(buyers[0], A, [C(100), C(0.5)])],
  ["bid-honest20", () => encAmount(buyers[1], A, [C(20), C(2)])],
  ["bid-slash15", () => encAmount(buyers[2], A, [C(15), C(2)])],
  ["bid-slash12", () => encAmount(buyers[3], A, [C(12), C(2)])],
  ["bid-payTimeout15", () => encAmount(buyers[4], A, [C(15), C(2)])],
  ["bid-disputeTimeout15", () => encAmount(buyers[5], A, [C(15), C(2)])],
  ["settle-whaleShort10", () => encAmount(buyers[1], A, [C(10)])],
  ["settle-whaleRetry20", () => encAmount(buyers[1], A, [C(20)])],
  ["settle-payTimeout1", () => encAmount(buyers[4], A, [C(15)])],
  ["settle-payTimeout2", () => encAmount(buyers[4], A, [C(15)])],
  ["settle-disputeTimeout15", () => encAmount(buyers[5], A, [C(15)])],
]);

async function listIdea(scen, prices, preName) {
  const { commitments, enc } = PRE[preName];
  const contentHash = keccak256(Buffer.concat([crypto.randomBytes(32), Buffer.from(scen + Date.now())]));
  const ideaId = await read(M, mktAbi, "nextIdeaId", []);
  await send(scen, seller, M, mktAbi, "listIdea",
    [contentHash, keccak256(toBytes(scen)), `local-vault://${contentHash}`, 2, prices, commitments, enc.encryptedValues, enc.inputProof], "listIdea");
  ev.scenarios[scen].ideaId = ideaId.toString(); save();
  return ideaId;
}
async function openUnlock(scen, buyer, ideaId, level, preName, label = "openUnlock") {
  const enc = PRE[preName];
  const escrowId = await read(M, mktAbi, "nextEscrowId", []);
  await send(scen, buyer, M, mktAbi, "openUnlock", [ideaId, level, enc.encryptedValues[0], enc.inputProof], label);
  return escrowId;
}
async function finalizeUnlock(scen, buyer, escrowId, label = "finalizeUnlock") {
  const esc = await read(M, mktAbi, "getEscrow", [escrowId]);
  const reveal = await sdkFor(buyer).decryption.decryptPublicValues([esc[11]]);
  const paidEnough = Boolean(reveal.clearValues[esc[11]]);
  const receipt = await send(scen, buyer, M, mktAbi, "finalizeUnlock",
    [escrowId, reveal.abiEncodedClearValues, reveal.decryptionProof], label);
  const after = await read(M, mktAbi, "getEscrow", [escrowId]);
  return { paidEnough, state: Number(after[6]), holdback: after[5].toString(), receipt, esc: after };
}
const escState = async (id) => Number((await read(M, mktAbi, "getEscrow", [id]))[6]);
// EscrowState: 0 None 1 PendingReveal 2 Holdback 3 Disputed 4 Completed 5 Refunded 6 DisputeRefunded

ev.scenarios.mktSetup = { pricesCusdc: [1, 5, 25] };
const ideaA = await listIdea("mktSetup", [C(1), C(5), C(25)], "keys-ideaA");
ev.scenarios.mktSetup.ideaA = ideaA.toString(); save();

// 1) dispute -> platform resolves refund to buyer
{
  const s = "mktDisputeResolveBuyer"; ev.scenarios[s] = { buyer: buyers[0].address, level: 2, priceCusdc: 5 };
  const id = await openUnlock(s, buyers[0], ideaA, 2, "open-disputeBuyer");
  const f = await finalizeUnlock(s, buyers[0], id);
  check(s, "paidEnough", f.paidEnough); check(s, "stateHoldback", f.state === 2);
  ev.scenarios[s].holdbackBaseUnits = f.holdback;
  await send(s, buyers[0], M, mktAbi, "disputeHoldback", [id], "disputeHoldback");
  check(s, "stateDisputed", (await escState(id)) === 3);
  await send(s, seller, M, mktAbi, "resolveDispute", [id, true], "resolveDisputeRefundBuyer");
  check(s, "stateDisputeRefunded", (await escState(id)) === 6);
}
// 2) dispute -> platform resolves to seller
{
  const s = "mktDisputeResolveSeller"; ev.scenarios[s] = { buyer: buyers[1].address, level: 2, priceCusdc: 5 };
  const id = await openUnlock(s, buyers[1], ideaA, 2, "open-disputeSeller");
  const f = await finalizeUnlock(s, buyers[1], id);
  check(s, "stateHoldback", f.state === 2);
  await send(s, buyers[1], M, mktAbi, "disputeHoldback", [id], "disputeHoldback");
  await send(s, seller, M, mktAbi, "resolveDispute", [id, false], "resolveDisputePaySeller");
  check(s, "stateCompleted", (await escState(id)) === 4);
}
// 3) dispute -> platform silent -> timeout defaults holdback to buyer
let disputeTimeoutAt;
{
  const s = "mktDisputeTimeout"; ev.scenarios[s] = { buyer: buyers[2].address, level: 2, priceCusdc: 5 };
  const id = await openUnlock(s, buyers[2], ideaA, 2, "open-disputeTimeout");
  await finalizeUnlock(s, buyers[2], id);
  await send(s, buyers[2], M, mktAbi, "disputeHoldback", [id], "disputeHoldback");
  const esc = await read(M, mktAbi, "getEscrow", [id]);
  disputeTimeoutAt = Number(esc[9]);
  ev.scenarios[s].escrowId = id.toString(); ev.scenarios[s].disputeDeadline = disputeTimeoutAt; save();
}
// 4) holdback release after window (+ early release revert tx)
let holdbackReleaseAt, holdbackEscrow;
{
  const s = "mktHoldbackRelease"; ev.scenarios[s] = { buyer: buyers[3].address, level: 2, priceCusdc: 5 };
  holdbackEscrow = await openUnlock(s, buyers[3], ideaA, 2, "open-holdback");
  const f = await finalizeUnlock(s, buyers[3], holdbackEscrow);
  check(s, "stateHoldback", f.state === 2);
  holdbackReleaseAt = Number(f.esc[8]);
  ev.scenarios[s].holdbackReleaseAt = holdbackReleaseAt; save();
  await sendExpectRevert(s, seller, M, mktAbi, "releaseHoldback", [holdbackEscrow], "earlyReleaseHoldback");
  await sendExpectRevert(s, buyers[3], M, mktAbi, "finalizeUnlock", [holdbackEscrow, "0x", "0x"], "doubleFinalize");
}
// 5) reveal timeout: open, never finalize, refund after 60s
let revealEscrow, revealDeadline;
{
  const s = "mktRevealTimeout"; ev.scenarios[s] = { buyer: buyers[4].address, level: 1, priceCusdc: 1 };
  revealEscrow = await openUnlock(s, buyers[4], ideaA, 1, "open-revealTimeout");
  const esc = await read(M, mktAbi, "getEscrow", [revealEscrow]);
  revealDeadline = Number(esc[7]);
  ev.scenarios[s].revealDeadline = revealDeadline; save();
}
// 6) short-pay refund + retry at full price
{
  const s = "mktShortPayRetry"; ev.scenarios[s] = { buyer: buyers[5].address, level: 2, priceCusdc: 5, shortPayCusdc: 1 };
  const id1 = await openUnlock(s, buyers[5], ideaA, 2, "open-short", "openUnlockShort");
  const f1 = await finalizeUnlock(s, buyers[5], id1, "finalizeShort");
  check(s, "paidEnoughFalse", f1.paidEnough === false);
  check(s, "stateRefunded", f1.state === 5);
  const id2 = await openUnlock(s, buyers[5], ideaA, 2, "open-shortRetry", "openUnlockRetry");
  const f2 = await finalizeUnlock(s, buyers[5], id2, "finalizeRetry");
  check(s, "retryPaidEnough", f2.paidEnough); check(s, "retryStateHoldback", f2.state === 2);
  check(s, "accessLevel2", Number(await read(M, mktAbi, "accessLevel", [ideaA, buyers[5].address])) === 2);
}
// 7) exclusive L3 race: two buyers open, first finalize wins, second refunded
{
  const s = "mktExclusiveRace"; ev.scenarios[s] = { buyers: [buyers[0].address, buyers[1].address], level: 3, priceCusdc: 25 };
  const ideaB = await listIdea(s, [C(1), C(5), C(25)], "keys-ideaB");
  const idA = await openUnlock(s, buyers[0], ideaB, 3, "open-raceA", "openUnlockBuyerA");
  const idB = await openUnlock(s, buyers[1], ideaB, 3, "open-raceB", "openUnlockBuyerB");
  const fA = await finalizeUnlock(s, buyers[0], idA, "finalizeBuyerA");
  check(s, "winnerHoldback", fA.state === 2);
  const fB = await finalizeUnlock(s, buyers[1], idB, "finalizeBuyerB");
  check(s, "loserPaidEnoughButRefunded", fB.paidEnough && fB.state === 5);
  check(s, "winnerAccess3", Number(await read(M, mktAbi, "accessLevel", [ideaB, buyers[0].address])) === 3);
  check(s, "loserAccess0", Number(await read(M, mktAbi, "accessLevel", [ideaB, buyers[1].address])) === 0);
  const idea = await read(M, mktAbi, "getIdea", [ideaB]);
  check(s, "soldExclusive", idea.soldExclusive === true && idea.active === false);
}
// settle the three timed marketplace branches
{
  const s = "mktRevealTimeout";
  await waitUntil(revealDeadline, "marketplace reveal deadline");
  await send(s, seller, M, mktAbi, "refundOnRevealTimeout", [revealEscrow], "refundOnRevealTimeout");
  check(s, "stateRefunded", (await escState(revealEscrow)) === 5);
  check(s, "accessStill0", Number(await read(M, mktAbi, "accessLevel", [ideaA, buyers[4].address])) === 0);
}
{
  const s = "mktDisputeTimeout";
  const id = BigInt(ev.scenarios[s].escrowId);
  await waitUntil(disputeTimeoutAt, "marketplace dispute deadline");
  await send(s, seller, M, mktAbi, "claimDisputeTimeout", [id], "claimDisputeTimeout");
  check(s, "stateDisputeRefunded", (await escState(id)) === 6);
}
{
  const s = "mktHoldbackRelease";
  await waitUntil(holdbackReleaseAt, "marketplace holdback release");
  await send(s, seller, M, mktAbi, "releaseHoldback", [holdbackEscrow], "releaseHoldback");
  check(s, "stateCompleted", (await escState(holdbackEscrow)) === 4);
}
console.log("MARKETPLACE BRANCHES PASS");

// ================= Auction branches =================
async function createAuction(scen, reserve, collateral, preName) {
  const { commitments, enc } = PRE[preName];
  const contentHash = keccak256(Buffer.concat([crypto.randomBytes(32), Buffer.from(scen + Date.now())]));
  const auctionId = await read(A, aucAbi, "nextAuctionId", []);
  const receipt = await send(scen, seller, A, aucAbi, "createAuction",
    [contentHash, keccak256(toBytes(scen)), `local-vault://${contentHash}`, 2, 90n, C(reserve), C(collateral), commitments, enc.encryptedValues, enc.inputProof], "createAuction");
  ev.scenarios[scen].auctionId = auctionId.toString();
  ev.scenarios[scen].endTime = (await blockTs(receipt)) + 90; save();
  return auctionId;
}
async function placeBid(scen, bidder, auctionId, preName, label) {
  const enc = PRE[preName];
  await send(scen, bidder, A, aucAbi, "placeBid", [auctionId, enc.encryptedValues[0], enc.encryptedValues[1], enc.inputProof], label);
}
const aucState = async (id) => Number((await read(A, aucAbi, "getAuction", [id]))[8]);
// AuctionState: 0 None 1 Open 2 ClosedPendingReveal 3 AwaitingSettlement 4 PendingSettlement
// 5 Holdback 6 Disputed 7 Completed 8 BelowReserve 9 Cancelled
async function closeReveal(scen, auctionId, anyBidder) {
  await waitUntil(ev.scenarios[scen].endTime, `${scen} end`);
  await send(scen, seller, A, aucAbi, "closeAuction", [auctionId], "closeAuction");
  if ((await aucState(auctionId)) === 8) { ev.scenarios[scen].zeroBidBelowReserve = true; save(); return { meetsReserve: false }; }
  const handles = await read(A, aucAbi, "revealHandles", [auctionId]);
  const reveal = await sdkFor(anyBidder).decryption.decryptPublicValues([handles[0], handles[1]]);
  const winnerIndex = Number(reveal.clearValues[handles[0]]);
  const meetsReserve = Boolean(reveal.clearValues[handles[1]]);
  const receipt = await send(scen, seller, A, aucAbi, "revealClose",
    [auctionId, reveal.abiEncodedClearValues, reveal.decryptionProof], "revealClose");
  const a = await read(A, aucAbi, "getAuction", [auctionId]);
  ev.scenarios[scen].winnerIndex = winnerIndex; ev.scenarios[scen].meetsReserve = meetsReserve;
  ev.scenarios[scen].winner = a[9]; ev.scenarios[scen].settleDeadline = Number(a[7]); save();
  return { winnerIndex, meetsReserve, winner: a[9], receipt };
}
async function settlePay(scen, winner, auctionId, preName, label = "settle") {
  const enc = PRE[preName];
  const receipt = await send(scen, winner, A, aucAbi, "settle", [auctionId, enc.encryptedValues[0], enc.inputProof], label);
  return receipt;
}
async function finalizeSettle(scen, winner, auctionId, label = "finalizeSettlement") {
  const handles = await read(A, aucAbi, "revealHandles", [auctionId]);
  const reveal = await sdkFor(winner).decryption.decryptPublicValues([handles[2]]);
  const paidEnough = Boolean(reveal.clearValues[handles[2]]);
  const receipt = await send(scen, winner, A, aucAbi, "finalizeSettlement",
    [auctionId, reveal.abiEncodedClearValues, reveal.decryptionProof], label);
  return { paidEnough, state: await aucState(auctionId), receipt };
}

// Create + bid all auctions first (staggered 90s ends), then branch.
const ids = {};
{ const s = "aucBelowReserve"; ev.scenarios[s] = { reserveCusdc: 10, collateralCusdc: 2, bidsCusdc: [5, 8] };
  ids.below = await createAuction(s, 10, 2, "keys-aucBelow");
  await placeBid(s, buyers[0], ids.below, "bid-below5", "bid5");
  await placeBid(s, buyers[1], ids.below, "bid-below8", "bid8"); }
{ const s = "aucWhaleShortRetryDispute"; ev.scenarios[s] = { reserveCusdc: 10, collateralCusdc: 2, whaleBidCusdc: 100, whaleCollateralCusdc: 0.5, honestBidCusdc: 20 };
  ids.whale = await createAuction(s, 10, 2, "keys-aucWhale");
  await placeBid(s, buyers[0], ids.whale, "bid-whale", "whaleBidUnderCollateralised");
  await placeBid(s, buyers[1], ids.whale, "bid-honest20", "honestBid20"); }
{ const s = "aucWinnerDefaultSlash"; ev.scenarios[s] = { reserveCusdc: 10, collateralCusdc: 2, bidsCusdc: [15, 12] };
  ids.slash = await createAuction(s, 10, 2, "keys-aucSlash");
  await placeBid(s, buyers[2], ids.slash, "bid-slash15", "bid15Winner");
  await placeBid(s, buyers[3], ids.slash, "bid-slash12", "bid12Loser"); }
{ const s = "aucPaymentTimeoutHoldbackRelease"; ev.scenarios[s] = { reserveCusdc: 10, collateralCusdc: 2, bidCusdc: 15 };
  ids.payTimeout = await createAuction(s, 10, 2, "keys-aucPayTimeout");
  await placeBid(s, buyers[4], ids.payTimeout, "bid-payTimeout15", "bid15"); }
{ const s = "aucDisputeTimeout"; ev.scenarios[s] = { reserveCusdc: 10, collateralCusdc: 2, bidCusdc: 15 };
  ids.disputeTimeout = await createAuction(s, 10, 2, "keys-aucDisputeTimeout");
  await placeBid(s, buyers[5], ids.disputeTimeout, "bid-disputeTimeout15", "bid15"); }
{ const s = "aucZeroBid"; ev.scenarios[s] = { reserveCusdc: 10, collateralCusdc: 2, bidsCusdc: [] };
  ids.zero = await createAuction(s, 10, 2, "keys-aucZero"); }

// A1 below reserve -> refunds + double-refund revert
{
  const s = "aucBelowReserve";
  const r = await closeReveal(s, ids.below, buyers[0]);
  check(s, "meetsReserveFalse", r.meetsReserve === false);
  check(s, "stateBelowReserve", (await aucState(ids.below)) === 8);
  await send(s, buyers[0], A, aucAbi, "refundCollateral", [ids.below], "refundCollateralBidder1");
  await send(s, buyers[1], A, aucAbi, "refundCollateral", [ids.below], "refundCollateralBidder2");
  await sendExpectRevert(s, buyers[0], A, aucAbi, "refundCollateral", [ids.below], "doubleRefundCollateral");
}
// A2 whale cannot win; winner short-pay refund + retry; dispute resolve buyer
{
  const s = "aucWhaleShortRetryDispute";
  const r = await closeReveal(s, ids.whale, buyers[1]);
  check(s, "meetsReserve", r.meetsReserve);
  check(s, "honestBidderWonNotWhale", r.winner.toLowerCase() === buyers[1].address.toLowerCase());
  await settlePay(s, buyers[1], ids.whale, "settle-whaleShort10", "settleShort10");
  const f1 = await finalizeSettle(s, buyers[1], ids.whale, "finalizeShort");
  check(s, "shortPaidEnoughFalse", f1.paidEnough === false);
  check(s, "backToAwaitingSettlement", f1.state === 3);
  await settlePay(s, buyers[1], ids.whale, "settle-whaleRetry20", "settleRetry20");
  const f2 = await finalizeSettle(s, buyers[1], ids.whale, "finalizeRetry");
  check(s, "retryPaidEnough", f2.paidEnough); check(s, "stateHoldback", f2.state === 5);
  check(s, "winnerAccess3", Number(await read(A, aucAbi, "accessLevel", [ids.whale, buyers[1].address])) === 3);
  await send(s, buyers[1], A, aucAbi, "disputeHoldback", [ids.whale], "disputeHoldback");
  check(s, "stateDisputed", (await aucState(ids.whale)) === 6);
  await send(s, seller, A, aucAbi, "resolveDispute", [ids.whale, true], "resolveDisputeRefundWinner");
  check(s, "stateCompleted", (await aucState(ids.whale)) === 7);
  await send(s, buyers[0], A, aucAbi, "refundCollateral", [ids.whale], "refundWhaleExactCollateral");
  await send(s, buyers[1], A, aucAbi, "refundCollateral", [ids.whale], "refundWinnerCollateral");
}
// A4 payment reveal timeout -> refund -> retry -> holdback release
let aucHoldbackReleaseAt;
{
  const s = "aucPaymentTimeoutHoldbackRelease";
  const r = await closeReveal(s, ids.payTimeout, buyers[4]);
  check(s, "winnerIsBidder5", r.winner.toLowerCase() === buyers[4].address.toLowerCase());
  const receipt = await settlePay(s, buyers[4], ids.payTimeout, "settle-payTimeout1", "settleNoFinalize");
  const paymentDeadline = (await blockTs(receipt)) + 60;
  ev.scenarios[s].paymentDeadline = paymentDeadline; save();
  await waitUntil(paymentDeadline, "auction payment reveal deadline");
  await send(s, seller, A, aucAbi, "refundPaymentTimeout", [ids.payTimeout], "refundPaymentTimeout");
  check(s, "backToAwaitingSettlement", (await aucState(ids.payTimeout)) === 3);
  await settlePay(s, buyers[4], ids.payTimeout, "settle-payTimeout2", "settleRetry");
  const f = await finalizeSettle(s, buyers[4], ids.payTimeout, "finalizeRetry");
  check(s, "stateHoldback", f.state === 5);
  aucHoldbackReleaseAt = (await blockTs(f.receipt)) + 150;
  ev.scenarios[s].holdbackReleaseAt = aucHoldbackReleaseAt; save();
  await send(s, buyers[4], A, aucAbi, "refundCollateral", [ids.payTimeout], "refundCollateral");
}
// A5 dispute timeout defaults holdback to winner
let aucDisputeDeadline;
{
  const s = "aucDisputeTimeout";
  const r = await closeReveal(s, ids.disputeTimeout, buyers[5]);
  check(s, "winnerIsBidder6", r.winner.toLowerCase() === buyers[5].address.toLowerCase());
  await settlePay(s, buyers[5], ids.disputeTimeout, "settle-disputeTimeout15");
  const f = await finalizeSettle(s, buyers[5], ids.disputeTimeout);
  check(s, "stateHoldback", f.state === 5);
  const receipt = await send(s, buyers[5], A, aucAbi, "disputeHoldback", [ids.disputeTimeout], "disputeHoldback");
  aucDisputeDeadline = (await blockTs(receipt)) + 60;
  ev.scenarios[s].disputeDeadline = aucDisputeDeadline; save();
  await send(s, buyers[5], A, aucAbi, "refundCollateral", [ids.disputeTimeout], "refundCollateral");
}
// A3 winner default -> slash after settle window; loser refund; winner cannot refund
{
  const s = "aucWinnerDefaultSlash";
  const r = await closeReveal(s, ids.slash, buyers[2]);
  check(s, "winnerIsBidder3", r.winner.toLowerCase() === buyers[2].address.toLowerCase());
  await waitUntil(ev.scenarios[s].settleDeadline, "auction settle deadline (winner default)");
  await send(s, seller, A, aucAbi, "cancelExpired", [ids.slash], "cancelExpiredSlash");
  check(s, "stateCancelled", (await aucState(ids.slash)) === 9);
  check(s, "winnerCollateralClaimedSlashed", await read(A, aucAbi, "collateralClaimed", [ids.slash, buyers[2].address]) === true);
  await send(s, buyers[3], A, aucAbi, "refundCollateral", [ids.slash], "refundLoserCollateral");
  await sendExpectRevert(s, buyers[2], A, aucAbi, "refundCollateral", [ids.slash], "winnerRefundAfterSlash");
}
// A6 zero bids
{
  const s = "aucZeroBid";
  await closeReveal(s, ids.zero, buyers[0]);
  check(s, "stateBelowReserve", (await aucState(ids.zero)) === 8);
}
// timed auction endings
{
  const s = "aucDisputeTimeout";
  await waitUntil(aucDisputeDeadline, "auction dispute deadline");
  await send(s, seller, A, aucAbi, "claimDisputeTimeout", [ids.disputeTimeout], "claimDisputeTimeout");
  check(s, "stateCompleted", (await aucState(ids.disputeTimeout)) === 7);
}
{
  const s = "aucPaymentTimeoutHoldbackRelease";
  await waitUntil(aucHoldbackReleaseAt, "auction holdback release");
  await send(s, seller, A, aucAbi, "releaseHoldback", [ids.payTimeout], "releaseHoldback");
  check(s, "stateCompleted", (await aucState(ids.payTimeout)) === 7);
}

ev.finishedAt = new Date().toISOString();
ev.gasTbnb = formatEther(gasWei);
ev.allBranchesPass = true;
save();
console.log("EVIDENCE", JSON.stringify(ev, null, 2));
console.log("V3 BRANCHES E2E PASS");
