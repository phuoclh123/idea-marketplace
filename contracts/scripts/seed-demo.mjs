// Seed DEMO listings (ids 2-6) on BSC testnet. Idempotent: skips if already seeded.
// Idea #1 (AI game) was listed during deploy E2E. Demo text lives in
// frontend/lib/demoIdeas.ts and is public demo content; on-chain we store only
// hash commitments + a clearly-labelled demo ciphertext URI.
// Keys read from ~/workspace/testnet-airdrop/wallets/ (600). No key printed.
import fs from "fs"; import os from "os"; import path from "path";
import { createPublicClient, createWalletClient, http, parseEther, keccak256, toBytes, formatEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";

const RPC = process.env.BSC_TESTNET_RPC_URL ?? "https://bsc-testnet-rpc.publicnode.com";
const deployment = JSON.parse(fs.readFileSync(new URL("../../deployment.json", import.meta.url), "utf8"));
const walletDir = path.join(os.homedir(), "workspace/testnet-airdrop/wallets");
const deployer = privateKeyToAccount(
  JSON.parse(fs.readFileSync(path.join(walletDir, "idea-marketplace-deployer.json"), "utf8")).privateKey);
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const wallet = createWalletClient({ account: deployer, chain: bscTestnet, transport: http(RPC) });
const artifact = JSON.parse(fs.readFileSync(
  new URL("../artifacts/contracts/IdeaRegistry.sol/IdeaRegistry.json", import.meta.url), "utf8"));

const SEED = [
  { slug: "cold-chain-proofs", category: 6, hook: "Seafood traceability that proves cold-chain integrity without exposing supplier margins." },
  { slug: "sealed-dao-payroll", category: 7, hook: "Confidential payroll for DAOs: salaries stay sealed, totals stay auditable." },
  { slug: "sealed-exams", category: 9, hook: "Exam questions sealed until the bell: leak-proof tests with public fairness proofs." },
  { slug: "sealed-premieres", category: 8, hook: "Sell the ending before you film it: fans bid sealed for unreleased creator content." },
  { slug: "quiet-hours", category: 14, hook: "Rent unused rooftop silence: a marketplace for quiet hours in dense cities." },
];

const nextId = await pub.readContract({ address: deployment.registry, abi: artifact.abi, functionName: "nextIdeaId" });
console.log(`nextIdeaId=${nextId} deployer balance=${formatEther(await pub.getBalance({ address: deployer.address }))} tBNB`);
if (nextId >= 7n) { console.log("Already seeded (ids 1-6 exist). Nothing to do."); process.exit(0); }
if (nextId !== 2n) { console.error(`Unexpected nextIdeaId=${nextId}; refusing to seed out of order.`); process.exit(2); }

const fee = await pub.readContract({ address: deployment.registry, abi: artifact.abi, functionName: "listingFee" });
for (const s of SEED) {
  const contentHash = keccak256(toBytes(`DEMO idea document: ${s.slug} (public demo content, see frontend/lib/demoIdeas.ts)`));
  const hookHash = keccak256(toBytes(s.hook));
  const hash = await wallet.writeContract({
    address: deployment.registry, abi: artifact.abi, functionName: "listIdea",
    args: [contentHash, hookHash, `demo://seed/${s.slug}`, s.category,
      parseEther("0.001"), parseEther("0.01"), parseEther("0.5")],
    value: fee,
  });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  console.log(`seed ${s.slug} category=${s.category} tx ${hash} status ${receipt.status}`);
}
console.log(`Done. nextIdeaId=${await pub.readContract({ address: deployment.registry, abi: artifact.abi, functionName: "nextIdeaId" })}`);
