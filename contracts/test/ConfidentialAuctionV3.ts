import { expect } from "chai";
import { network } from "hardhat";

const { ethers, fhevm } = await network.connect();

// cUSDC base units (6 decimals)
const RESERVE = 10_000_000n; // 10 cUSDC
const COLLATERAL = 2_000_000n; // 2 cUSDC per bidder
const ZERO_HANDLE = "0x" + "00".repeat(32);
const KEYS = [1, 2, 3].map((level) =>
  ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes(`auction-v3-aes-key-level-${level}`))),
);
function keyChunks(key: Uint8Array): bigint[] {
  const chunks: bigint[] = [];
  for (let i = 0; i < 4; i++) chunks.push(BigInt(ethers.hexlify(key.subarray(i * 8, i * 8 + 8))));
  return chunks;
}

async function deployAll() {
  const [platform, seller, bidderA, bidderB, bidderC] = await ethers.getSigners();
  const token = await ethers.deployContract("MockCUSDcV3");
  const auction = await ethers.deployContract("ConfidentialAuctionV3", [
    await token.getAddress(), platform.address, 500, 2000, 3600, 3600, 7 * 24 * 3600, 3 * 24 * 3600,
  ]);
  return { platform, seller, bidderA, bidderB, bidderC, token, auction };
}

async function createAuction(auction: any, seller: any, duration = 600) {
  const enc = await fhevm.client.encryptValues({
    values: KEYS.flatMap(keyChunks).map((value) => ({ type: "euint64", value })),
    contractAddress: await auction.getAddress(),
    userAddress: seller.address,
  });
  const tx = await auction.connect(seller).createAuction(
    ethers.keccak256(ethers.toUtf8Bytes("auction v3 document")),
    ethers.keccak256(ethers.toUtf8Bytes("auction v3 hook")),
    "ipfs://auction-v3-ciphertext", 2, duration, RESERVE, COLLATERAL,
    KEYS.map((k) => ethers.keccak256(k)), enc.encryptedValues, enc.inputProof,
  );
  await tx.wait();
  return 1n;
}

async function balanceOf(token: any, account: string): Promise<bigint> {
  const handle = await token.confidentialBalanceOf(account);
  if (handle === ZERO_HANDLE) return 0n;
  return fhevm.helpers.decryptUint64({
    euint64: handle, contractAddress: await token.getAddress(), userAddress: account,
  });
}

async function fundAndApprove(token: any, auction: any, bidder: any, amount: bigint) {
  await token.mintForTest(bidder.address, amount);
  const now = (await ethers.provider.getBlock("latest"))!.timestamp;
  await token.connect(bidder).setOperator(await auction.getAddress(), now + 7200);
}

async function placeBid(auction: any, bidder: any, id: bigint, bid: bigint, collateral = COLLATERAL) {
  const enc = await fhevm.client.encryptValues({
    values: [{ type: "euint64", value: bid }, { type: "euint64", value: collateral }],
    contractAddress: await auction.getAddress(),
    userAddress: bidder.address,
  });
  const tx = await auction.connect(bidder).placeBid(id, enc.encryptedValues[0], enc.encryptedValues[1], enc.inputProof);
  return tx.wait();
}

async function increaseTime(seconds: number) {
  await ethers.provider.send("evm_increaseTime", [seconds]);
  await ethers.provider.send("evm_mine", []);
}

async function closeAndReveal(auction: any, id: bigint) {
  await (await auction.closeAuction(id)).wait();
  const handles = await auction.revealHandles(id);
  const reveal = await fhevm.client.decryptPublicValuesWithSignatures({
    encryptedValues: [handles[0], handles[1]],
  });
  const { abiEncodedCleartexts, decryptionProof } = reveal.checkSignaturesArgs;
  await (await auction.revealClose(id, abiEncodedCleartexts, decryptionProof)).wait();
  return reveal;
}

