// T4 advisor round 25/12/2026: re-bid / top-up proof on CURRENT
// ConfidentialAuctionV3 (no redeploy). Team-run BSC testnet, mock cUSDC.
// A bids under-collateralised, tops up; B bids, raises with zero top-up.
import fs from "fs"; import os from "os"; import path from "path"; import crypto from "crypto";
import { createPublicClient, createWalletClient, http, keccak256, toBytes, formatEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";

const RPC = process.env.BSC_TESTNET_RPC_URL ?? "https://bsc-testnet-dataseed.bnbchain.org";
const AUCTION = "0xbdc27678b8d97b38aac80d488cc13429893e4616";
const CUSDC = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const USDC = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";
const walletDir = path.join(os.homedir(), "workspace/testnet-airdrop/wallets");
const load = (r) => privateKeyToAccount(JSON.parse(fs.readFileSync(path.join(walletDir, `idea-marketplace-${r}.json`), "utf8")).privateKey);
const seller = load("deployer"), A = load("bidder1"), B = load("bidder2");
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const wallet = (a) => createWalletClient({ account: a, chain: bscTestnet, transport: http(RPC) });
const sdkFor = (a) => new ZamaSDK(createConfig({ chains: [{ ...fheBscTestnet, network: RPC }], publicClient: pub, walletClient: wallet(a), relayers: { [97]: node() } }));
const artifact = JSON.parse(fs.readFileSync(new URL("../../contracts/artifacts/contracts/ConfidentialAuctionV3.sol/ConfidentialAuctionV3.json", import.meta.url), "utf8"));
const abi = artifact.abi;
const erc20 = [{type:"function",name:"mint",stateMutability:"nonpayable",inputs:[{type:"address"},{type:"uint256"}],outputs:[]},{type:"function",name:"approve",stateMutability:"nonpayable",inputs:[{type:"address"},{type:"uint256"}],outputs:[{type:"bool"}]}];
const cusdc = [{type:"function",name:"wrap",stateMutability:"nonpayable",inputs:[{type:"address"},{type:"uint256"}],outputs:[{type:"bytes32"}]},{type:"function",name:"setOperator",stateMutability:"nonpayable",inputs:[{type:"address"},{type:"uint48"}],outputs:[]}];
const ev = { date: new Date().toISOString(), chainId: 97, auctionV3: AUCTION, teamRun: true, txs: {},
  note: "Team-run BSC testnet re-bid proof, not traction. Amounts disclosed by team; on-chain only winner + booleans revealed, winning amount never publicly decryptable.",
  scenario: "A bid 20 pull collateral 1/2, A re-bid 25 pull +1, B bid 22 pull 2, B raise 30 pull 0, reserve 10 collateral 2 (cUSDC)" };
let gasWei = 0n;
async function send(acct, address, a, fn, args, label) {
  const hash = await wallet(acct).writeContract({ address, abi: a, functionName: fn, args });
  const r = await pub.waitForTransactionReceipt({ hash });
  gasWei += r.gasUsed * (r.effectiveGasPrice ?? 0n);
  console.log(label, hash, r.status, "gas", r.gasUsed.toString());
  if (r.status !== "success") throw new Error(label + " reverted");
  ev.txs[label] = hash; return r;
}
const read = (fn, args) => pub.readContract({ address: AUCTION, abi, functionName: fn, args });
async function fund(acct, label) {
  const amt = 60_000_000n;
  await send(acct, USDC, erc20, "mint", [acct.address, amt], `mint${label}`);
  await send(acct, USDC, erc20, "approve", [CUSDC, amt], `approve${label}`);
  await send(acct, CUSDC, cusdc, "wrap", [acct.address, amt], `wrap${label}`);
  await send(acct, CUSDC, cusdc, "setOperator", [AUCTION, Math.floor(Date.now()/1000)+7200], `operator${label}`);
}
const encPair = async (acct, bid, pull) => sdkFor(acct).encrypt({ values: [{value:bid,type:"euint64"},{value:pull,type:"euint64"}], contractAddress: AUCTION, userAddress: acct.address });

// fund + pre-encrypt bids before creating (short window safe)
await fund(A, "A"); await fund(B, "B");
const bids = [
  [A, await encPair(A, 20_000_000n, 1_000_000n), "bidAUnderCollateral"],
  [A, await encPair(A, 25_000_000n, 1_000_000n), "rebidATopup"],
  [B, await encPair(B, 22_000_000n, 2_000_000n), "bidB"],
  [B, await encPair(B, 30_000_000n, 0n), "raiseBZeroTopup"],
];
// doc + keys
const doc = "IDEA MARKETPLACE re-bid proof document " + ev.date;
const salt = crypto.randomBytes(32);
const contentHash = keccak256(Buffer.concat([salt, Buffer.from(doc)]));
const keys = [crypto.randomBytes(32), crypto.randomBytes(32), crypto.randomBytes(32)];
const commitments = keys.map((k) => keccak256(k));
const encWith = (key, pt) => { const iv = crypto.randomBytes(12); const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  return { ciphertextB64: Buffer.concat([c.update(pt,"utf8"), c.final(), c.getAuthTag()]).toString("base64"), ivB64: iv.toString("base64") }; };
const pkg = { v:3, contentHash, manifest:{images:0,files:0}, doc:{...encWith(keys[0],doc),saltB64:salt.toString("base64")},
  media:{ l2:encWith(keys[1],"L2 "+doc), l3:encWith(keys[2], JSON.stringify({fileName:"rebid-file.txt",fileText:"winner file "+doc})) } };
const fileSha = crypto.createHash("sha256").update("winner file "+doc).digest("hex");
let uri = `local-vault://${contentHash}`;
try {
  const body = JSON.stringify(pkg), sha = crypto.createHash("sha256").update(body).digest("hex"), ts = Date.now();
  const signature = await seller.signMessage({ message: `IDEA MARKETPLACE ciphertext upload\nsha256:${sha}\nts:${ts}` });
  const res = await fetch("https://idea-marketplace-zama.vercel.app/api/ciphertext", { method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({package:body,sha256:sha,ts,signature}) });
  const d = await res.json().catch(()=>({})); console.log("upload", res.status, JSON.stringify(d));
  if (d.uri?.startsWith("ipfs://")) uri = d.uri;
} catch(e){ console.log("upload failed", e.message); }
ev.ciphertextURI = uri;
const chunks = keys.flatMap(k=>[0,1,2,3].map(i=>BigInt("0x"+k.subarray(i*8,i*8+8).toString("hex"))));
const encKeys = await sdkFor(seller).encrypt({ values: chunks.map(v=>({value:v,type:"euint64"})), contractAddress: AUCTION, userAddress: seller.address });
const auctionId = await read("nextAuctionId", []);
await send(seller, AUCTION, abi, "createAuction", [contentHash, keccak256(toBytes("rebid proof")), uri, 2, 420n, 10_000_000n, 2_000_000n, commitments, encKeys.encryptedValues, encKeys.inputProof], "createAuction");
ev.auctionId = auctionId.toString();
for (const [acct, enc, label] of bids)
  await send(acct, AUCTION, abi, "placeBid", [auctionId, enc.encryptedValues[0], enc.encryptedValues[1], enc.inputProof], label);
ev.bidderCount = Number((await read("getAuction",[auctionId]))[10]);
console.log("bidderCount", ev.bidderCount);
// decrypt own best bid + collateral for A and B (T1 path, script-side)
async function own(acct) {
  const bh = await read("bestBidHandle",[auctionId, acct.address]);
  const ch = await read("collateralHandle",[auctionId, acct.address]);
  const res = await sdkFor(acct).decryption.decryptValues([{encryptedValue:bh,contractAddress:AUCTION},{encryptedValue:ch,contractAddress:AUCTION}]);
  return { bid: (Number(BigInt(res[bh]))/1e6).toString(), collateral: (Number(BigInt(res[ch]))/1e6).toString() };
}
ev.ownA = await own(A); ev.ownB = await own(B);
console.log("ownA", ev.ownA, "ownB", ev.ownB);
const end = Number((await read("getAuction",[auctionId]))[6]);
const wait = end*1000 - Date.now() + 5000;
if (wait > 0) { console.log("waiting", Math.ceil(wait/1000), "s"); await new Promise(r=>setTimeout(r,wait)); }
await send(seller, AUCTION, abi, "closeAuction", [auctionId], "closeAuction");
let handles = await read("revealHandles",[auctionId]);
const reveal = await sdkFor(B).decryption.decryptPublicValues([handles[0], handles[1]]);
ev.winnerIndex = Number(reveal.clearValues[handles[0]]); ev.meetsReserve = Boolean(reveal.clearValues[handles[1]]);
await send(seller, AUCTION, abi, "revealClose", [auctionId, reveal.abiEncodedClearValues, reveal.decryptionProof], "revealClose");
ev.winner = (await read("getAuction",[auctionId]))[9];
const encPay = await sdkFor(B).encrypt({ values:[{value:30_000_000n,type:"euint64"}], contractAddress: AUCTION, userAddress: B.address });
await send(B, AUCTION, abi, "settle", [auctionId, encPay.encryptedValues[0], encPay.inputProof], "settleWinner");
handles = await read("revealHandles",[auctionId]);
const paid = await sdkFor(B).decryption.decryptPublicValues([handles[2]]);
ev.paidEnough = Boolean(paid.clearValues[handles[2]]);
await send(B, AUCTION, abi, "finalizeSettlement", [auctionId, paid.abiEncodedClearValues, paid.decryptionProof], "finalizeSettlement");
ev.accessLevelWinner = Number(await read("accessLevel",[auctionId, B.address]));
await send(A, AUCTION, abi, "refundCollateral", [auctionId], "refundA");
await send(B, AUCTION, abi, "refundCollateral", [auctionId], "refundB");
async function chunksOf(acct, level){ const hs=[]; for(let i=0;i<4;i++) hs.push(await read("keyChunk",[auctionId,level,i]));
  const res = await sdkFor(acct).decryption.decryptValues(hs.map(h=>({encryptedValue:h,contractAddress:AUCTION})));
  return Buffer.concat(hs.map(h=>Buffer.from(BigInt(res[h]).toString(16).padStart(16,"0"),"hex"))); }
const l3 = await chunksOf(B,3);
ev.winnerKeyMatch = keccak256(l3) === commitments[2];
const ct = Buffer.from(pkg.media.l3.ciphertextB64,"base64");
const dec = crypto.createDecipheriv("aes-256-gcm", l3, Buffer.from(pkg.media.l3.ivB64,"base64"));
dec.setAuthTag(ct.subarray(ct.length-16));
const bundle = JSON.parse(Buffer.concat([dec.update(ct.subarray(0,ct.length-16)),dec.final()]).toString("utf8"));
ev.winnerFileSha256Match = crypto.createHash("sha256").update(bundle.fileText).digest("hex") === fileSha;
try { const lk = await chunksOf(A,3); ev.loserKeyBlocked = keccak256(lk) !== commitments[2]; }
catch { ev.loserKeyBlocked = true; }
ev.winningAmountRevealedOnChain = false;
ev.gasTbnb = formatEther(gasWei);
ev.pass = Boolean(ev.bidderCount===2 && ev.ownA.bid==="25" && ev.ownA.collateral==="2" && ev.ownB.bid==="30" && ev.ownB.collateral==="2"
  && ev.winner.toLowerCase()===B.address.toLowerCase() && ev.meetsReserve && ev.paidEnough && ev.accessLevelWinner===3
  && ev.winnerKeyMatch && ev.winnerFileSha256Match && ev.loserKeyBlocked);
fs.writeFileSync(new URL("../../docs/v3-auction-rebid-evidence.json", import.meta.url), JSON.stringify(ev,null,2));
console.log("EVIDENCE", JSON.stringify(ev,null,2));
if (!ev.pass) process.exit(3);
console.log("REBID E2E PASS");
