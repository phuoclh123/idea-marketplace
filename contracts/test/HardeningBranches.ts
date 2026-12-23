import { expect } from "chai";
import { network } from "hardhat";

/**
 * Branch-coverage tests for the v2 contracts (IdeaRegistry / EscrowManager /
 * ConfidentialAuction), added 23/12/2026 per the test-expansion plan:
 * settle after settleWindow, cancelExpired + slash, loser refunds,
 * double-settle, below-reserve (in IdeaMarketplace.ts), wrapped-key access
 * gate, pull-payment for rejecting receivers, reentrancy attempts,
 * feeBps bounds (0 and cap), deactivate-then-unlock, buyFull twice.
 *
 * The v2 contracts under contracts/ are NOT modified for these tests.
 * Rejecting-receiver / reentrancy actors use a test-only helper contract
 * whose Solidity source is reproduced below; only its compiled bytecode
 * (solc 0.8.27, optimizer 200 runs, cancun — same settings as
 * hardhat.config.ts) is embedded so no extra contract file is added.
 *
 *   contract TestHelper {
 *     bool public acceptPayments;
 *     address public reenterTarget; bytes public reenterData;
 *     uint256 public reenterValue; bool public reenterArmed;
 *     bool public reenterSucceeded; uint256 public receiveCount;
 *     function setAccept(bool v) external { acceptPayments = v; }
 *     function armReenter(address t, bytes calldata d, uint256 v) external {
 *       reenterTarget = t; reenterData = d; reenterValue = v;
 *       reenterArmed = true; reenterSucceeded = false;
 *     }
 *     function list(address registry, bytes32 ch, bytes32 hh,
 *                   uint256 l1, uint256 l2, uint256 full)
 *         external payable returns (uint256) {
 *       return IRegistryLike(registry).listIdea{value: msg.value}(
 *         ch, hh, "ipfs://helper-ciphertext", 2, l1, l2, full);
 *     }
 *     function unlock(address escrow, uint256 id, uint8 lvl) external payable {
 *       IEscrowLike(escrow).unlockLevel{value: msg.value}(id, lvl);
 *     }
 *     function withdraw(address escrow) external {
 *       IEscrowLike(escrow).withdrawPending();
 *     }
 *     function bid(address auction, uint256 aid, bytes32 enc,
 *                  bytes calldata proof) external payable {
 *       IAuctionLike(auction).placeBid{value: msg.value}(aid, enc, proof);
 *     }
 *     function refund(address auction, uint256 aid) external {
 *       IAuctionLike(auction).refundCollateral(aid);
 *     }
 *     receive() external payable {
 *       receiveCount++;
 *       if (reenterArmed) {
 *         reenterArmed = false;
 *         (bool ok, ) = reenterTarget.call{value: reenterValue}(reenterData);
 *         reenterSucceeded = ok;
 *       }
 *       require(acceptPayments, "reject payment");
 *     }
 *   }
 */

const { ethers, fhevm } = await network.connect();

const LISTING_FEE = ethers.parseEther("0.001");
const L1 = ethers.parseEther("0.001");
const L2 = ethers.parseEther("0.01");
const FULL = ethers.parseEther("1");
const COLLATERAL = ethers.parseEther("0.05");
const WEI_PER_CENT = 10n ** 10n;
const SETTLE_WINDOW = 7 * 24 * 3600;

