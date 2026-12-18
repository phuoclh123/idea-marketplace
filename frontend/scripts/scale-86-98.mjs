// Scale test: 27->86 ideas, 11->98 auctions. TEST listings, FHE bids, settle subset.
import fs from "fs"; import os from "os"; import path from "path";
import { createPublicClient, createWalletClient, http, formatEther, keccak256, toBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet as fheChain } from "@zama-fhe/sdk/chains";

const dep = JSON.parse(fs.readFileSync(new URL("../../deployment.json", import.meta.url), "utf8"));
const abi = n => JSON.parse(fs.readFileSync(new URL(`../../contracts/artifacts/contracts/${n}.sol/${n}.json`, import.meta.url), "utf8")).abi;
const regAbi = abi("IdeaRegistry"), aucAbi = abi("ConfidentialAuction");
const dir = path.join(os.homedir(), "workspace/testnet-airdrop/wallets");
const load = r => privateKeyToAccount(JSON.parse(fs.readFileSync(path.join(dir, `idea-marketplace-${r}.json`), "utf8")).privateKey);
const accounts = { deployer: load("deployer"), bidder1: load("bidder1"), bidder2: load("bidder2") };
const RPC = "https://bsc-testnet-rpc.publicnode.com";
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC, { timeout: 20000 }) });
const wallet = r => createWalletClient({ account: accounts[r], chain: bscTestnet, transport: http(RPC) });
const statePath = new URL("../../docs/scale-86-98-state.json", import.meta.url);
let state = { listings: [], auctions: [], errors: [], gasWei: "0", txCount: 0, startedAt: new Date().toISOString() };
if (fs.existsSync(statePath)) state = JSON.parse(fs.readFileSync(statePath, "utf8"));
const save = () => fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function send(role, address, abi_, fn, args, value) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const hash = await wallet(role).writeContract({ address, abi: abi_, functionName: fn, args, value });
      const rc = await pub.waitForTransactionReceipt({ hash, pollingInterval: 1000 });
      if (rc.status !== "success") throw new Error(`reverted ${hash}`);
      state.gasWei = (BigInt(state.gasWei) + rc.gasUsed * rc.effectiveGasPrice).toString();
      state.txCount++;
      return hash;
    } catch (e) {
      const msg = String(e.shortMessage || e.message || e).slice(0, 200);
      console.log(`  retry ${attempt} ${fn} by ${role}: ${msg}`);
      if (attempt === 4) { state.errors.push(`${fn} ${role}: ${msg}`); save(); throw e; }
      await sleep(3000 * attempt);
    }
  }
}
const read = (a, ab, fn, args = []) => pub.readContract({ address: a, abi: ab, functionName: fn, args });

const TOPICS = ["AI agent cho SME","bảo mật dữ liệu y tế","game NPC nhớ người chơi","vệ tinh rác quỹ đạo","chẩn đoán sớm từ xa","nhà máy tự tối ưu","truy xuất thủy sản lạnh","lương kín DAO","nội dung sáng tạo đấu giá","đề thi niêm phong","giao thông đô thị thông minh","sản phẩm tiêu dùng tuần hoàn","chống lừa đảo deepfake","drone cứu hộ","ý tưởng điên: thuê im lặng"];
const fee = await read(dep.registry, regAbi, "listingFee");
console.log(`start nextIdea=${await read(dep.registry, regAbi, "nextIdeaId")} nextAuction=${await read(dep.auction, aucAbi, "nextAuctionId")}`);
for (const r of Object.keys(accounts)) console.log(r, formatEther(await pub.getBalance({ address: accounts[r].address })));

// 59 listings ids 28..86, seller deployer (fee self-returns to platform)
while (Number(await read(dep.registry, regAbi, "nextIdeaId")) <= 86) {
  const id = Number(await read(dep.registry, regAbi, "nextIdeaId"));
  const cat = (id - 28) % 15;
  const hook = `TEST #${id} — ${TOPICS[cat]} (scale test, not a real listing)`;
  const hash = await send("deployer", dep.registry, regAbi, "listIdea",
    [keccak256(toBytes(`TEST scale document ${id}`)), keccak256(toBytes(hook)),
     `test://scale/${id}`, cat, 10n ** 14n, 10n ** 15n, 5n * 10n ** 16n], fee);
  state.listings.push({ id, category: cat, hook, tx: hash }); save();
  if (id % 10 === 0 || id === 86) console.log(`listed ${id}/86 tx ${hash}`);
}
console.log("listings done", state.listings.length);

// 87 auctions ids 12..98 on ideas 28..86 cycling; first 15 short (settle), rest 7d open
const COLLATERAL = 10n ** 13n, RESERVE = 5000n;
while (Number(await read(dep.auction, aucAbi, "nextAuctionId")) <= 98) {
  const aid = Number(await read(dep.auction, aucAbi, "nextAuctionId"));
  const ideaId = 28 + ((aid - 12) % 59);
  const duration = aid <= 26 ? 150n : 604800n;
  const hash = await send("deployer", dep.auction, aucAbi, "createAuction",
    [BigInt(ideaId), duration, COLLATERAL, RESERVE]);
  state.auctions.push({ id: aid, ideaId, duration: Number(duration), createTx: hash, bids: {} }); save();
  if (aid % 10 === 0 || aid === 98) console.log(`auction ${aid}/98 idea ${ideaId} tx ${hash}`);
}
console.log("auctions created", state.auctions.length);

