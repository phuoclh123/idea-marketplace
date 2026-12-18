import { expect } from "chai";
import { network } from "hardhat";

const { ethers, fhevm } = await network.connect();

const LISTING_FEE = ethers.parseEther("0.001");
const L1 = ethers.parseEther("0.001");
const L2 = ethers.parseEther("0.01");
const FULL = ethers.parseEther("1");
const COLLATERAL = ethers.parseEther("0.05");

async function deployAll() {
  const [platform, seller, buyerA, buyerB, buyerC] = await ethers.getSigners();
  const registry = await ethers.deployContract("IdeaRegistry", [platform.address, LISTING_FEE]);
  const escrow = await ethers.deployContract("EscrowManager", [await registry.getAddress(), platform.address]);
  await registry.setEscrowManager(await escrow.getAddress());
  const auction = await ethers.deployContract("ConfidentialAuction", [
    await registry.getAddress(),
    await escrow.getAddress(),
  ]);
  return { platform, seller, buyerA, buyerB, buyerC, registry, escrow, auction };
}

async function listIdea(registry: any, seller: any) {
  const contentHash = ethers.keccak256(ethers.toUtf8Bytes("full idea document v1"));
  const hookHash = ethers.keccak256(ethers.toUtf8Bytes("safe public hook"));
  const tx = await registry
    .connect(seller)
    .listIdea(contentHash, hookHash, "ipfs://ciphertext-demo", 2, L1, L2, FULL, { value: LISTING_FEE });
  await tx.wait();
  return 1n;
}

describe("IdeaRegistry + EscrowManager", function () {
  it("lists an idea with commitment hash only, creator has level 3", async function () {
    const { seller, registry } = await deployAll();
    const id = await listIdea(registry, seller);
    const idea = await registry.getIdea(id);
    expect(idea.creator).to.eq(seller.address);
    expect(idea.category).to.eq(2n);
    expect(await registry.accessLevel(id, seller.address)).to.eq(3n);
  });

  it("rejects wrong listing fee and bad category", async function () {
    const { seller, registry } = await deployAll();
    const h = ethers.keccak256(ethers.toUtf8Bytes("x"));
    await expect(
      registry.connect(seller).listIdea(h, h, "ipfs://c", 2, L1, L2, FULL, { value: 0n }),
    ).to.be.revertedWithCustomError(registry, "BadFee");
    await expect(
      registry.connect(seller).listIdea(h, h, "ipfs://c", 99, L1, L2, FULL, { value: LISTING_FEE }),
    ).to.be.revertedWithCustomError(registry, "BadCategory");
  });

  it("unlocks level 1 and 2 with 95/5 split, blocks double unlock and wrong payment", async function () {
    const { platform, seller, buyerA, registry, escrow } = await deployAll();
    const id = await listIdea(registry, seller);
    const sellerBefore = await ethers.provider.getBalance(seller.address);
    const platformBefore = await ethers.provider.getBalance(platform.address);

    await expect(escrow.connect(buyerA).unlockLevel(id, 1, { value: 1n })).to.be.revertedWithCustomError(
      escrow,
      "BadPayment",
    );
    await escrow.connect(buyerA).unlockLevel(id, 1, { value: L1 });
    expect(await registry.accessLevel(id, buyerA.address)).to.eq(1n);
    await expect(escrow.connect(buyerA).unlockLevel(id, 1, { value: L1 })).to.be.revertedWithCustomError(
      escrow,
      "AlreadyUnlocked",
    );
    await escrow.connect(buyerA).unlockLevel(id, 2, { value: L2 });
    expect(await registry.accessLevel(id, buyerA.address)).to.eq(2n);

    const sellerGain = (await ethers.provider.getBalance(seller.address)) - sellerBefore;
    const platformGain = (await ethers.provider.getBalance(platform.address)) - platformBefore;
    expect(sellerGain).to.eq(((L1 + L2) * 9500n) / 10000n);
    expect(platformGain).to.eq(((L1 + L2) * 500n) / 10000n);
  });

  it("fixed-price buyFull grants exclusive access and deactivates listing", async function () {
    const { seller, buyerA, buyerB, registry, escrow } = await deployAll();
    const id = await listIdea(registry, seller);
    await escrow.connect(buyerA).buyFull(id, { value: FULL });
    expect(await registry.accessLevel(id, buyerA.address)).to.eq(3n);
    const idea = await registry.getIdea(id);
    expect(idea.soldExclusive).to.eq(true);
    expect(idea.active).to.eq(false);
    await expect(escrow.connect(buyerB).buyFull(id, { value: FULL })).to.be.revertedWithCustomError(
      escrow,
      "NotActive",
    );
  });
});