const HELPER_ABI = [{"inputs":[],"name":"acceptPayments","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"address","name":"target","type":"address"},{"internalType":"bytes","name":"data","type":"bytes"},{"internalType":"uint256","name":"value","type":"uint256"}],"name":"armReenter","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[{"internalType":"address","name":"auction","type":"address"},{"internalType":"uint256","name":"auctionId","type":"uint256"},{"internalType":"bytes32","name":"encBid","type":"bytes32"},{"internalType":"bytes","name":"proof","type":"bytes"}],"name":"bid","outputs":[],"stateMutability":"payable","type":"function"},{"inputs":[{"internalType":"address","name":"registry","type":"address"},{"internalType":"bytes32","name":"contentHash","type":"bytes32"},{"internalType":"bytes32","name":"hookHash","type":"bytes32"},{"internalType":"uint256","name":"l1","type":"uint256"},{"internalType":"uint256","name":"l2","type":"uint256"},{"internalType":"uint256","name":"full","type":"uint256"}],"name":"list","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"payable","type":"function"},{"inputs":[],"name":"receiveCount","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"reenterArmed","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"reenterData","outputs":[{"internalType":"bytes","name":"","type":"bytes"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"reenterSucceeded","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"reenterTarget","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"reenterValue","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"address","name":"auction","type":"address"},{"internalType":"uint256","name":"auctionId","type":"uint256"}],"name":"refund","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[{"internalType":"bool","name":"v","type":"bool"}],"name":"setAccept","outputs":[],"stateMutability":"nonpayable","type":"function"},{"inputs":[{"internalType":"address","name":"escrow","type":"address"},{"internalType":"uint256","name":"ideaId","type":"uint256"},{"internalType":"uint8","name":"level","type":"uint8"}],"name":"unlock","outputs":[],"stateMutability":"payable","type":"function"},{"inputs":[{"internalType":"address","name":"escrow","type":"address"}],"name":"withdraw","outputs":[],"stateMutability":"nonpayable","type":"function"},{"stateMutability":"payable","type":"receive"}];
const HELPER_BYTECODE = "0x6080604052348015600e575f5ffd5b50610b538061001c5f395ff3fe6080604052600436106100dc575f3560e01c806380d543bc1161007c578063bf8b604011610057578063bf8b6040146102fd578063cc6e84541461031b578063e150ef4914610356578063e9c4a01c14610377575f5ffd5b806380d543bc146102b8578063a3e913a4146102cb578063bebe9a08146102de575f5ffd5b80634fc3aa7c116100b75780634fc3aa7c1461024557806351cff8d9146102715780635fc2b479146102905780637ba85592146102a3575f5ffd5b80633ddd5313146101d6578063410085df146102035780634f9ecb7114610222575f5ffd5b366101d25760048054905f6100f0836106a9565b909155505060035460ff161561018a576003805460ff191690555f80546002546040516101009092046001600160a01b03169161012f90600190610705565b5f6040518083038185875af1925050503d805f8114610169576040519150601f19603f3d011682016040523d82523d5f602084013e61016e565b606091505b5050600380549115156101000261ff0019909216919091179055505b5f5460ff166101d05760405162461bcd60e51b815260206004820152600e60248201526d1c995a9958dd081c185e5b595b9d60921b604482015260640160405180910390fd5b005b5f5ffd5b3480156101e1575f5ffd5b505f546101ee9060ff1681565b60405190151581526020015b60405180910390f35b34801561020e575f5ffd5b506101d061021d366004610791565b610390565b34801561022d575f5ffd5b5061023760025481565b6040519081526020016101fa565b348015610250575f5ffd5b506101d061025f3660046107b9565b5f805460ff1916911515919091179055565b34801561027c575f5ffd5b506101d061028b3660046107df565b6103e9565b6101d061029e3660046107f8565b61043a565b3480156102ae575f5ffd5b5061023760045481565b6102376102c636600461083a565b6104a0565b6101d06102d93660046108c5565b610571565b3480156102e9575f5ffd5b506101d06102f8366004610928565b6105da565b348015610308575f5ffd5b506003546101ee90610100900460ff1681565b348015610326575f5ffd5b505f5461033e9061010090046001600160a01b031681565b6040516001600160a01b0390911681526020016101fa565b348015610361575f5ffd5b5061036a61061d565b6040516101fa919061097e565b348015610382575f5ffd5b506003546101ee9060ff1681565b60405163de3fafd960e01b8152600481018290526001600160a01b0383169063de3fafd9906024015f604051808303815f87803b1580156103cf575f5ffd5b505af11580156103e1573d5f5f3e3d5ffd5b505050505050565b806001600160a01b0316637edbceb16040518163ffffffff1660e01b81526004015f604051808303815f87803b158015610421575f5ffd5b505af1158015610433573d5f5f3e3d5ffd5b5050505050565b6040516319c44cd960e11b81526004810183905260ff821660248201526001600160a01b0384169063338899b29034906044015f604051808303818588803b158015610484575f5ffd5b505af1158015610496573d5f5f3e3d5ffd5b5050505050505050565b604051639c3ac24560e01b8152600481018690526024810185905260e06044820152601860e48201527f697066733a2f2f68656c7065722d636970686572746578740000000000000000610104820152600260648201526084810184905260a4810183905260c481018290525f906001600160a01b03881690639c3ac2459034906101240160206040518083038185885af1158015610541573d5f5f3e3d5ffd5b50505050506040513d601f19601f8201168201806040525081019061056691906109b3565b979650505050505050565b604051633ec04a7d60e01b81526001600160a01b03861690633ec04a7d9034906105a59088908890889088906004016109ca565b5f604051808303818588803b1580156105bc575f5ffd5b505af11580156105ce573d5f5f3e3d5ffd5b50505050505050505050565b5f8054610100600160a81b0319166101006001600160a01b038716021790556001610606838583610a63565b5060025550506003805461ffff1916600117905550565b6001805461062a906106cd565b80601f0160208091040260200160405190810160405280929190818152602001828054610656906106cd565b80156106a15780601f10610678576101008083540402835291602001916106a1565b820191905f5260205f20905b81548152906001019060200180831161068457829003601f168201915b505050505081565b5f600182016106c657634e487b7160e01b5f52601160045260245ffd5b5060010190565b600181811c908216806106e157607f821691505b6020821081036106ff57634e487b7160e01b5f52602260045260245ffd5b50919050565b5f5f8354610712816106cd565b600182168015610729576001811461073e5761076b565b60ff198316865281151582028601935061076b565b865f5260205f205f5b8381101561076357815488820152600190910190602001610747565b505081860193505b509195945050505050565b80356001600160a01b038116811461078c575f5ffd5b919050565b5f5f604083850312156107a2575f5ffd5b6107ab83610776565b946020939093013593505050565b5f602082840312156107c9575f5ffd5b813580151581146107d8575f5ffd5b9392505050565b5f602082840312156107ef575f5ffd5b6107d882610776565b5f5f5f6060848603121561080a575f5ffd5b61081384610776565b925060208401359150604084013560ff8116811461082f575f5ffd5b809150509250925092565b5f5f5f5f5f5f60c0878903121561084f575f5ffd5b61085887610776565b9860208801359850604088013597606081013597506080810135965060a00135945092505050565b5f5f83601f840112610890575f5ffd5b50813567ffffffffffffffff8111156108a7575f5ffd5b6020830191508360208285010111156108be575f5ffd5b9250929050565b5f5f5f5f5f608086880312156108d9575f5ffd5b6108e286610776565b94506020860135935060408601359250606086013567ffffffffffffffff81111561090b575f5ffd5b61091788828901610880565b969995985093965092949392505050565b5f5f5f5f6060858703121561093b575f5ffd5b61094485610776565b9350602085013567ffffffffffffffff81111561095f575f5ffd5b61096b87828801610880565b9598909750949560400135949350505050565b602081525f82518060208401528060208501604085015e5f604082850101526040601f19601f83011684010191505092915050565b5f602082840312156109c3575f5ffd5b5051919050565b84815283602082015260606040820152816060820152818360808301375f818301608090810191909152601f909201601f191601019392505050565b634e487b7160e01b5f52604160045260245ffd5b601f821115610a5e57805f5260205f20601f840160051c81016020851015610a3f5750805b601f840160051c820191505b81811015610433575f8155600101610a4b565b505050565b67ffffffffffffffff831115610a7b57610a7b610a06565b610a8f83610a8983546106cd565b83610a1a565b5f601f841160018114610ac0575f8515610aa95750838201355b5f19600387901b1c1916600186901b178355610433565b5f83815260208120601f198716915b82811015610aef5786850135825560209485019460019092019101610acf565b5086821015610b0b575f1960f88860031b161c19848701351681555b505060018560011b018355505050505056fea2646970667358221220b6b4ca8e28262564f39ed4521bad4d2ff4a2ead9d2db95998ad96ba4f7140f9664736f6c634300081b0033";

async function deployHelper() {
  const factory = new ethers.ContractFactory(HELPER_ABI, HELPER_BYTECODE, (await ethers.getSigners())[0]);
  const helper: any = await factory.deploy();
  await helper.waitForDeployment();
  return helper;
}

async function deployAll() {
  const [platform, seller, buyerA, buyerB, buyerC, stranger] = await ethers.getSigners();
  const registry = await ethers.deployContract("IdeaRegistry", [platform.address, LISTING_FEE]);
  const escrow = await ethers.deployContract("EscrowManager", [await registry.getAddress(), platform.address]);
  await registry.setEscrowManager(await escrow.getAddress());
  const auction = await ethers.deployContract("ConfidentialAuction", [
    await registry.getAddress(),
    await escrow.getAddress(),
    WEI_PER_CENT,
    SETTLE_WINDOW,
  ]);
  await escrow.setAuctionContract(await auction.getAddress());
  return { platform, seller, buyerA, buyerB, buyerC, stranger, registry, escrow, auction };
}

