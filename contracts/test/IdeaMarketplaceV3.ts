import { expect } from "chai";
import { network } from "hardhat";

const { ethers, fhevm } = await network.connect();

// cUSDC base units (6 decimals). Tier prices are cumulative totals (v2 parity).
const L1 = 1_000_000n; // 1 cUSDC
const L2 = 10_000_000n; // 10 cUSDC
const FULL = 50_000_000n; // 50 cUSDC
const FEE_BPS = 500; // 5%
const HOLDBACK_BPS = 2000; // 20% of seller gross
const REVEAL_WINDOW = 3600;
const HOLDBACK_WINDOW = 7 * 24 * 3600;
const DISPUTE_WINDOW = 3 * 24 * 3600;
const ZERO_HANDLE = "0x" + "00".repeat(32);

// Deterministic per-level AES-256 keys (test only): 32 bytes each.
const KEYS = [1, 2, 3].map((level) =>
  ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes(`v3-test-aes-key-level-${level}`))),
);
function keyChunks(key: Uint8Array): bigint[] {
  const chunks: bigint[] = [];
  for (let i = 0; i < 4; i++) {
    chunks.push(BigInt(ethers.hexlify(key.subarray(i * 8, i * 8 + 8))));
  }
  return chunks;
}
function chunksToKey(chunks: bigint[]): string {
  return ethers.hexlify(ethers.concat(chunks.map((c) => ethers.toBeHex(c, 8))));
}

async function deployAll() {
  const [platform, seller, buyerA, buyerB] = await ethers.getSigners();
  const token = await ethers.deployContract("MockCUSDcV3");
  const market = await ethers.deployContract("IdeaMarketplaceV3", [
    await token.getAddress(),
    platform.address,
    FEE_BPS,
    HOLDBACK_BPS,
    REVEAL_WINDOW,
    HOLDBACK_WINDOW,
    DISPUTE_WINDOW,
  ]);
  return { platform, seller, buyerA, buyerB, token, market };
}

async function listIdea(market: any, seller: any) {
  const marketAddress = await market.getAddress();
  const allChunks = KEYS.flatMap(keyChunks);
  const enc = await fhevm.client.encryptValues({
    values: allChunks.map((value) => ({ type: "euint64", value })),
    contractAddress: marketAddress,
    userAddress: seller.address,
  });
  const contentHash = ethers.keccak256(ethers.toUtf8Bytes("full idea document v3"));
  const hookHash = ethers.keccak256(ethers.toUtf8Bytes("safe public hook v3"));
  const commitments = KEYS.map((k) => ethers.keccak256(k));
  const tx = await market
    .connect(seller)
    .listIdea(contentHash, hookHash, "ipfs://ciphertext-v3", 2, [L1, L2, FULL], commitments, enc.encryptedValues, enc.inputProof);
  await tx.wait();
  return 1n;
}

async function balanceOf(token: any, account: string): Promise<bigint> {
  const handle = await token.confidentialBalanceOf(account);
  if (handle === ZERO_HANDLE) return 0n;
  return fhevm.helpers.decryptUint64({
    euint64: handle,
    contractAddress: await token.getAddress(),
    userAddress: account,
  });
}

async function setOperator(token: any, buyer: any, market: any, seconds = 3600) {
  const now = (await ethers.provider.getBlock("latest"))!.timestamp;
  await token.connect(buyer).setOperator(await market.getAddress(), now + seconds);
}

async function openUnlock(market: any, buyer: any, ideaId: bigint, level: number, amount: bigint) {
  const enc = await fhevm.helpers.encryptUint64({
    value: amount,
    contractAddress: await market.getAddress(),
    userAddress: buyer.address,
  });
  const tx = await market.connect(buyer).openUnlock(ideaId, level, enc.externalEuint64, enc.inputProof);
  await tx.wait();
  return (await market.nextEscrowId()) - 1n;
}

