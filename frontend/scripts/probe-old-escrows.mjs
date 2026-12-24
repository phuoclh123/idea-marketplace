import fs from "fs"; import os from "os"; import path from "path";
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk"; import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem"; import { bscTestnet as fhe } from "@zama-fhe/sdk/chains";
const RPC="https://bsc-testnet-dataseed.bnbchain.org"; const V3="0x3eb281bcf19952e0ac1a1cc3449c1610b73b6709";
const acct=privateKeyToAccount(JSON.parse(fs.readFileSync(path.join(os.homedir(),"workspace/testnet-airdrop/wallets/idea-marketplace-bidder1.json"),"utf8")).privateKey);
const pub=createPublicClient({chain:bscTestnet,transport:http(RPC)});
const wal=createWalletClient({account:acct,chain:bscTestnet,transport:http(RPC)});
const chain={...fhe,network:RPC};
const sdk=new ZamaSDK(createConfig({chains:[chain],publicClient:pub,walletClient:wal,relayers:{[chain.id]:node()}}));
const abi=[{type:"function",name:"getEscrow",stateMutability:"view",inputs:[{type:"uint256"}],outputs:[{type:"address"},{type:"address"},{type:"uint256"},{type:"uint8"},{type:"uint64"},{type:"uint64"},{type:"uint8"},{type:"uint64"},{type:"uint64"},{type:"uint64"},{type:"bytes32"},{type:"bytes32"}]}];
for (const id of [5n,6n,7n,8n]) {
  const esc=await pub.readContract({address:V3,abi,functionName:"getEscrow",args:[id]});
  console.log("escrow",id.toString(),"idea",esc[2].toString(),"state",esc[6],"deadline",new Date(Number(esc[7])*1000).toISOString());
  const t=Date.now();
  try { const r=await sdk.decryption.decryptPublicValues([esc[11]]); console.log(" decrypt ok",Date.now()-t,"ms",r.clearValues[esc[11]]); }
  catch(e){ console.log(" decrypt fail",Date.now()-t,"ms",String(e.message||e).slice(0,140)); }
}
process.exit(0);