async function listIdea(
  registry: any,
  seller: any,
  opts: { category?: number; l1?: bigint; l2?: bigint; full?: bigint; fee?: bigint } = {},
) {
  const id = await registry.nextIdeaId();
  const contentHash = ethers.keccak256(ethers.toUtf8Bytes(`full idea document ${id}`));
  const hookHash = ethers.keccak256(ethers.toUtf8Bytes(`safe public hook ${id}`));
  const tx = await registry
    .connect(seller)
    .listIdea(contentHash, hookHash, "ipfs://ciphertext-demo", opts.category ?? 2, opts.l1 ?? L1, opts.l2 ?? L2, opts.full ?? FULL, {
      value: opts.fee ?? LISTING_FEE,
    });
  await tx.wait();
  return id;
}

async function increaseTime(seconds: number) {
  await ethers.provider.send("evm_increaseTime", [seconds]);
  await ethers.provider.send("evm_mine", []);
}

async function placeBid(auction: any, bidder: any, auctionId: bigint, cents: bigint) {
  const enc = await fhevm.helpers.encryptUint64({
    value: cents,
    contractAddress: await auction.getAddress(),
    userAddress: bidder.address,
  });
  await auction.connect(bidder).placeBid(auctionId, enc.externalEuint64, enc.inputProof, { value: COLLATERAL });
}

async function closeAndReveal(auction: any, auctionId: bigint) {
  await auction.closeAuction(auctionId);
  const reveal = await fhevm.client.decryptPublicValuesWithSignatures({
    encryptedValues: [await auction.encHighestBid(auctionId), await auction.encWinnerIndex(auctionId)],
  });
  return {
    winningCents: reveal.clearValues[0].value as bigint,
    winnerIndex: reveal.clearValues[1].value as bigint,
    cleartexts: reveal.checkSignaturesArgs.abiEncodedCleartexts,
    proof: reveal.checkSignaturesArgs.decryptionProof,
  };
}

/** Seller lists an idea and opens a 60s auction; bids are placed by caller. */
async function setupAuction(reserveCents = 100_000) {
  const ctx = await deployAll();
  const ideaId = await listIdea(ctx.registry, ctx.seller);
  await ctx.auction.connect(ctx.seller).createAuction(ideaId, 60, COLLATERAL, reserveCents);
  return { ...ctx, ideaId, auctionId: 1n };
}

describe("IdeaRegistry branches", function () {
  it("category boundary: 14 accepted, 15 reverts BadCategory", async function () {
    const { seller, registry } = await deployAll();
    const id = await listIdea(registry, seller, { category: 14 });
    expect((await registry.getIdea(id)).category).to.eq(14n);
    const h = ethers.keccak256(ethers.toUtf8Bytes("x"));
    await expect(
      registry.connect(seller).listIdea(h, h, "ipfs://c", 15, L1, L2, FULL, { value: LISTING_FEE }),
    ).to.be.revertedWithCustomError(registry, "BadCategory");
  });

  it("listing fee is forwarded to platform; ids increment; fields stored", async function () {
    const { platform, seller, registry } = await deployAll();
    const before = await ethers.provider.getBalance(platform.address);
    const id1 = await listIdea(registry, seller);
    const id2 = await listIdea(registry, seller);
    expect(id1).to.eq(1n);
    expect(id2).to.eq(2n);
    expect((await ethers.provider.getBalance(platform.address)) - before).to.eq(2n * LISTING_FEE);
    const idea = await registry.getIdea(id1);
    expect(idea.ciphertextURI).to.eq("ipfs://ciphertext-demo");
    expect(idea.level1Price).to.eq(L1);
    expect(idea.level2Price).to.eq(L2);
    expect(idea.fullPrice).to.eq(FULL);
    expect(idea.active).to.eq(true);
    expect(idea.soldExclusive).to.eq(false);
    expect(await registry.isActive(id1)).to.eq(true);
    expect(await registry.nextIdeaId()).to.eq(3n);
  });

  it("setEscrowManager guards: non-platform, zero address, double-set", async function () {
    const { platform, seller, registry, escrow } = await deployAll();
    // Already set by deployAll: second set must revert (set-once).
    await expect(registry.setEscrowManager(await escrow.getAddress())).to.be.revertedWith("escrow already set");
    const fresh = await ethers.deployContract("IdeaRegistry", [platform.address, LISTING_FEE]);
    await expect(fresh.connect(seller).setEscrowManager(await escrow.getAddress())).to.be.revertedWith(
      "only platform",
    );
    await expect(fresh.setEscrowManager(ethers.ZeroAddress)).to.be.revertedWith("zero escrow");
    await fresh.setEscrowManager(await escrow.getAddress());
    expect(await fresh.escrowManager()).to.eq(await escrow.getAddress());
  });

  it("setListingFee: platform-only, new fee applies, zero fee lists for free", async function () {
    const { seller, registry } = await deployAll();
    await expect(registry.connect(seller).setListingFee(0n)).to.be.revertedWith("only platform");
    const newFee = ethers.parseEther("0.002");
    await registry.setListingFee(newFee);
    expect(await registry.listingFee()).to.eq(newFee);
    const h = ethers.keccak256(ethers.toUtf8Bytes("x"));
    await expect(
      registry.connect(seller).listIdea(h, h, "ipfs://c", 2, L1, L2, FULL, { value: LISTING_FEE }),
    ).to.be.revertedWithCustomError(registry, "BadFee");
    await listIdea(registry, seller, { fee: newFee });
    await registry.setListingFee(0n);
    const freeId = await listIdea(registry, seller, { fee: 0n });
    expect((await registry.getIdea(freeId)).creator).to.eq(seller.address);
  });

  it("grantAccess / markExclusiveSold reject non-escrow callers", async function () {
    const { seller, buyerA, registry } = await deployAll();
    const id = await listIdea(registry, seller);
    await expect(registry.connect(buyerA).grantAccess(id, buyerA.address, 3)).to.be.revertedWithCustomError(
      registry,
      "NotEscrow",
    );
    await expect(registry.connect(seller).markExclusiveSold(id, seller.address)).to.be.revertedWithCustomError(
      registry,
      "NotEscrow",
    );
    expect(await registry.accessLevel(id, buyerA.address)).to.eq(0n);
  });

  it("deactivate: creator-only; afterwards unlock, buyFull and createAuction revert", async function () {
    const { seller, buyerA, registry, escrow, auction } = await deployAll();
    const id = await listIdea(registry, seller);
    await expect(registry.connect(buyerA).deactivate(id)).to.be.revertedWithCustomError(registry, "NotCreator");
    await expect(registry.connect(seller).deactivate(id)).to.emit(registry, "IdeaDeactivated").withArgs(id);
    expect(await registry.isActive(id)).to.eq(false);
    await expect(escrow.connect(buyerA).unlockLevel(id, 1, { value: L1 })).to.be.revertedWithCustomError(
      escrow,
      "NotActive",
    );
    await expect(escrow.connect(buyerA).buyFull(id, { value: FULL })).to.be.revertedWithCustomError(
      escrow,
      "NotActive",
    );
    await expect(auction.connect(seller).createAuction(id, 60, COLLATERAL, 100_000)).to.be.revertedWith(
      "idea not active",
    );
  });

  it("publishWrappedKey blob bounds: empty and 1025 bytes revert, 1024 ok, overwrite works", async function () {
    const { seller, buyerA, registry, escrow } = await deployAll();
    const id = await listIdea(registry, seller);
    await escrow.connect(buyerA).unlockLevel(id, 1, { value: L1 });
    await expect(registry.connect(seller).publishWrappedKey(id, buyerA.address, "0x")).to.be.revertedWith("bad blob");
    await expect(
      registry.connect(seller).publishWrappedKey(id, buyerA.address, new Uint8Array(1025).fill(7)),
    ).to.be.revertedWith("bad blob");
    const maxBlob = new Uint8Array(1024).fill(7);
    await expect(registry.connect(seller).publishWrappedKey(id, buyerA.address, maxBlob))
      .to.emit(registry, "WrappedKeyPublished")
      .withArgs(id, buyerA.address, ethers.keccak256(maxBlob));
    const rotated = ethers.toUtf8Bytes("rotated-wrapped-key");
    await registry.connect(seller).publishWrappedKey(id, buyerA.address, rotated);
    expect(ethers.toUtf8String(await registry.wrappedKeyOf(id, buyerA.address))).to.eq("rotated-wrapped-key");
    expect(await registry.wrappedKeyOf(id, seller.address)).to.eq("0x");
  });
});

