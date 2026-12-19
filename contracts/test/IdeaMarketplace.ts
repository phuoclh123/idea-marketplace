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
    10n ** 10n, // weiPerCent: $10,000 winning bid -> 0.01 BNB testnet
    7 * 24 * 3600, // settle window 7 days
  ]);
  await escrow.setAuctionContract(await auction.getAddress());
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

describe("Hardening v2", function () {
  it("escrow.settleAuction rejects non-auction callers", async function () {
    const { seller, buyerA, registry, escrow } = await deployAll();
    const id = await listIdea(registry, seller);
    await expect(
      escrow.connect(buyerA).settleAuction(id, buyerA.address, { value: ethers.parseEther("0.1") }),
    ).to.be.revertedWithCustomError(escrow, "NotAuction");
  });

  it("creator publishes buyer-specific wrapped key only after paid access", async function () {
    const { seller, buyerA, buyerB, registry, escrow } = await deployAll();
    const id = await listIdea(registry, seller);
    const blob = ethers.toUtf8Bytes("wrapped-key-ciphertext-for-buyerA");
    await expect(registry.connect(seller).publishWrappedKey(id, buyerA.address, blob)).to.be.revertedWith(
      "buyer has no access",
    );
    await escrow.connect(buyerA).unlockLevel(id, 1, { value: L1 });
    await expect(registry.connect(buyerB).publishWrappedKey(id, buyerA.address, blob)).to.be.revertedWithCustomError(
      registry,
      "NotCreator",
    );
    await registry.connect(seller).publishWrappedKey(id, buyerA.address, blob);
    expect(ethers.toUtf8String(await registry.wrappedKeyOf(id, buyerA.address))).to.eq(
      "wrapped-key-ciphertext-for-buyerA",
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

    const reveal = await fhevm.client.decryptPublicValuesWithSignatures({
      encryptedValues: [await auction.encHighestBid(auctionId), await auction.encWinnerIndex(auctionId)],
    });
    const { abiEncodedCleartexts, decryptionProof } = reveal.checkSignaturesArgs;
    expect(reveal.clearValues[0].value).to.eq(1_000_000n);
    expect(reveal.clearValues[1].value).to.eq(2n); // buyerC

    // Forged cleartexts must fail KMS verification on-chain
    const forged = ethers.AbiCoder.defaultAbiCoder().encode(["uint64", "uint64"], [1n, 0n]);
    let forgedReverted = false;
    try {
      await auction.connect(buyerA).settle(auctionId, forged, decryptionProof, { value: 10n ** 10n });
    } catch {
      forgedReverted = true;
    }
    expect(forgedReverted).to.eq(true);
    // Payment bound to winning bid: 1,000,000 cents * 1e13 wei/cent = 0.01 BNB
    let badPayment = "";
    try {
      await auction.connect(buyerC).settle(auctionId, abiEncodedCleartexts, decryptionProof, { value: 1n });
    } catch (e: any) {
      badPayment = String(e?.message ?? e);
    }
    expect(badPayment).to.include("BadPayment");
    await auction
      .connect(buyerC)
      .settle(auctionId, abiEncodedCleartexts, decryptionProof, { value: ethers.parseEther("0.01") });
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
    const reveal = await fhevm.client.decryptPublicValuesWithSignatures({
      encryptedValues: [await auction.encHighestBid(1n), await auction.encWinnerIndex(1n)],
    });
    const { abiEncodedCleartexts, decryptionProof } = reveal.checkSignaturesArgs;
    await expect(
      auction.connect(buyerA).settle(1n, abiEncodedCleartexts, decryptionProof, {
        value: 100_000n * 10n ** 10n,
      }),
    ).to.be.revertedWithCustomError(auction, "BelowReserve");
    // After settle window: cancel slashes winner collateral to seller,
    // so collateral is never stuck even if winner never settles.
    await ethers.provider.send("evm_increaseTime", [7 * 24 * 3600 + 1]);
    await ethers.provider.send("evm_mine", []);
    const sellerBefore = await ethers.provider.getBalance(seller.address);
    await auction.cancelExpired(1n, abiEncodedCleartexts, decryptionProof);
    expect((await ethers.provider.getBalance(seller.address)) - sellerBefore).to.eq(COLLATERAL);
    expect(await auction.collateralOf(1n, buyerA.address)).to.eq(0n);
  });
});
