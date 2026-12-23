// E2E: demo idea #6 unlock L1 (0.0001 tBNB) -> L2 (0.001 tBNB) via
// EscrowManager, accessLevel on-chain is what the page reveals from after
// F5. L3 buyFull is proven on a fresh throwaway listing (buying #6 full
// would mark the demo exclusive-sold). Team-run, BSC testnet only.
import { createPublicClient, createWalletClient, http, parseEther, keccak256, toHex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';
import fs from 'fs';
const REG='0xfb96018bf15b5ceedfa051022664fd5b5b40a4ae', ESC='0xcc46a1f442c035eebd9322de26088791c33f640f';
const rpc='https://bsc-testnet-rpc.publicnode.com';
const pub=createPublicClient({chain:bscTestnet,transport:http(rpc)});
const load=n=>privateKeyToAccount(JSON.parse(fs.readFileSync(`/home/hatch/workspace/testnet-airdrop/wallets/idea-marketplace-${n}.json`,'utf8')).privateKey);
const buyer=load('bidder3'), seller=load('deployer');
const w=a=>createWalletClient({account:a,chain:bscTestnet,transport:http(rpc)});
const regAbi=[
 {type:'function',name:'accessLevel',stateMutability:'view',inputs:[{type:'uint256'},{type:'address'}],outputs:[{type:'uint8'}]},
 {type:'function',name:'nextIdeaId',stateMutability:'view',inputs:[],outputs:[{type:'uint256'}]},
 {type:'function',name:'listingFee',stateMutability:'view',inputs:[],outputs:[{type:'uint256'}]},
 {type:'function',name:'listIdea',stateMutability:'payable',inputs:[{type:'bytes32'},{type:'bytes32'},{type:'string'},{type:'uint8'},{type:'uint256'},{type:'uint256'},{type:'uint256'}],outputs:[{type:'uint256'}]}];
const escAbi=[
 {type:'function',name:'unlockLevel',stateMutability:'payable',inputs:[{type:'uint256'},{type:'uint8'}],outputs:[]},
 {type:'function',name:'buyFull',stateMutability:'payable',inputs:[{type:'uint256'}],outputs:[]}];
const lvl=(id,a)=>pub.readContract({address:REG,abi:regAbi,functionName:'accessLevel',args:[id,a]});
const out={buyer:buyer.address,idea6:{before:Number(await lvl(6n,buyer.address))}};
for(const [level,price] of [[1,parseEther('0.0001')],[2,parseEther('0.001')]]){
  const hash=await w(buyer).writeContract({address:ESC,abi:escAbi,functionName:'unlockLevel',args:[6n,level],value:price});
  const r=await pub.waitForTransactionReceipt({hash});
  out.idea6[`l${level}Tx`]=hash; out.idea6[`l${level}Status`]=r.status;
  out.idea6[`levelAfterL${level}`]=Number(await lvl(6n,buyer.address));
  console.log('idea6 L'+level,hash,r.status,'accessLevel',out.idea6[`levelAfterL${level}`]);
}
// L3 on throwaway listing
const fee=await pub.readContract({address:REG,abi:regAbi,functionName:'listingFee'});
const newId=await pub.readContract({address:REG,abi:regAbi,functionName:'nextIdeaId'});
const listHash=await w(seller).writeContract({address:REG,abi:regAbi,functionName:'listIdea',
  args:[keccak256(toHex('instant-unlock-e2e')),keccak256(toHex('hook')),'demo://instant-unlock-e2e',0,parseEther('0.0001'),parseEther('0.001'),parseEther('0.001')],value:fee});
await pub.waitForTransactionReceipt({hash:listHash});
const buyHash=await w(buyer).writeContract({address:ESC,abi:escAbi,functionName:'buyFull',args:[newId],value:parseEther('0.001')});
const br=await pub.waitForTransactionReceipt({hash:buyHash});
out.l3={throwawayIdeaId:newId.toString(),listTx:listHash,buyFullTx:buyHash,status:br.status,levelAfter:Number(await lvl(newId,buyer.address))};
console.log('L3 throwaway',out.l3);
fs.writeFileSync(new URL('../../docs/instant-unlock-evidence.json',import.meta.url),JSON.stringify(out,null,2));
if(out.idea6.levelAfterL1!==1||out.idea6.levelAfterL2!==2||out.l3.levelAfter!==3) throw new Error('level mismatch');
console.log('PASS');