describe("EscrowManager branches", function () {
  it("unlockLevel rejects level 0, level 3 and nonexistent ideas", async function () {
    const { seller, buyerA, registry, escrow } = await deployAll();
    const id = await listIdea(registry, seller);
    await expect(escrow.connect(buyerA).unlockLevel(id, 0, { value: 0n })).to.be.revertedWith(
      "level must be 1 or 2",
    );
    await expect(escrow.connect(buyerA).unlockLevel(id, 3, { value: FULL })).to.be.revertedWith(
      "level must be 1 or 2",
    );
    await expect(escrow.connect(buyerA).unlockLevel(999n, 1, { value: L1 })).to.be.revertedWithCustomError(
      escrow,
      "NotActive",
    );
  });

  it("level 2 can be unlocked directly; level 1 afterwards is AlreadyUnlocked", async function () {
    const { seller, buyerA, stranger, registry, escrow } = await deployAll();
    const id = await listIdea(registry, seller);
    expect(await registry.accessLevel(id, stranger.address)).to.eq(0n);
    await expect(escrow.connect(buyerA).unlockLevel(id, 2, { value: L2 }))
      .to.emit(escrow, "LevelUnlocked")
      .withArgs(id, buyerA.address, 2, L2);
    expect(await registry.accessLevel(id, buyerA.address)).to.eq(2n);
    await expect(escrow.connect(buyerA).unlockLevel(id, 1, { value: L1 })).to.be.revertedWithCustomError(
      escrow,
      "AlreadyUnlocked",
    );
  });

  it("buyFull: wrong payment reverts, 95/5 split paid, second buyFull reverts", async function () {
    const { platform, seller, buyerA, registry, escrow } = await deployAll();
    const id = await listIdea(registry, seller);
    await expect(escrow.connect(buyerA).buyFull(id, { value: FULL - 1n })).to.be.revertedWithCustomError(
      escrow,
      "BadPayment",
    );
    const sellerBefore = await ethers.provider.getBalance(seller.address);
    const platformBefore = await ethers.provider.getBalance(platform.address);
    await expect(escrow.connect(buyerA).buyFull(id, { value: FULL }))
      .to.emit(escrow, "FullPurchased")
      .withArgs(id, buyerA.address, FULL);
    expect((await ethers.provider.getBalance(seller.address)) - sellerBefore).to.eq((FULL * 9500n) / 10000n);
    expect((await ethers.provider.getBalance(platform.address)) - platformBefore).to.eq((FULL * 500n) / 10000n);
    // Same buyer buying twice, and any later unlock, must revert.
    await expect(escrow.connect(buyerA).buyFull(id, { value: FULL })).to.be.revertedWithCustomError(
      escrow,
      "NotActive",
    );
    await expect(escrow.connect(buyerA).unlockLevel(id, 1, { value: L1 })).to.be.revertedWithCustomError(
      escrow,
      "NotActive",
    );
  });

  it("buyFull with fullPrice = 0 (auction-only listing) reverts NoFixedPrice", async function () {
    const { seller, buyerA, registry, escrow } = await deployAll();
    const id = await listIdea(registry, seller, { full: 0n });
    await expect(escrow.connect(buyerA).buyFull(id, { value: 0n })).to.be.revertedWithCustomError(
      escrow,
      "NoFixedPrice",
    );
  });

  it("feeBps = 0: seller receives 100%, platform receives nothing", async function () {
    const { platform, seller, buyerA, registry, escrow } = await deployAll();
    const id = await listIdea(registry, seller);
    await expect(escrow.setFeeBps(0)).to.emit(escrow, "FeeUpdated").withArgs(0);
    const sellerBefore = await ethers.provider.getBalance(seller.address);
    const platformBefore = await ethers.provider.getBalance(platform.address);
    await escrow.connect(buyerA).unlockLevel(id, 2, { value: L2 });
    expect((await ethers.provider.getBalance(seller.address)) - sellerBefore).to.eq(L2);
    expect(await ethers.provider.getBalance(platform.address)).to.eq(platformBefore);
  });

  it("feeBps cap: 2000 accepted (80/20 split), 2001 and non-platform revert", async function () {
    const { platform, seller, buyerA, registry, escrow } = await deployAll();
    const id = await listIdea(registry, seller);
    await expect(escrow.connect(seller).setFeeBps(100)).to.be.revertedWith("only platform");
    await expect(escrow.setFeeBps(2001)).to.be.revertedWith("fee too high");
    await escrow.setFeeBps(2000);
    expect(await escrow.feeBps()).to.eq(2000n);
    const sellerBefore = await ethers.provider.getBalance(seller.address);
    const platformBefore = await ethers.provider.getBalance(platform.address);
    await escrow.connect(buyerA).unlockLevel(id, 2, { value: L2 });
    expect((await ethers.provider.getBalance(seller.address)) - sellerBefore).to.eq((L2 * 8000n) / 10000n);
    expect((await ethers.provider.getBalance(platform.address)) - platformBefore).to.eq((L2 * 2000n) / 10000n);
  });

  it("setAuctionContract guards: non-platform, zero address, double-set", async function () {
    const { platform, seller, registry, auction } = await deployAll();
    const fresh = await ethers.deployContract("EscrowManager", [await registry.getAddress(), platform.address]);
    await expect(fresh.connect(seller).setAuctionContract(await auction.getAddress())).to.be.revertedWith(
      "only platform",
    );
    await expect(fresh.setAuctionContract(ethers.ZeroAddress)).to.be.revertedWith("zero auction");
    await fresh.setAuctionContract(await auction.getAddress());
    await expect(fresh.setAuctionContract(await auction.getAddress())).to.be.revertedWith("auction already set");
  });

  it("withdrawPending with nothing pending reverts", async function () {
    const { buyerA, escrow } = await deployAll();
    await expect(escrow.connect(buyerA).withdrawPending()).to.be.revertedWith("nothing pending");
  });

  it("settleAuction from the auction contract: zero value and re-settle revert, valid settle splits 95/5", async function () {
    const { platform, seller, buyerA, registry, escrow, auction } = await deployAll();
    const id = await listIdea(registry, seller);
    const auctionAddress = await auction.getAddress();
    await ethers.provider.send("hardhat_impersonateAccount", [auctionAddress]);
    await ethers.provider.send("hardhat_setBalance", [auctionAddress, "0x" + ethers.parseEther("10").toString(16)]);
    try {
      const asAuction = await ethers.getSigner(auctionAddress);
      await expect(escrow.connect(asAuction).settleAuction(id, buyerA.address, { value: 0n })).to.be.revertedWith(
        "zero settlement",
      );
      const amount = ethers.parseEther("0.1");
      const sellerBefore = await ethers.provider.getBalance(seller.address);
      const platformBefore = await ethers.provider.getBalance(platform.address);
      await escrow.connect(asAuction).settleAuction(id, buyerA.address, { value: amount });
      expect((await ethers.provider.getBalance(seller.address)) - sellerBefore).to.eq((amount * 9500n) / 10000n);
      expect((await ethers.provider.getBalance(platform.address)) - platformBefore).to.eq((amount * 500n) / 10000n);
      expect(await registry.accessLevel(id, buyerA.address)).to.eq(3n);
      await expect(
        escrow.connect(asAuction).settleAuction(id, buyerA.address, { value: amount }),
      ).to.be.revertedWithCustomError(escrow, "NotActive");
    } finally {
      await ethers.provider.send("hardhat_stopImpersonatingAccount", [auctionAddress]);
    }
  });
});