describe("ConfidentialAuction (real FHE sealed bids)", function () {
  it("three encrypted bids: highest wins, losers stay encrypted, settle + refund", async function () {
    const { seller, buyerA, buyerB, buyerC, registry, auction } = await deployAll();
    const id = await listIdea(registry, seller);
    await auction.connect(seller).createAuction(id, 3600, COLLATERAL, 100_000); // reserve $1,000
    const auctionId = 1n;
    const auctionAddress = await auction.getAddress();

    const bids: Array<[any, bigint]> = [
      [buyerA, 200_000n], // $2,000
      [buyerB, 500_000n], // $5,000
      [buyerC, 1_000_000n], // $10,000
    ];
    for (const [bidder, cents] of bids) {
      const enc = await fhevm.helpers.encryptUint64({
        value: cents,
        contractAddress: auctionAddress,
        userAddress: bidder.address,
      });
      await auction
        .connect(bidder)
        .placeBid(auctionId, enc.externalEuint64, enc.inputProof, { value: COLLATERAL });
    }

    // Double bid blocked
    const encAgain = await fhevm.helpers.encryptUint64({
      value: 1n,
      contractAddress: auctionAddress,
      userAddress: buyerA.address,
    });
    await expect(
      auction.connect(buyerA).placeBid(auctionId, encAgain.externalEuint64, encAgain.inputProof, {
        value: COLLATERAL,
      }),
    ).to.be.revertedWithCustomError(auction, "AlreadyBid");

    // Close after end time
    await ethers.provider.send("evm_increaseTime", [3601]);
    await ethers.provider.send("evm_mine", []);
    await auction.closeAuction(auctionId);

    const highest = await fhevm.helpers.decryptPublicUint64({
      euint64: await auction.encHighestBid(auctionId),
    });
    const winnerIndex = await fhevm.helpers.decryptPublicUint64({
      euint64: await auction.encWinnerIndex(auctionId),
    });
    expect(highest).to.eq(1_000_000n);
    expect(winnerIndex).to.eq(2n); // buyerC

    // Winner settles (testnet wei amount is symbolic for MVP)
    const settleWei = ethers.parseEther("0.5");
    await auction.connect(buyerC).settle(auctionId, winnerIndex, highest, { value: settleWei });
    expect(await registry.accessLevel(id, buyerC.address)).to.eq(3n);
    const idea = await registry.getIdea(id);
    expect(idea.soldExclusive).to.eq(true);

    // Loser refunds collateral
    const before = await ethers.provider.getBalance(buyerA.address);
    const tx = await auction.connect(buyerA).refundCollateral(auctionId);
    const receipt = await tx.wait();
    const gas = receipt.gasUsed * receipt.gasPrice;
    const after = await ethers.provider.getBalance(buyerA.address);
    expect(after - before + gas).to.eq(COLLATERAL);
  });

  it("rejects settlement below reserve", async function () {
    const { seller, buyerA, registry, auction } = await deployAll();
    const id = await listIdea(registry, seller);
    await auction.connect(seller).createAuction(id, 60, COLLATERAL, 500_000);
    const enc = await fhevm.helpers.encryptUint64({
      value: 100_000n,
      contractAddress: await auction.getAddress(),
      userAddress: buyerA.address,
    });
    await auction.connect(buyerA).placeBid(1n, enc.externalEuint64, enc.inputProof, { value: COLLATERAL });
    await ethers.provider.send("evm_increaseTime", [61]);
    await ethers.provider.send("evm_mine", []);
    await auction.closeAuction(1n);
    await expect(
      auction.connect(buyerA).settle(1n, 0n, 100_000n, { value: ethers.parseEther("0.1") }),
    ).to.be.revertedWithCustomError(auction, "BelowReserve");
  });
});
