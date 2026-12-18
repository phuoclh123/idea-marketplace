// Deploy IdeaRegistry/EscrowManager/ConfidentialAuction to BSC testnet (97)
// and run Test A-C end-to-end with assistant-managed testnet wallets.
// Keys are read from ~/workspace/testnet-airdrop/wallets/idea-marketplace-*.json
// (600). No key is printed. Requires tBNB faucet balance on deployer.
import fs from "fs"; import os from "os"; import path from "path";
import { createPublicClient, createWalletClient, http, parseEther, keccak256, toBytes, formatEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";

const RPC = process.env.BSC_TESTNET_RPC_URL ?? "https://bsc-testnet-dataseed.bnbchain.org";
const walletDir = path.join(os.homedir(), "workspace/testnet-airdrop/wallets");
const load = (role) => {
  const d = JSON.parse(fs.readFileSync(path.join(walletDir, `idea-marketplace-${role}.json`), "utf8"));
  return privateKeyToAccount(d.privateKey);
};
const deployer = load("deployer"), bidder1 = load("bidder1"), bidder2 = load("bidder2");
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const wallet = (account) => createWalletClient({ account, chain: bscTestnet, transport: http(RPC) });

const artifact = (name) => JSON.parse(fs.readFileSync(
  new URL(`../artifacts/contracts/${name}.sol/${name}.json`, import.meta.url), "utf8"));

async function deploy(name, args) {
  const a = artifact(name);
  const hash = await wallet(deployer).deployContract({ abi: a.abi, bytecode: a.bytecode, args });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  console.log(`${name}: ${receipt.contractAddress} tx ${hash}`);
  return { address: receipt.contractAddress, abi: a.abi, tx: hash };
}
async function write(account, address, abi, functionName, args, value) {
  const hash = await wallet(account).writeContract({ address, abi, functionName, args, value });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  console.log(`${functionName}: tx ${hash} status ${receipt.status}`);
  return hash;
}

const balance = await pub.getBalance({ address: deployer.address });
console.log(`Deployer ${deployer.address} balance ${formatEther(balance)} tBNB`);
if (balance === 0n) {
  console.error("BLOCKED: deployer has 0 tBNB. Claim faucet first (official faucet needs 0.002 BNB mainnet; QuickNode needs browser captcha).");
  process.exit(2);
}

// Rebalance: earlier run over-funded bidder1; return excess to deployer
for (const b of [bidder1, bidder2]) {
  const bal = await pub.getBalance({ address: b.address });
  if (bal > parseEther("0.035")) {
    const hash = await wallet(b).sendTransaction({ to: deployer.address, value: bal - parseEther("0.03") });
    await pub.waitForTransactionReceipt({ hash });
    console.log(`Rebalanced ${b.address} -> deployer tx ${hash}`);
  }
}
// Fund bidders for collateral/unlock if needed (small amounts, total budget ~0.1 tBNB)
for (const b of [bidder1, bidder2]) {
  const bal = await pub.getBalance({ address: b.address });
  if (bal < parseEther("0.025")) {
    const hash = await wallet(deployer).sendTransaction({ to: b.address, value: parseEther("0.03") });
    await pub.waitForTransactionReceipt({ hash });
    console.log(`Funded ${b.address} 0.03 tBNB tx ${hash}`);
  }
}
console.log(`Deployer balance after funding ${formatEther(await pub.getBalance({ address: deployer.address }))} tBNB`);

const LISTING_FEE = parseEther("0.001");
const registry = await deploy("IdeaRegistry", [deployer.address, LISTING_FEE]);
const escrow = await deploy("EscrowManager", [registry.address, deployer.address]);
await write(deployer, registry.address, registry.abi, "setEscrowManager", [escrow.address]);
const auction = await deploy("ConfidentialAuction", [registry.address, escrow.address]);

const deployment = { chainId: 97, registry: registry.address, escrow: escrow.address, auction: auction.address,
  deployTxs: { registry: registry.tx, escrow: escrow.tx, auction: auction.tx }, deployer: deployer.address };
fs.writeFileSync(new URL("../../deployment.json", import.meta.url), JSON.stringify(deployment, null, 2));
console.log("deployment.json written");

// Test A: list idea (hash commitment only)
const contentHash = keccak256(toBytes("AI game idea full document v1 (demo)"));
const hookHash = keccak256(toBytes("AI boss learns player habits between sessions"));
await write(deployer, registry.address, registry.abi, "listIdea",
  [contentHash, hookHash, "local-vault://demo-ciphertext", 2, parseEther("0.001"), parseEther("0.01"), parseEther("0.5")], LISTING_FEE);

// Test B: bidder1 unlocks Level 1 + 2
await write(bidder1, escrow.address, escrow.abi, "unlockLevel", [1n, 1], parseEther("0.001"));
await write(bidder1, escrow.address, escrow.abi, "unlockLevel", [1n, 2], parseEther("0.01"));
const level = await pub.readContract({ address: registry.address, abi: registry.abi, functionName: "accessLevel", args: [1n, bidder1.address] });
console.log(`Test B accessLevel bidder1 = ${level} (expect 2)`);

// Test C: confidential auction — create; bids need @zama-fhe/sdk encryption (see scripts/place-bids.mjs)
await write(deployer, auction.address, auction.abi, "createAuction", [1n, 3600n, parseEther("0.01"), 100000n]);
console.log("Auction 1 created (reserve $1,000, collateral 0.01 tBNB, 1h). Next: node scripts/place-bids.mjs");