async function finalize(market: any, escrowId: bigint) {
  const escrow = await market.getEscrow(escrowId);
  const reveal = await fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: escrow[11] });
  const { abiEncodedCleartexts, decryptionProof } = reveal.checkSignaturesArgs;
  const tx = await market.finalizeUnlock(escrowId, abiEncodedCleartexts, decryptionProof);
  await tx.wait();
  return reveal.clearValue;
}

async function decryptKey(market: any, ideaId: bigint, level: number, user: any): Promise<string> {
  const chunks: bigint[] = [];
  for (let i = 0; i < 4; i++) {
    chunks.push(
      await fhevm.helpers.decryptUint64({
        euint64: await market.keyChunk(ideaId, level, i),
        contractAddress: await market.getAddress(),
        userAddress: user.address,
      }),
    );
  }
  return chunksToKey(chunks);
}

async function expectDecryptFails(p: Promise<unknown>) {
  let failed = false;
  try {
    await p;
  } catch {
    failed = true;
  }
  expect(failed, "decrypt should have been ACL-denied").to.eq(true);
}

async function increaseTime(seconds: number) {
  await ethers.provider.send("evm_increaseTime", [seconds]);
  await ethers.provider.send("evm_mine", []);
}

describe("IdeaMarketplaceV3 (cUSDC ERC-7984 escrow + FHE key shares)", function () {
  it("lists with key shares escrowed under FHE: seller can decrypt, buyer cannot before paying", async function () {
    const { seller, buyerA, market } = await deployAll();
    const id = await listIdea(market, seller);
    const idea = await market.getIdea(id);
    expect(idea.creator).to.eq(seller.address);
    expect(idea.prices[1]).to.eq(L2);
    expect(idea.keyCommitments[2]).to.eq(ethers.keccak256(KEYS[2]));
    expect(await decryptKey(market, id, 3, seller)).to.eq(ethers.hexlify(KEYS[2]));
    await expectDecryptFails(decryptKey(market, id, 1, buyerA));
    expect(await market.accessLevel(id, buyerA.address)).to.eq(0n);
  });

  it("happy path L2: excess refunded, 95/5 split, 20% holdback, ACL key grant up to tier, holdback release", async function () {
    const { platform, seller, buyerA, token, market } = await deployAll();
    const id = await listIdea(market, seller);
    await token.mintForTest(buyerA.address, 100_000_000n); // 100 cUSDC shielded
    await setOperator(token, buyerA, market);

    // Pay 12 for a 10 cUSDC tier: 2 excess must come back at finalize.
    const escrowId = await openUnlock(market, buyerA, id, 2, 12_000_000n);
    expect(await balanceOf(token, buyerA.address)).to.eq(88_000_000n);
    // Duplicate pending escrow for same buyer/idea/level is blocked.
    const encAgain = await fhevm.helpers.encryptUint64({
      value: L2,
      contractAddress: await market.getAddress(),
      userAddress: buyerA.address,
    });
    await expect(
      market.connect(buyerA).openUnlock(id, 2, encAgain.externalEuint64, encAgain.inputProof),
    ).to.be.revertedWithCustomError(market, "PendingExists");

    expect(await finalize(market, escrowId)).to.eq(true);
    const escrow = await market.getEscrow(escrowId);
    expect(escrow[6]).to.eq(2n); // state Holdback
    expect(escrow[5]).to.eq(1_900_000n); // holdback 20% of 9.5
    expect(await market.accessLevel(id, buyerA.address)).to.eq(2n);
    expect(await balanceOf(token, buyerA.address)).to.eq(90_000_000n); // 100 - 10
    expect(await balanceOf(token, seller.address)).to.eq(7_600_000n); // 9.5 - 1.9 holdback
    expect(await balanceOf(token, platform.address)).to.eq(500_000n); // 5% fee

    // Buyer now decrypts L1+L2 keys (cumulative tier), still not L3.
    expect(await decryptKey(market, id, 1, buyerA)).to.eq(ethers.hexlify(KEYS[0]));
    expect(await decryptKey(market, id, 2, buyerA)).to.eq(ethers.hexlify(KEYS[1]));
    await expectDecryptFails(decryptKey(market, id, 3, buyerA));

    // Holdback cannot release early; after window anyone releases it.
    await expect(market.releaseHoldback(escrowId)).to.be.revertedWithCustomError(market, "HoldbackNotReady");
    await increaseTime(HOLDBACK_WINDOW + 1);
    await market.releaseHoldback(escrowId);
    expect((await market.getEscrow(escrowId))[6]).to.eq(4n); // Completed
    expect(await balanceOf(token, seller.address)).to.eq(9_500_000n);
  });

  it("short payment caps silently, paid-enough=false, finalize refunds in full with no access/key", async function () {
    const { seller, buyerA, token, market } = await deployAll();
    const id = await listIdea(market, seller);
    await token.mintForTest(buyerA.address, 5_000_000n); // only 5 cUSDC
    await setOperator(token, buyerA, market);
    const escrowId = await openUnlock(market, buyerA, id, 2, L2); // asks 10, pulls 5
    expect(await balanceOf(token, buyerA.address)).to.eq(0n);
    expect(await finalize(market, escrowId)).to.eq(false);
    expect((await market.getEscrow(escrowId))[6]).to.eq(5n); // Refunded
    expect(await balanceOf(token, buyerA.address)).to.eq(5_000_000n);
    expect(await market.accessLevel(id, buyerA.address)).to.eq(0n);
    await expectDecryptFails(decryptKey(market, id, 2, buyerA));
  });

  it("reveal timeout: finalize after deadline reverts, anyone refunds buyer in full", async function () {
    const { seller, buyerA, token, market } = await deployAll();
    const id = await listIdea(market, seller);
    await token.mintForTest(buyerA.address, 20_000_000n);
    await setOperator(token, buyerA, market);
    const escrowId = await openUnlock(market, buyerA, id, 1, L1);
    await expect(market.refundOnRevealTimeout(escrowId)).to.be.revertedWithCustomError(market, "RevealWindowOpen");
    await increaseTime(REVEAL_WINDOW + 1);
    const escrow = await market.getEscrow(escrowId);
    const reveal = await fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: escrow[11] });
    await expect(
      market.finalizeUnlock(escrowId, reveal.checkSignaturesArgs.abiEncodedCleartexts, reveal.checkSignaturesArgs.decryptionProof),
    ).to.be.revertedWithCustomError(market, "RevealWindowExpired");
    await market.refundOnRevealTimeout(escrowId);
    expect((await market.getEscrow(escrowId))[6]).to.eq(5n); // Refunded
    expect(await balanceOf(token, buyerA.address)).to.eq(20_000_000n);
    expect(await market.accessLevel(id, buyerA.address)).to.eq(0n);
  });

  it("dispute freezes holdback; platform resolution refunds it to buyer", async function () {
    const { platform, seller, buyerA, token, market } = await deployAll();
    const id = await listIdea(market, seller);
    await token.mintForTest(buyerA.address, 20_000_000n);
    await setOperator(token, buyerA, market);
    const escrowId = await openUnlock(market, buyerA, id, 2, L2);
    await finalize(market, escrowId);
    await expect(market.connect(seller).disputeHoldback(escrowId)).to.be.revertedWithCustomError(market, "NotBuyer");
    await market.connect(buyerA).disputeHoldback(escrowId);
    expect((await market.getEscrow(escrowId))[6]).to.eq(3n); // Disputed
    await increaseTime(HOLDBACK_WINDOW + 1);
    await expect(market.releaseHoldback(escrowId)).to.be.revertedWithCustomError(market, "BadState");
    await market.connect(platform).resolveDispute(escrowId, true);
    expect((await market.getEscrow(escrowId))[6]).to.eq(6n); // DisputeRefunded
    expect(await balanceOf(token, buyerA.address)).to.eq(20_000_000n - L2 + 1_900_000n);
    expect(await balanceOf(token, seller.address)).to.eq(7_600_000n); // immediate share kept
  });

  it("dispute timeout defaults holdback back to buyer if platform never resolves", async function () {
    const { seller, buyerA, token, market } = await deployAll();
    const id = await listIdea(market, seller);
    await token.mintForTest(buyerA.address, 20_000_000n);
    await setOperator(token, buyerA, market);
    const escrowId = await openUnlock(market, buyerA, id, 1, L1);
    await finalize(market, escrowId); // holdback 20% of 0.95 = 0.19
    await market.connect(buyerA).disputeHoldback(escrowId);
    await expect(market.claimDisputeTimeout(escrowId)).to.be.revertedWithCustomError(market, "DisputeWindowOpen");
    await increaseTime(DISPUTE_WINDOW + 1);
    await market.claimDisputeTimeout(escrowId);
    expect((await market.getEscrow(escrowId))[6]).to.eq(6n); // DisputeRefunded
    expect(await balanceOf(token, buyerA.address)).to.eq(20_000_000n - L1 + 190_000n);
  });

  it("requires operator grant; L3 exclusive race refunds the losing pending escrow in full", async function () {
    const { seller, buyerA, buyerB, token, market } = await deployAll();
    const id = await listIdea(market, seller);
    await token.mintForTest(buyerA.address, 100_000_000n);
    await token.mintForTest(buyerB.address, 100_000_000n);
    // No setOperator yet.
    const enc = await fhevm.helpers.encryptUint64({
      value: FULL,
      contractAddress: await market.getAddress(),
      userAddress: buyerA.address,
    });
    await expect(
      market.connect(buyerA).openUnlock(id, 3, enc.externalEuint64, enc.inputProof),
    ).to.be.revertedWithCustomError(market, "NotOperator");

    await setOperator(token, buyerA, market);
    await setOperator(token, buyerB, market);
    const escrowA = await openUnlock(market, buyerA, id, 3, FULL);
    const escrowB = await openUnlock(market, buyerB, id, 3, FULL);
    expect(await finalize(market, escrowA)).to.eq(true);
    const idea = await market.getIdea(id);
    expect(idea.soldExclusive).to.eq(true);
    expect(idea.active).to.eq(false);
    expect(await decryptKey(market, id, 3, buyerA)).to.eq(ethers.hexlify(KEYS[2]));
    // Second L3 finalize: paid enough, but exclusive already gone -> full refund.
    expect(await finalize(market, escrowB)).to.eq(true);
    expect((await market.getEscrow(escrowB))[6]).to.eq(5n); // Refunded
    expect(await balanceOf(token, buyerB.address)).to.eq(100_000_000n);
    expect(await market.accessLevel(id, buyerB.address)).to.eq(0n);
    await expectDecryptFails(decryptKey(market, id, 3, buyerB));
  });

  it("mock token: operator expiry and direct confidentialTransferFrom guard", async function () {
    const { seller, buyerA, buyerB, token } = await deployAll();
    await token.mintForTest(buyerA.address, 10_000_000n);
    const enc = await fhevm.helpers.encryptUint64({
      value: 3_000_000n,
      contractAddress: await token.getAddress(),
      userAddress: buyerA.address,
    });
    // buyerB is not an operator for buyerA.
    await expect(
      token.connect(buyerB)["confidentialTransferFrom(address,address,bytes32,bytes)"](
        buyerA.address, seller.address, enc.externalEuint64, enc.inputProof,
      ),
    ).to.be.revertedWithCustomError(token, "UnauthorizedSpender");
    const now = (await ethers.provider.getBlock("latest"))!.timestamp;
    await token.connect(buyerA).setOperator(buyerB.address, now + 60);
    expect(await token.isOperator(buyerA.address, buyerB.address)).to.eq(true);
    await increaseTime(61);
    expect(await token.isOperator(buyerA.address, buyerB.address)).to.eq(false);
  });
});