describe("Pull-payment and reentrancy (helper actor)", function () {
  it("rejecting seller: unlock proceeds go to pendingWithdrawals, withdraw pays exactly once", async function () {
    const { platform, buyerA, registry, escrow } = await deployAll();
    const helper = await deployHelper(); // acceptPayments = false by default
    const helperAddress = await helper.getAddress();
    const contentHash = ethers.keccak256(ethers.toUtf8Bytes("helper idea"));
    const hookHash = ethers.keccak256(ethers.toUtf8Bytes("helper hook"));
    await helper.list(await registry.getAddress(), contentHash, hookHash, L1, L2, FULL, { value: LISTING_FEE });
    expect((await registry.getIdea(1n)).creator).to.eq(helperAddress);

    const platformBefore = await ethers.provider.getBalance(platform.address);
    await escrow.connect(buyerA).unlockLevel(1n, 2, { value: L2 });
    const sellerAmount = (L2 * 9500n) / 10000n;
    expect(await escrow.pendingWithdrawals(helperAddress)).to.eq(sellerAmount);
    expect(await ethers.provider.getBalance(helperAddress)).to.eq(0n);
    expect((await ethers.provider.getBalance(platform.address)) - platformBefore).to.eq((L2 * 500n) / 10000n);
    expect(await registry.accessLevel(1n, buyerA.address)).to.eq(2n);

    await helper.setAccept(true);
    await helper.withdraw(await escrow.getAddress());
    expect(await ethers.provider.getBalance(helperAddress)).to.eq(sellerAmount);
    expect(await escrow.pendingWithdrawals(helperAddress)).to.eq(0n);
    await expect(helper.withdraw(await escrow.getAddress())).to.be.revertedWith("nothing pending");
  });

  it("rejecting platform: fee goes to pendingWithdrawals instead of being lost", async function () {
    const { platform, seller, buyerA } = await deployAll();
    // Registry platform is an EOA (listing fee push must succeed there);
    // escrow platform is a contract with no receive(), so the fee push fails.
    const registry = await ethers.deployContract("IdeaRegistry", [platform.address, LISTING_FEE]);
    const escrow = await ethers.deployContract("EscrowManager", [
      await registry.getAddress(),
      await registry.getAddress(),
    ]);
    await registry.setEscrowManager(await escrow.getAddress());
    const id = await listIdea(registry, seller);
    const sellerBefore = await ethers.provider.getBalance(seller.address);
    await escrow.connect(buyerA).unlockLevel(id, 2, { value: L2 });
    expect((await ethers.provider.getBalance(seller.address)) - sellerBefore).to.eq((L2 * 9500n) / 10000n);
    expect(await escrow.pendingWithdrawals(await registry.getAddress())).to.eq((L2 * 500n) / 10000n);
    expect(await ethers.provider.getBalance(await escrow.getAddress())).to.eq((L2 * 500n) / 10000n);
  });

  it("reentrancy: seller receive() reentering unlockLevel fails, outer unlock succeeds", async function () {
    const { seller, buyerA, registry, escrow } = await deployAll();
    const helper = await deployHelper();
    const helperAddress = await helper.getAddress();
    await helper.setAccept(true);
    const contentHash = ethers.keccak256(ethers.toUtf8Bytes("helper idea"));
    const hookHash = ethers.keccak256(ethers.toUtf8Bytes("helper hook"));
    await helper.list(await registry.getAddress(), contentHash, hookHash, L1, L2, FULL, { value: LISTING_FEE });
    const otherId = await listIdea(registry, seller); // idea 2, owned by EOA seller
    // Fund the helper so the reentrant unlock could pay if the guard failed.
    await seller.sendTransaction({ to: helperAddress, value: L1 });
    const reenterData = escrow.interface.encodeFunctionData("unlockLevel", [otherId, 1]);
    await helper.armReenter(await escrow.getAddress(), reenterData, L1);

    await escrow.connect(buyerA).unlockLevel(1n, 1, { value: L1 });
    expect(await helper.reenterSucceeded()).to.eq(false);
    expect(await registry.accessLevel(otherId, helperAddress)).to.eq(0n);
    expect(await registry.accessLevel(1n, buyerA.address)).to.eq(1n);
    // Helper kept its funding and received exactly the 95% seller share.
    expect(await ethers.provider.getBalance(helperAddress)).to.eq(L1 + (L1 * 9500n) / 10000n);
  });

  it("reentrancy: withdrawPending reentered from receive() still pays exactly once", async function () {
    const { buyerA, registry, escrow } = await deployAll();
    const helper = await deployHelper();
    const helperAddress = await helper.getAddress();
    const contentHash = ethers.keccak256(ethers.toUtf8Bytes("helper idea"));
    const hookHash = ethers.keccak256(ethers.toUtf8Bytes("helper hook"));
    await helper.list(await registry.getAddress(), contentHash, hookHash, L1, L2, FULL, { value: LISTING_FEE });
    await escrow.connect(buyerA).unlockLevel(1n, 2, { value: L2 });
    const pending = await escrow.pendingWithdrawals(helperAddress);
    expect(pending).to.eq((L2 * 9500n) / 10000n);

    await helper.setAccept(true);
    const reenterData = escrow.interface.encodeFunctionData("withdrawPending", []);
    await helper.armReenter(await escrow.getAddress(), reenterData, 0n);
    await helper.withdraw(await escrow.getAddress());
    expect(await helper.reenterSucceeded()).to.eq(false);
    expect(await ethers.provider.getBalance(helperAddress)).to.eq(pending);
    expect(await escrow.pendingWithdrawals(helperAddress)).to.eq(0n);
  });
});

