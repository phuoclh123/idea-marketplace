// Decisive relayer diagnosis: ACL on BSC vs relayer decrypt, old vs new handles.
import fs from "fs"; import os from "os"; import path from "path";
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk"; import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem"; import { bscTestnet as fhe } from "@zama-fhe/sdk/chains";
const RPC = "https://bsc-testnet-dataseed.bnbchain.org";
const V3 = "0x3eb281bcf19952e0ac1a1cc3449c1610b73b6709";
const ACL = fhe.aclContractAddress;
const acct = privateKeyToAccount(JSON.parse(fs.readFileSync(path.join(os.homedir(), "workspace/testnet-airdrop/wallets/idea-marketplace-bidder2.json"), "utf8")).privateKey);
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const wal = createWalletClient({ account: acct, chain: bscTestnet, transport: http(RPC) });
const chain = { ...fhe, network: RPC };
const sdk = new ZamaSDK(createConfig({ chains: [chain], publicClient: pub, walletClient: wal, relayers: { [chain.id]: node() } }));
const escAbi = [{ type: "function", name: "getEscrow", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "address" }, { type: "address" }, { type: "uint256" }, { type: "uint8" }, { type: "uint64" }, { type: "uint64" }, { type: "uint8" }, { type: "uint64" }, { type: "uint64" }, { type: "uint64" }, { type: "bytes32" }, { type: "bytes32" }] }];
const aclAbi = [{ type: "function", name: "isAllowedForDecryption", stateMutability: "view", inputs: [{ type: "bytes32" }], outputs: [{ type: "bool" }] }];
console.log("block", (await pub.getBlockNumber()).toString(), "acl", ACL, "relayer", fhe.relayerUrl, "gatewayChainId", fhe.gatewayChainId);
for (const id of [2n, 3n, 5n, 6n, 8n]) {
  const esc = await pub.readContract({ address: V3, abi: escAbi, functionName: "getEscrow", args: [id] });
  const handle = esc[11];
  let allowed = "err";
  try { allowed = await pub.readContract({ address: ACL, abi: aclAbi, functionName: "isAllowedForDecryption", args: [handle] }); } catch (e) { allowed = "err:" + String(e.message || e).slice(0, 120); }
  console.log(`escrow ${id} state=${esc[6]} handle=${handle} aclAllowedForDecryption=${allowed}`);
}
// decrypt: one old (escrow2, finalized 23/12) + newest escrow8
for (const id of [2n, 8n]) {
  const esc = await pub.readContract({ address: V3, abi: escAbi, functionName: "getEscrow", args: [id] });
  const t = Date.now();
  try { const r = await sdk.decryption.decryptPublicValues([esc[11]]); console.log(`decrypt escrow ${id} OK ${Date.now() - t}ms clear=${r.clearValues[esc[11]]}`); }
  catch (e) { console.log(`decrypt escrow ${id} FAIL ${Date.now() - t}ms ${String(e.message || e).slice(0, 300)}`); }
}
process.exit(0);