// FHE bids: both bidders every auction, winner alternates
const sdks = {};
for (const role of ["bidder1", "bidder2"]) {
  const chain = { ...fheChain, network: RPC };
  sdks[role] = new ZamaSDK(createConfig({ chains: [chain], publicClient: pub, walletClient: wallet(role), relayers: { [chain.id]: node() } }));
}
for (const a of state.auctions) {
  const auc0 = await read(dep.auction, aucAbi, "getAuction", [BigInt(a.id)]);
  const blk = await pub.getBlock();
  if (Number(blk.timestamp) >= Number(auc0[2])) { a.expiredBeforeBid = true; save(); console.log(`auction ${a.id} EXPIRED before bid (duration too short vs creation phase)`); continue; }
  if (Number(auc0[7]) >= 2) { a.bidderCount = Number(auc0[7]); save(); continue; }
  const winner = a.id % 2 === 0 ? "bidder1" : "bidder2";
  a.expectedWinner = winner;
  for (const role of ["bidder1", "bidder2"]) {
    if (a.bids[role]) continue;
    if (await read(dep.auction, aucAbi, "hasBid", [BigInt(a.id), accounts[role].address])) { a.bids[role] = "adopted"; save(); continue; }
    const cents = role === winner ? 20000n + BigInt(a.id) : 10000n + BigInt(a.id);
    const { encryptedValues, inputProof } = await sdks[role].encrypt({
      values: [{ value: cents, type: "euint64" }],
      contractAddress: dep.auction, userAddress: accounts[role].address });
    a.bids[role] = await send(role, dep.auction, aucAbi, "placeBid",
      [BigInt(a.id), encryptedValues[0], inputProof], COLLATERAL);
    save();
  }
  if (a.id % 10 === 0 || a.id === 98) console.log(`bids done auction ${a.id}/98 winner=${winner}`);
}
console.log("all bids done");

// Settle first 15 (ids 12..26) after expiry: close, decrypt, settle, refund both
for (const a of state.auctions.filter(x => x.id <= 26)) {
  if (a.settled) continue;
  if (a.expiredBeforeBid) {
    const aucE = await read(dep.auction, aucAbi, "getAuction", [BigInt(a.id)]);
    if (!aucE[5]) a.closeTx = await send("deployer", dep.auction, aucAbi, "closeAuction", [BigInt(a.id)]);
    a.closedNoBids = true; save(); console.log(`auction ${a.id} closed with no bids`); continue;
  }
  for (;;) {
    const auc = await read(dep.auction, aucAbi, "getAuction", [BigInt(a.id)]);
    const block = await pub.getBlock();
    if (Number(block.timestamp) >= Number(auc[2])) break;
    console.log(`wait auction ${a.id} expiry ${Number(auc[2]) - Number(block.timestamp)}s`);
    await sleep(Math.min(Number(auc[2]) - Number(block.timestamp) + 2, 30) * 1000);
  }
  let auc = await read(dep.auction, aucAbi, "getAuction", [BigInt(a.id)]);
  if (!auc[5]) a.closeTx = await send("deployer", dep.auction, aucAbi, "closeAuction", [BigInt(a.id)]);
  const [hh, wh] = await Promise.all([read(dep.auction, aucAbi, "encHighestBid", [BigInt(a.id)]),
    read(dep.auction, aucAbi, "encWinnerIndex", [BigInt(a.id)])]);
  const chain = { ...fheChain, network: RPC };
  const sdkD = new ZamaSDK(createConfig({ chains: [chain], publicClient: pub, walletClient: wallet("deployer"), relayers: { [chain.id]: node() } }));
  const res = await sdkD.decryption.decryptPublicValues([hh, wh]);
  const winCents = BigInt(res.clearValues[hh]), winIdx = BigInt(res.clearValues[wh]);
  const winnerAddr = await read(dep.auction, aucAbi, "bidderAt", [BigInt(a.id), winIdx]);
  const winnerRole = ["bidder1", "bidder2"].find(r => accounts[r].address.toLowerCase() === winnerAddr.toLowerCase());
  a.decrypt = { winCents: winCents.toString(), winIdx: winIdx.toString(), winnerRole, ok: winnerRole === a.expectedWinner };
  console.log(`auction ${a.id} decrypt winner=${winnerRole} cents=${winCents} ok=${a.decrypt.ok}`);
  auc = await read(dep.auction, aucAbi, "getAuction", [BigInt(a.id)]);
  if (!auc[6]) a.settleTx = await send(winnerRole, dep.auction, aucAbi, "settle",
    [BigInt(a.id), winIdx, winCents], 4n * 10n ** 14n);
  a.refunds = {};
  for (const role of ["bidder1", "bidder2"]) {
    const owed = await read(dep.auction, aucAbi, "collateralOf", [BigInt(a.id), accounts[role].address]);
    if (owed > 0n) a.refunds[role] = await send(role, dep.auction, aucAbi, "refundCollateral", [BigInt(a.id)]);
  }
  a.settled = true; save();
  console.log(`auction ${a.id} settled+refunded`);
}

state.final = {
  nextIdeaId: (await read(dep.registry, regAbi, "nextIdeaId")).toString(),
  nextAuctionId: (await read(dep.auction, aucAbi, "nextAuctionId")).toString(),
  balances: {}, finishedAt: new Date().toISOString(),
};
for (const r of Object.keys(accounts)) state.final.balances[r] = formatEther(await pub.getBalance({ address: accounts[r].address }));
save();
console.log("FINAL", JSON.stringify(state.final), "txCount", state.txCount, "gas tBNB", formatEther(BigInt(state.gasWei)), "errors", state.errors.length);
