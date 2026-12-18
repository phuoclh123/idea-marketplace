// Worker: bids for auction range with a wallet pair. Args: start end roleA roleB
import fs from "fs"; import os from "os"; import path from "path";
import { createPublicClient, createWalletClient, http, formatEther } from "viem";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet as fheChain } from "@zama-fhe/sdk/chains";
const [start,end,roleA,roleB]=[Number(process.argv[2]),Number(process.argv[3]),process.argv[4],process.argv[5]];
const dep=JSON.parse(fs.readFileSync(new URL("../../deployment.json",import.meta.url),"utf8"));
const aucAbi=JSON.parse(fs.readFileSync(new URL("../../contracts/artifacts/contracts/ConfidentialAuction.sol/ConfidentialAuction.json",import.meta.url),"utf8")).abi;
const dir=path.join(os.homedir(),"workspace/testnet-airdrop/wallets");
function loadOrCreate(role){
  const f=path.join(dir,`idea-marketplace-${role}.json`);
  if(!fs.existsSync(f)){ const pk=generatePrivateKey(); const a=privateKeyToAccount(pk);
    fs.writeFileSync(f,JSON.stringify({role,address:a.address,privateKey:pk}),{mode:0o600}); console.log("created",role,a.address); }
  return privateKeyToAccount(JSON.parse(fs.readFileSync(f,"utf8")).privateKey);
}
const accounts={deployer:loadOrCreate("deployer"),[roleA]:loadOrCreate(roleA),[roleB]:loadOrCreate(roleB)};
const RPC="https://bsc-testnet-rpc.publicnode.com";
const pub=createPublicClient({chain:bscTestnet,transport:http(RPC,{timeout:20000})});
const wallet=r=>createWalletClient({account:accounts[r],chain:bscTestnet,transport:http(RPC)});
// fund new bidders from deployer if needed
for(const r of [roleA,roleB]){
  const bal=await pub.getBalance({address:accounts[r].address});
  console.log(r,accounts[r].address,formatEther(bal));
  if(bal<4000000000000000n){
    const h=await wallet("deployer").sendTransaction({to:accounts[r].address,value:6000000000000000n});
    await pub.waitForTransactionReceipt({hash:h,pollingInterval:1000}); console.log("funded",r,h);
  }
}
const out={range:[start,end],pair:[roleA,roleB],bids:{},gasWei:"0",txCount:0,errors:[]};
const outPath=new URL(`../../docs/scale-bids-${start}-${end}.json`,import.meta.url);
const save=()=>fs.writeFileSync(outPath,JSON.stringify(out,null,2));
const sdks={};
for(const role of [roleA,roleB]){ const chain={...fheChain,network:RPC};
  sdks[role]=new ZamaSDK(createConfig({chains:[chain],publicClient:pub,walletClient:wallet(role),relayers:{[chain.id]:node()}})); }
for(let aid=start;aid<=end;aid++){
  const winner=aid%2===0?roleA:roleB; out.bids[aid]={expectedWinner:winner};
  for(const role of [roleA,roleB]){
    if(await pub.readContract({address:dep.auction,abi:aucAbi,functionName:"hasBid",args:[BigInt(aid),accounts[role].address]})){
      out.bids[aid][role]="adopted"; save(); continue; }
    const cents=role===winner?20000n+BigInt(aid):10000n+BigInt(aid);
    let ok=false;
    for(let att=1;att<=3&&!ok;att++){
      try{
        const {encryptedValues,inputProof}=await sdks[role].encrypt({values:[{value:cents,type:"euint64"}],
          contractAddress:dep.auction,userAddress:accounts[role].address});
        const hash=await wallet(role).writeContract({address:dep.auction,abi:aucAbi,functionName:"placeBid",
          args:[BigInt(aid),encryptedValues[0],inputProof],value:10n**13n});
        const rc=await pub.waitForTransactionReceipt({hash,pollingInterval:1000});
        if(rc.status!=="success") throw new Error("reverted");
        out.bids[aid][role]=hash; out.gasWei=(BigInt(out.gasWei)+rc.gasUsed*rc.effectiveGasPrice).toString(); out.txCount++; ok=true;
      }catch(e){ console.log(`retry ${att} auction ${aid} ${role}: ${String(e.shortMessage||e.message).slice(0,160)}`);
        if(att===3) out.errors.push(`${aid} ${role}: ${String(e.message).slice(0,200)}`);
        await new Promise(r=>setTimeout(r,3000*att)); }
    }
    save();
  }
  console.log(`worker ${start}-${end} auction ${aid} done winner=${winner}`);
}
console.log("WORKER DONE",start,end,"tx",out.txCount,"gas",formatEther(BigInt(out.gasWei)),"errors",out.errors.length);