describe("ConfidentialAuction branches", function () {
  it("createAuction guards: non-seller, zero duration, sold idea; stored fields readable", async function () {
    const { seller, buyerA, registry, escrow, auction } = await deployAll();
    const id = await listIdea(registry, seller);
    await expect(auction.connect(buyerA).createAuction(id, 60, COLLATERAL, 100_000)).to.be.revertedWithCustomError(
      auction,
      "NotSeller",
    );
    await expect(auction.connect(seller).createAuction(id, 0, COLLATERAL, 100_000)).to.be.revertedWith(
      "zero duration",
    );
    await expect(auction.connect(seller).createAuction(id, 60, COLLATERAL, 100_000)).to.emit(
      auction,
      "AuctionCreated",
    );
    const view = await auction.getAuction(1n);
    expect(view.ideaId).to.eq(id);
    expect(view.seller).to.eq(seller.address);
    expect(view.collateral).to.eq(COLLATERAL);
    expect(view.reserveCents).to.eq(100_000n);
    expect(view.closed).to.eq(false);
    expect(view.settled).to.eq(false);
    expect(view.cancelled).to.eq(false);
    expect(view.bidderCount).to.eq(0n);

    const soldId = await listIdea(registry, seller);
    await escrow.connect(buyerA).buyFull(soldId, { value: FULL });
    await expect(auction.connect(seller).createAuction(soldId, 60, COLLATERAL, 100_000)).to.be.revertedWith(
      "idea not active",
    );
  });

  it("placeBid guards: seller cannot bid, wrong collateral (under and over) reverts", async function () {
    const { seller, buyerA, auction, auctionId } = await setupAuction();
    const auctionAddress = await auction.getAddress();
    const encSeller = await fhevm.helpers.encryptUint64({
      value: 200_000n,
      contractAddress: auctionAddress,
      userAddress: seller.address,
    });
    await expect(
      auction.connect(seller).placeBid(auctionId, encSeller.externalEuint64, encSeller.inputProof, {
        value: COLLATERAL,
      }),
    ).to.be.revertedWithCustomError(auction, "NotSeller");
    const enc = await fhevm.helpers.encryptUint64({
      value: 200_000n,
      contractAddress: auctionAddress,
      userAddress: buyerA.address,
    });
    await expect(
      auction.connect(buyerA).placeBid(auctionId, enc.externalEuint64, enc.inputProof, { value: COLLATERAL - 1n }),
    ).to.be.revertedWithCustomError(auction, "BadCollateral");
    await expect(
      auction.connect(buyerA).placeBid(auctionId, enc.externalEuint64, enc.inputProof, { value: COLLATERAL + 1n }),
    ).to.be.revertedWithCustomError(auction, "BadCollateral");
    expect(await auction.hasBid(auctionId, buyerA.address)).to.eq(false);
  });

  it("placeBid after endTime and on nonexistent auction reverts AuctionEnded", async function () {
    const { buyerA, auction, auctionId } = await setupAuction();
    await increaseTime(61);
    const enc = await fhevm.helpers.encryptUint64({
      value: 200_000n,
      contractAddress: await auction.getAddress(),
      userAddress: buyerA.address,
    });
    await expect(
      auction.connect(buyerA).placeBid(auctionId, enc.externalEuint64, enc.inputProof, { value: COLLATERAL }),
    ).to.be.revertedWithCustomError(auction, "AuctionEnded");
    await expect(
      auction.connect(buyerA).placeBid(999n, enc.externalEuint64, enc.inputProof, { value: COLLATERAL }),
    ).to.be.revertedWithCustomError(auction, "AuctionEnded");
  });

  it("close/settle/cancel state guards before end and before close; double close reverts", async function () {
    const { buyerA, auction, auctionId } = await setupAuction();
    await placeBid(auction, buyerA, auctionId, 200_000n);
    await expect(auction.closeAuction(auctionId)).to.be.revertedWithCustomError(auction, "AuctionNotEnded");
    await expect(auction.connect(buyerA).settle(auctionId, "0x", "0x", { value: 0n })).to.be.revertedWith(
      "not closed",
    );
    await expect(auction.cancelExpired(auctionId, "0x", "0x")).to.be.revertedWith("not closed");
    await increaseTime(61);
    await expect(auction.closeAuction(auctionId)).to.emit(auction, "AuctionClosed").withArgs(auctionId, 1n);
    await expect(auction.closeAuction(auctionId)).to.be.revertedWithCustomError(auction, "AlreadyClosed");
  });

  it("bidder views track order, hasBid and collateralOf", async function () {
    const { buyerA, buyerB, auction, auctionId } = await setupAuction();
    await placeBid(auction, buyerA, auctionId, 200_000n);
    await placeBid(auction, buyerB, auctionId, 300_000n);
    expect(await auction.bidderAt(auctionId, 0)).to.eq(buyerA.address);
    expect(await auction.bidderAt(auctionId, 1)).to.eq(buyerB.address);
    expect(await auction.hasBid(auctionId, buyerA.address)).to.eq(true);
    expect(await auction.collateralOf(auctionId, buyerB.address)).to.eq(COLLATERAL);
    expect((await auction.getAuction(auctionId)).bidderCount).to.eq(2n);
    expect(await ethers.provider.getBalance(await auction.getAddress())).to.eq(2n * COLLATERAL);
  });

  it("settle after settleWindow reverts; cancelExpired slashes winner, loser refunds in full", async function () {
    const { seller, buyerA, buyerB, buyerC, auction, auctionId } = await setupAuction();
    await placeBid(auction, buyerA, auctionId, 200_000n);
    await placeBid(auction, buyerB, auctionId, 500_000n);
    await increaseTime(61);
    const { cleartexts, proof } = await closeAndReveal(auction, auctionId);
    await increaseTime(SETTLE_WINDOW + 1);
    await expect(
      auction.connect(buyerB).settle(auctionId, cleartexts, proof, { value: 500_000n * WEI_PER_CENT }),
    ).to.be.revertedWithCustomError(auction, "SettleWindowExpired");

    const sellerBefore = await ethers.provider.getBalance(seller.address);
    await expect(auction.connect(buyerC).cancelExpired(auctionId, cleartexts, proof))
      .to.emit(auction, "AuctionCancelled")
      .withArgs(auctionId, buyerB.address, COLLATERAL);
    expect((await ethers.provider.getBalance(seller.address)) - sellerBefore).to.eq(COLLATERAL);
    expect(await auction.collateralOf(auctionId, buyerB.address)).to.eq(0n);
    await expect(auction.connect(buyerB).refundCollateral(auctionId)).to.be.revertedWith("nothing to refund");

    const loserBefore = await ethers.provider.getBalance(buyerA.address);
    const tx = await auction.connect(buyerA).refundCollateral(auctionId);
    const receipt = await tx.wait();
    const gas = receipt.gasUsed * receipt.gasPrice;
    expect((await ethers.provider.getBalance(buyerA.address)) - loserBefore + gas).to.eq(COLLATERAL);
    expect(await ethers.provider.getBalance(await auction.getAddress())).to.eq(0n);
  });

  it("cancelExpired while settle window is still open reverts SettleWindowOpen", async function () {
    const { buyerA, auction, auctionId } = await setupAuction();
    await placeBid(auction, buyerA, auctionId, 200_000n);
    await increaseTime(61);
    const { cleartexts, proof } = await closeAndReveal(auction, auctionId);
    await expect(auction.cancelExpired(auctionId, cleartexts, proof)).to.be.revertedWithCustomError(
      auction,
      "SettleWindowOpen",
    );
    expect((await auction.getAuction(auctionId)).cancelled).to.eq(false);
  });

  it("double-settle reverts AlreadySettled; cancel after settle reverts AlreadySettled", async function () {
    const { buyerA, auction, auctionId } = await setupAuction();
    await placeBid(auction, buyerA, auctionId, 200_000n);
    await increaseTime(61);
    const { cleartexts, proof } = await closeAndReveal(auction, auctionId);
    const payment = 200_000n * WEI_PER_CENT;
    await auction.connect(buyerA).settle(auctionId, cleartexts, proof, { value: payment });
    await expect(
      auction.connect(buyerA).settle(auctionId, cleartexts, proof, { value: payment }),
    ).to.be.revertedWithCustomError(auction, "AlreadySettled");
    await increaseTime(SETTLE_WINDOW + 1);
    await expect(auction.cancelExpired(auctionId, cleartexts, proof)).to.be.revertedWithCustomError(
      auction,
      "AlreadySettled",
    );
  });

  it("settle after cancel reverts AlreadyCancelled; double cancel reverts AlreadyCancelled", async function () {
    const { buyerA, auction, auctionId } = await setupAuction();
    await placeBid(auction, buyerA, auctionId, 200_000n);
    await increaseTime(61);
    const { cleartexts, proof } = await closeAndReveal(auction, auctionId);
    await increaseTime(SETTLE_WINDOW + 1);
    await auction.cancelExpired(auctionId, cleartexts, proof);
    await expect(auction.cancelExpired(auctionId, cleartexts, proof)).to.be.revertedWithCustomError(
      auction,
      "AlreadyCancelled",
    );
    await expect(
      auction.connect(buyerA).settle(auctionId, cleartexts, proof, { value: 200_000n * WEI_PER_CENT }),
    ).to.be.revertedWithCustomError(auction, "AlreadyCancelled");
  });

  it("loser attempting to settle with the real proof reverts WinnerMismatch", async function () {
    const { buyerA, buyerB, auction, auctionId } = await setupAuction();
    await placeBid(auction, buyerA, auctionId, 200_000n);
    await placeBid(auction, buyerB, auctionId, 500_000n);
    await increaseTime(61);
    const { cleartexts, proof, winnerIndex } = await closeAndReveal(auction, auctionId);
    expect(winnerIndex).to.eq(1n);
    await expect(
      auction.connect(buyerA).settle(auctionId, cleartexts, proof, { value: 500_000n * WEI_PER_CENT }),
    ).to.be.revertedWithCustomError(auction, "WinnerMismatch");
    expect((await auction.getAuction(auctionId)).settled).to.eq(false);
  });

  it("collateral refunds: blocked before settle, winner and loser refund after, double refund reverts", async function () {
    const { buyerA, buyerB, stranger, auction, auctionId } = await setupAuction();
    await placeBid(auction, buyerA, auctionId, 200_000n);
    await placeBid(auction, buyerB, auctionId, 500_000n);
    await expect(auction.connect(buyerA).refundCollateral(auctionId)).to.be.revertedWith("not settled");
    await increaseTime(61);
    const { cleartexts, proof } = await closeAndReveal(auction, auctionId);
    await expect(auction.connect(buyerA).refundCollateral(auctionId)).to.be.revertedWith("not settled");
    await auction.connect(buyerB).settle(auctionId, cleartexts, proof, { value: 500_000n * WEI_PER_CENT });

    await expect(auction.connect(stranger).refundCollateral(auctionId)).to.be.revertedWith("nothing to refund");
    // Winner collateral is not consumed by settlement: refundable in full.
    await expect(auction.connect(buyerB).refundCollateral(auctionId))
      .to.emit(auction, "CollateralRefunded")
      .withArgs(auctionId, buyerB.address, COLLATERAL);
    await auction.connect(buyerA).refundCollateral(auctionId);
    await expect(auction.connect(buyerA).refundCollateral(auctionId)).to.be.revertedWith("nothing to refund");
    expect(await ethers.provider.getBalance(await auction.getAddress())).to.eq(0n);
  });

  it("tied bids: the first bidder wins (strict FHE.gt)", async function () {
    const { buyerA, buyerB, registry, auction, auctionId, ideaId } = await setupAuction();
    await placeBid(auction, buyerA, auctionId, 300_000n);
    await placeBid(auction, buyerB, auctionId, 300_000n);
    await increaseTime(61);
    const { winningCents, winnerIndex, cleartexts, proof } = await closeAndReveal(auction, auctionId);
    expect(winningCents).to.eq(300_000n);
    expect(winnerIndex).to.eq(0n);
    await auction.connect(buyerA).settle(auctionId, cleartexts, proof, { value: 300_000n * WEI_PER_CENT });
    expect(await registry.accessLevel(ideaId, buyerA.address)).to.eq(3n);
  });

  it("bid exactly at reserve settles; proceeds split 95/5 seller/platform", async function () {
    const { platform, seller, buyerA, auction, auctionId } = await setupAuction(100_000);
    await placeBid(auction, buyerA, auctionId, 100_000n);
    await increaseTime(61);
    const { cleartexts, proof } = await closeAndReveal(auction, auctionId);
    const payment = 100_000n * WEI_PER_CENT;
    const sellerBefore = await ethers.provider.getBalance(seller.address);
    const platformBefore = await ethers.provider.getBalance(platform.address);
    await expect(auction.connect(buyerA).settle(auctionId, cleartexts, proof, { value: payment }))
      .to.emit(auction, "AuctionSettled")
      .withArgs(auctionId, buyerA.address, payment);
    expect((await ethers.provider.getBalance(seller.address)) - sellerBefore).to.eq((payment * 9500n) / 10000n);
    expect((await ethers.provider.getBalance(platform.address)) - platformBefore).to.eq((payment * 500n) / 10000n);
  });

  it("zero-bid auction: cancelExpired with empty proof after window, nothing slashed", async function () {
    const { auction, auctionId } = await setupAuction();
    await increaseTime(61);
    await auction.closeAuction(auctionId);
    await expect(auction.cancelExpired(auctionId, "0x", "0x")).to.be.revertedWithCustomError(
      auction,
      "SettleWindowOpen",
    );
    await increaseTime(SETTLE_WINDOW + 1);
    await expect(auction.cancelExpired(auctionId, "0x", "0x"))
      .to.emit(auction, "AuctionCancelled")
      .withArgs(auctionId, ethers.ZeroAddress, 0n);
    expect((await auction.getAuction(auctionId)).cancelled).to.eq(true);
  });

  it("cancelExpired with forged cleartexts reverts and leaves auction un-cancelled", async function () {
    const { buyerA, buyerB, auction, auctionId } = await setupAuction();
    await placeBid(auction, buyerA, auctionId, 200_000n);
    await placeBid(auction, buyerB, auctionId, 500_000n);
    await increaseTime(61);
    const { cleartexts, proof } = await closeAndReveal(auction, auctionId);
    await increaseTime(SETTLE_WINDOW + 1);
    // Claim buyerA (index 0) won, reusing the real KMS proof: must fail.
    const forged = ethers.AbiCoder.defaultAbiCoder().encode(["uint64", "uint64"], [200_000n, 0n]);
    let reverted = false;
    try {
      await auction.cancelExpired(auctionId, forged, proof);
    } catch {
      reverted = true;
    }
    expect(reverted).to.eq(true);
    expect((await auction.getAuction(auctionId)).cancelled).to.eq(false);
    expect(await auction.collateralOf(auctionId, buyerB.address)).to.eq(COLLATERAL);
    // The honest cancel still works afterwards.
    await auction.cancelExpired(auctionId, cleartexts, proof);
    expect((await auction.getAuction(auctionId)).cancelled).to.eq(true);
  });

  it("reentrancy: refundCollateral reentered from receive() pays collateral exactly once", async function () {
    const { buyerB, auction, auctionId } = await setupAuction();
    const helper = await deployHelper();
    const helperAddress = await helper.getAddress();
    await helper.setAccept(true);
    const enc = await fhevm.helpers.encryptUint64({
      value: 200_000n,
      contractAddress: await auction.getAddress(),
      userAddress: helperAddress,
    });
    await helper.bid(await auction.getAddress(), auctionId, enc.externalEuint64, enc.inputProof, {
      value: COLLATERAL,
    });
    await placeBid(auction, buyerB, auctionId, 500_000n);
    await increaseTime(61);
    const { cleartexts, proof, winnerIndex } = await closeAndReveal(auction, auctionId);
    expect(winnerIndex).to.eq(1n);
    await auction.connect(buyerB).settle(auctionId, cleartexts, proof, { value: 500_000n * WEI_PER_CENT });

    const reenterData = auction.interface.encodeFunctionData("refundCollateral", [auctionId]);
    await helper.armReenter(await auction.getAddress(), reenterData, 0n);
    expect(await ethers.provider.getBalance(helperAddress)).to.eq(0n);
    await helper.refund(await auction.getAddress(), auctionId);
    expect(await helper.reenterSucceeded()).to.eq(false);
    expect(await ethers.provider.getBalance(helperAddress)).to.eq(COLLATERAL);
    expect(await auction.collateralOf(auctionId, helperAddress)).to.eq(0n);
  });
});