async function settleAndFinalize(auction: any, winner: any, id: bigint, pay: bigint) {
  const enc = await fhevm.helpers.encryptUint64({
    value: pay, contractAddress: await auction.getAddress(), userAddress: winner.address,
  });
  await (await auction.connect(winner).settle(id, enc.externalEuint64, enc.inputProof)).wait();
  const handles = await auction.revealHandles(id);
  const reveal = await fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: handles[2] });
  const { abiEncodedCleartexts, decryptionProof } = reveal.checkSignaturesArgs;
  await (await auction.finalizeSettlement(id, abiEncodedCleartexts, decryptionProof)).wait();
  return reveal.clearValue;
}

async function decryptKey(auction: any, id: bigint, level: number, user: any): Promise<string> {
  const chunks: bigint[] = [];
  for (let i = 0; i < 4; i++) {
    chunks.push(await fhevm.helpers.decryptUint64({
      euint64: await auction.keyChunk(id, level, i),
      contractAddress: await auction.getAddress(), userAddress: user.address,
    }));
  }
  return ethers.hexlify(ethers.concat(chunks.map((c) => ethers.toBeHex(c, 8))));
}

describe("ConfidentialAuctionV3 (sealed bids + cUSDC collateral/settlement)", function () {
  it("happy path: 3 sealed bids, winner settles in cUSDC, winning amount never revealed, keys ACL-granted, collateral refunded", async function () {
    const { platform, seller, bidderA, bidderB, bidderC, token, auction } = await deployAll();
    const id = await createAuction(auction, seller);
    for (const b of [bidderA, bidderB, bidderC]) await fundAndApprove(token, auction, b, 100_000_000n);
    await placeBid(auction, bidderA, id, 20_000_000n); // 20
    await placeBid(auction, bidderB, id, 35_000_000n); // 35 winner
    await placeBid(auction, bidderC, id, 28_000_000n); // 28
    for (const b of [bidderA, bidderB, bidderC]) {
      expect(await balanceOf(token, b.address)).to.eq(98_000_000n); // collateral pulled
    }
    await increaseTime(601);
    await closeAndReveal(auction, id);
    const a = await auction.getAuction(id);
    expect(a.winner).to.eq(bidderB.address);
    expect(a.state).to.eq(3n); // AwaitingSettlement

    // Winner overpays 40 for a sealed 35 winning bid: 5 excess refunded,
    // fee 5% of 35 = 1.75, seller gross 33.25, holdback 20% = 6.65,
    // seller immediate 26.60. None of these amounts is revealed on-chain.
    expect(await settleAndFinalize(auction, bidderB, id, 40_000_000n)).to.eq(true);
    expect((await auction.getAuction(id)).state).to.eq(5n); // Holdback
    expect(await balanceOf(token, bidderB.address)).to.eq(63_000_000n); // 98 - 35
    expect(await balanceOf(token, seller.address)).to.eq(26_600_000n);
    expect(await balanceOf(token, platform.address)).to.eq(1_750_000n);
    expect(await auction.accessLevel(id, bidderB.address)).to.eq(3n);
    expect(await decryptKey(auction, id, 3, bidderB)).to.eq(ethers.hexlify(KEYS[2]));

    // Losers + winner reclaim exact collateral.
    for (const b of [bidderA, bidderB, bidderC]) await (await auction.connect(b).refundCollateral(id)).wait();
    expect(await balanceOf(token, bidderA.address)).to.eq(100_000_000n);
    expect(await balanceOf(token, bidderC.address)).to.eq(100_000_000n);
    expect(await balanceOf(token, bidderB.address)).to.eq(65_000_000n);

    // Holdback releases to seller after the window.
    await increaseTime(7 * 24 * 3600 + 1);
    await (await auction.releaseHoldback(id)).wait();
    expect((await auction.getAuction(id)).state).to.eq(7n); // Completed
    expect(await balanceOf(token, seller.address)).to.eq(33_250_000n);
  });

  it("under-collateralised whale bid cannot win or grief", async function () {
    const { seller, bidderA, bidderB, token, auction } = await deployAll();
    const id = await createAuction(auction, seller);
    await fundAndApprove(token, auction, bidderA, 100_000_000n);
    await fundAndApprove(token, auction, bidderB, 1_000_000n); // only 1 cUSDC, collateral is 2
    await placeBid(auction, bidderA, id, 15_000_000n);
    await placeBid(auction, bidderB, id, 900_000_000n); // fake whale, collateral caps at 1
    await increaseTime(601);
    await closeAndReveal(auction, id);
    expect((await auction.getAuction(id)).winner).to.eq(bidderA.address);
    expect(await settleAndFinalize(auction, bidderA, id, 15_000_000n)).to.eq(true);
    // Whale reclaims exactly what was pulled (1 cUSDC).
    await (await auction.connect(bidderB).refundCollateral(id)).wait();
    expect(await balanceOf(token, bidderB.address)).to.eq(1_000_000n);
  });

  it("below reserve: no winner, collateral refundable in full", async function () {
    const { seller, bidderA, token, auction } = await deployAll();
    const id = await createAuction(auction, seller);
    await fundAndApprove(token, auction, bidderA, 100_000_000n);
    await placeBid(auction, bidderA, id, 5_000_000n); // reserve 10
    await increaseTime(601);
    await closeAndReveal(auction, id);
    const a = await auction.getAuction(id);
    expect(a.state).to.eq(8n); // BelowReserve
    expect(a.winner).to.eq(ethers.ZeroAddress);
    await (await auction.connect(bidderA).refundCollateral(id)).wait();
    expect(await balanceOf(token, bidderA.address)).to.eq(100_000_000n);
  });

  it("short settlement payment refunds in full, winner can retry and succeed", async function () {
    const { seller, bidderA, token, auction } = await deployAll();
    const id = await createAuction(auction, seller);
    await fundAndApprove(token, auction, bidderA, 100_000_000n);
    await placeBid(auction, bidderA, id, 20_000_000n);
    await increaseTime(601);
    await closeAndReveal(auction, id);
    expect(await settleAndFinalize(auction, bidderA, id, 12_000_000n)).to.eq(false);
    expect((await auction.getAuction(id)).state).to.eq(3n); // back to AwaitingSettlement
    expect(await balanceOf(token, bidderA.address)).to.eq(98_000_000n); // refunded
    expect(await settleAndFinalize(auction, bidderA, id, 20_000_000n)).to.eq(true);
    expect(await balanceOf(token, bidderA.address)).to.eq(78_000_000n);
  });

  it("winner default: collateral slashed to seller encrypted, losers refunded", async function () {
    const { seller, bidderA, bidderB, token, auction } = await deployAll();
    const id = await createAuction(auction, seller);
    await fundAndApprove(token, auction, bidderA, 100_000_000n);
    await fundAndApprove(token, auction, bidderB, 100_000_000n);
    await placeBid(auction, bidderA, id, 30_000_000n);
    await placeBid(auction, bidderB, id, 20_000_000n);
    await increaseTime(601);
    await closeAndReveal(auction, id);
    await expect(auction.cancelExpired(id)).to.be.revertedWithCustomError(auction, "SettleWindowOpen");
    await increaseTime(3601);
    await (await auction.cancelExpired(id)).wait();
    expect((await auction.getAuction(id)).state).to.eq(9n); // Cancelled
    expect(await balanceOf(token, seller.address)).to.eq(COLLATERAL);
    await expect(auction.connect(bidderA).refundCollateral(id)).to.be.revertedWithCustomError(auction, "NothingToRefund");
    await (await auction.connect(bidderB).refundCollateral(id)).wait();
    expect(await balanceOf(token, bidderB.address)).to.eq(100_000_000n);
  });

  it("guards: seller cannot bid, re-bid allowed without double-counting, close before end blocked, non-winner cannot settle", async function () {
    const { seller, bidderA, bidderB, token, auction } = await deployAll();
    const id = await createAuction(auction, seller);
    await fundAndApprove(token, auction, bidderA, 100_000_000n);
    await fundAndApprove(token, auction, bidderB, 100_000_000n);
    await fundAndApprove(token, auction, seller, 100_000_000n);
    const encSeller = await fhevm.client.encryptValues({
      values: [{ type: "euint64", value: 20_000_000n }, { type: "euint64", value: COLLATERAL }],
      contractAddress: await auction.getAddress(), userAddress: seller.address,
    });
    await expect(
      auction.connect(seller).placeBid(id, encSeller.encryptedValues[0], encSeller.encryptedValues[1], encSeller.inputProof),
    ).to.be.revertedWithCustomError(auction, "NotSeller");
    await placeBid(auction, bidderA, id, 20_000_000n);
    const encAgain = await fhevm.client.encryptValues({
      values: [{ type: "euint64", value: 21_000_000n }, { type: "euint64", value: COLLATERAL }],
      contractAddress: await auction.getAddress(), userAddress: bidderA.address,
    });
    // T2: re-bid is allowed (raise/top-up), bidderCount must not double.
    await (await auction.connect(bidderA).placeBid(id, encAgain.encryptedValues[0], encAgain.encryptedValues[1], encAgain.inputProof)).wait();
    expect((await auction.getAuction(id)).bidderCount).to.eq(1n);
    await expect(auction.closeAuction(id)).to.be.revertedWithCustomError(auction, "AuctionNotEnded");
    await placeBid(auction, bidderB, id, 18_000_000n);
    await increaseTime(601);
    await closeAndReveal(auction, id);
    const encPay = await fhevm.helpers.encryptUint64({
      value: 18_000_000n, contractAddress: await auction.getAddress(), userAddress: bidderB.address,
    });
    await expect(
      auction.connect(bidderB).settle(id, encPay.externalEuint64, encPay.inputProof),
    ).to.be.revertedWithCustomError(auction, "NotWinner");
  });

  it("T1: settle near deadline cannot be slashed; payment timeout extends and retry succeeds", async function () {
    const { seller, bidderA, token, auction } = await deployAll();
    const id = await createAuction(auction, seller);
    await fundAndApprove(token, auction, bidderA, 100_000_000n);
    await placeBid(auction, bidderA, id, 20_000_000n);
    await increaseTime(601);
    await closeAndReveal(auction, id);
    const deadlineBefore = (await auction.getAuction(id)).settleDeadline;
    await increaseTime(3590); // settle 10s before settleDeadline
    const enc = await fhevm.helpers.encryptUint64({ value: 20_000_000n, contractAddress: await auction.getAddress(), userAddress: bidderA.address });
    await (await auction.connect(bidderA).settle(id, enc.externalEuint64, enc.inputProof)).wait();
    await increaseTime(20); // past settleDeadline, payment reveal still pending
    await expect(auction.cancelExpired(id)).to.be.revertedWithCustomError(auction, "BadState");
    await increaseTime(3600); // past paymentDeadline
    await (await auction.refundPaymentTimeout(id)).wait();
    const a = await auction.getAuction(id);
    expect(a.state).to.eq(3n);
    expect(a.settleDeadline).to.be.gt(deadlineBefore);
    expect(await balanceOf(token, bidderA.address)).to.eq(98_000_000n);
    // operator grant may have expired with time travel; renew then retry
    await fundAndApprove(token, auction, bidderA, 0n);
    expect(await settleAndFinalize(auction, bidderA, id, 20_000_000n)).to.eq(true);
  });

  it("T1: after 2 payment-timeout extensions, third timeout ends with no slash and collateral reclaimable", async function () {
    const { seller, bidderA, bidderB, token, auction } = await deployAll();
    const id = await createAuction(auction, seller);
    await fundAndApprove(token, auction, bidderA, 100_000_000n);
    await fundAndApprove(token, auction, bidderB, 100_000_000n);
    await placeBid(auction, bidderA, id, 20_000_000n);
    await placeBid(auction, bidderB, id, 15_000_000n);
    await increaseTime(601);
    await closeAndReveal(auction, id);
    for (let round = 0; round < 3; round++) {
      await fundAndApprove(token, auction, bidderA, 0n);
      const enc = await fhevm.helpers.encryptUint64({ value: 20_000_000n, contractAddress: await auction.getAddress(), userAddress: bidderA.address });
      await (await auction.connect(bidderA).settle(id, enc.externalEuint64, enc.inputProof)).wait();
      await increaseTime(3601);
      await (await auction.refundPaymentTimeout(id)).wait();
      if (round < 2) expect((await auction.getAuction(id)).state).to.eq(3n);
    }
    expect((await auction.getAuction(id)).state).to.eq(10n); // SettlementTimeout, no penalty
    expect(await balanceOf(token, seller.address)).to.eq(0n);
    await (await auction.connect(bidderA).refundCollateral(id)).wait();
    await (await auction.connect(bidderB).refundCollateral(id)).wait();
    expect(await balanceOf(token, bidderA.address)).to.eq(100_000_000n);
    expect(await balanceOf(token, bidderB.address)).to.eq(100_000_000n);
  });

  it("T2: under-collateralised bidder can top up and re-bid; bidderCount does not double", async function () {
    const { seller, bidderA, bidderB, token, auction } = await deployAll();
    const id = await createAuction(auction, seller);
    await fundAndApprove(token, auction, bidderA, 100_000_000n);
    await fundAndApprove(token, auction, bidderB, 1_000_000n);
    await placeBid(auction, bidderA, id, 20_000_000n);
    await placeBid(auction, bidderB, id, 900_000_000n); // only 1 of 2 collateral arrives -> effective 0
    await token.mintForTest(bidderB.address, 99_000_000n);
    await placeBid(auction, bidderB, id, 30_000_000n, 1_000_000n); // top up to exactly 2
    expect((await auction.getAuction(id)).bidderCount).to.eq(2n);
    await increaseTime(601);
    await closeAndReveal(auction, id);
    expect((await auction.getAuction(id)).winner).to.eq(bidderB.address);
    expect(await settleAndFinalize(auction, bidderB, id, 30_000_000n)).to.eq(true);
    await (await auction.connect(bidderB).refundCollateral(id)).wait();
    expect(await balanceOf(token, bidderB.address)).to.eq(70_000_000n); // 100 - 30, collateral back
  });

  it("T2: re-bid can raise but never lower own recorded bid; zero top-up when collateral already enough", async function () {
    const { seller, bidderA, bidderB, token, auction } = await deployAll();
    const id = await createAuction(auction, seller);
    await fundAndApprove(token, auction, bidderA, 100_000_000n);
    await fundAndApprove(token, auction, bidderB, 100_000_000n);
    const firstReceipt = await placeBid(auction, bidderA, id, 20_000_000n);
    console.log(`    [gas] placeBid first gasUsed=${firstReceipt.gasUsed}`);
    await placeBid(auction, bidderB, id, 25_000_000n);
    const rebidReceipt = await placeBid(auction, bidderA, id, 15_000_000n, 0n); // lower attempt: recorded stays 20
    console.log(`    [gas] placeBid re-bid gasUsed=${rebidReceipt.gasUsed}`);
    await placeBid(auction, bidderA, id, 30_000_000n, 0n); // raise with no extra collateral
    expect((await auction.getAuction(id)).bidderCount).to.eq(2n);
    expect(await balanceOf(token, bidderA.address)).to.eq(98_000_000n); // only first collateral pulled
    await increaseTime(601);
    await closeAndReveal(auction, id);
    expect((await auction.getAuction(id)).winner).to.eq(bidderA.address);
    expect(await settleAndFinalize(auction, bidderA, id, 30_000_000n)).to.eq(true);
  });

  it("T2: slash takes at most collateral, excess returned to defaulting winner", async function () {
    const { seller, bidderA, token, auction } = await deployAll();
    const id = await createAuction(auction, seller);
    await fundAndApprove(token, auction, bidderA, 100_000_000n);
    await placeBid(auction, bidderA, id, 30_000_000n, 5_000_000n); // over-collateralised: 5 vs required 2
    await increaseTime(601);
    await closeAndReveal(auction, id);
    await increaseTime(3601);
    await (await auction.cancelExpired(id)).wait();
    expect(await balanceOf(token, seller.address)).to.eq(COLLATERAL);
    expect(await balanceOf(token, bidderA.address)).to.eq(98_000_000n); // 100 - 5 + 3 excess
  });
});
