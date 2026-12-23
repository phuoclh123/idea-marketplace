// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint64, ebool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984V3} from "./IERC7984V3.sol";

/// @title IdeaMarketplaceV3 — cUSDC (ERC-7984) confidential escrow unlock
///        with FHE-escrowed document keys. PARALLEL to v2: this contract is
///        a fresh registry+escrow because v2 IdeaRegistry.escrowManager is
///        set-once and cannot be repointed (see docs/CUSDC.md). It does not
///        read or modify any v2 contract, listing, or auction.
///
/// @notice How a purchase works
/// 1. LIST: the seller deposits the per-level AES-256 document keys as FHE
///    ciphertext at listing time: 3 levels x 4 euint64 chunks (big-endian
///    64-bit words of the 32-byte key), encrypted client-side for THIS
///    contract + seller in one input bundle. The contract stores only the
///    handles and grants ACL to itself (and back to the seller, who already
///    knows the plaintext, for recovery). No buyer can decrypt a chunk
///    until step 3. A keccak256 commitment of each 32-byte key is stored so
///    a buyer can prove a wrong key was deposited (dispute evidence).
///    Plaintext content / keys never go on-chain; only hashes, the
///    ciphertext URI, public tier prices (cUSDC base units, 6 decimals,
///    cumulative per tier like v2) and ciphertext handles are stored.
/// 2. OPEN: the buyer first calls `token.setOperator(this, until)` with a
///    SHORT expiry, then `openUnlock` with the payment amount encrypted
///    for this contract + buyer. The contract converts the input
///    (FHE.fromExternal, binding amount to this contract and buyer),
///    grants the token transient ACL, and pulls via the ERC-7984
///    `confidentialTransferFrom(from,to,euint64)` overload. ERC-7984
///    transfers cap silently at the buyer's balance, so the contract
///    computes `encPaidEnough = FHE.ge(transferred, price)` and makes ONLY
///    that boolean publicly decryptable. The amount itself stays encrypted.
///    Operator risk is bounded by construction: this contract only ever
///    pulls from `msg.sender` inside `openUnlock`, with an amount the
///    buyer encrypted themselves; no third party can spend a buyer's
///    operator grant through this contract. Buyers should still set a
///    short `until` (operator grants have no per-call amount cap).
/// 3. FINALIZE: anyone submits the KMS public-decryption proof for the
///    boolean (FHE.checkSignatures, same pattern as v2 settle). If the
///    payment was short, the exact encrypted amount pulled is refunded in
///    full. If it covered the price, the contract in one transaction:
///    grants the access level, ACL-grants the key chunks of every level
///    up to the purchased tier to the buyer (seller need not come online),
///    refunds any excess over the price, pays the platform fee and the
///    seller's immediate share, and retains a holdback percentage of the
///    seller share. Prices are public, so fee/holdback splits are exact
///    plaintext amounts paid from the pooled encrypted escrow balance;
///    per-escrow outflows never exceed that escrow's inflow
///    (fee + immediate + holdback + excess == amount pulled).
/// 4. HOLDBACK / TIMEOUTS:
///    - Reveal timeout: if nobody finalizes within `revealWindow`, anyone
///      can trigger a full refund to the buyer. Funds can never be stuck
///      waiting for a relayer/KMS reveal. Finalize after the deadline
///      reverts; the buyer simply re-opens.
///    - Holdback: after `holdbackWindow` undisputed, anyone releases the
///      holdback to the seller. During the window the buyer may dispute
///      (e.g. decrypted key hash != keyCommitment, or document hash !=
///      contentHash). The platform arbitrates; if the platform does not
///      resolve within `disputeWindow`, the holdback defaults back to the
///      buyer so funds are never trapped by platform inaction.
///    - Honest limit: ACL grants are irrevocable and the buyer has the
///      key from finalize, so a dispute can only claw back the holdback,
///      never un-deliver the content. The holdback is a warranty reserve,
///      not a full-refund escrow. Choose `holdbackBps` accordingly.
///
/// @dev Not deployed. Before deployment verify the ERC-7984 interface and
/// transferred-amount ACL semantics against the actual cUSDC contract
/// (see IERC7984V3.sol blocker note), then run a testnet end-to-end.
contract IdeaMarketplaceV3 is ZamaMultiChainConfig {
    uint8 public constant MAX_CATEGORY = 14;
    uint8 public constant LEVELS = 3;
    uint8 public constant CHUNKS_PER_KEY = 4; // 4 x 64-bit = AES-256 key

    struct Idea {
        address creator;
        bytes32 contentHash; // salted commitment of full document (v2 parity)
        bytes32 hookHash; // commitment of Level-0 public teaser
        string ciphertextURI; // IPFS URI of client-side ciphertext package
        uint8 category;
        uint64[3] prices; // cUSDC base units per tier, 0 = tier not offered
        bytes32[3] keyCommitments; // keccak256(32-byte AES key) per level
        uint64 createdAt;
        bool active;
        bool soldExclusive;
    }

    enum EscrowState {
        None,
        PendingReveal,
        Holdback,
        Disputed,
        Completed, // holdback released to seller (or zero holdback)
        Refunded, // full refund before access was granted
        DisputeRefunded // holdback returned to buyer after dispute
    }

    struct Escrow {
        address buyer;
        address seller;
        uint256 ideaId;
        uint8 level;
        uint64 price; // snapshot at open
        uint16 feeBps; // snapshot at open
        uint16 holdbackBps; // snapshot at open
        uint64 holdbackAmount; // set at finalize
        EscrowState state;
        uint64 revealDeadline;
        uint64 holdbackReleaseAt;
        uint64 disputeDeadline;
        euint64 encPaid; // exact amount pulled from buyer (encrypted)
        ebool encPaidEnough; // publicly decryptable boolean, amount stays hidden
    }

    IERC7984V3 public immutable token;
    address public immutable platform;
    uint64 public immutable revealWindow;
    uint64 public immutable holdbackWindow;
    uint64 public immutable disputeWindow;
    uint256 public feeBps; // platform fee, applies to future escrows only
    uint256 public holdbackBps; // seller-share holdback, future escrows only

    uint256 public nextIdeaId = 1;
    uint256 public nextEscrowId = 1;
    mapping(uint256 => Idea) private _ideas;
    /// ideaId => level (1..3) => 4 encrypted AES-key chunks deposited at list
    mapping(uint256 => mapping(uint8 => euint64[4])) private _keyChunks;
    /// ideaId => buyer => highest unlocked level (0 none .. 3 full)
    mapping(uint256 => mapping(address => uint8)) public accessLevel;
    mapping(uint256 => Escrow) private _escrows;
    /// keccak256(buyer, ideaId, level) => pending escrowId (0 = none)
    mapping(bytes32 => uint256) public pendingEscrowOf;

    bool private _locked;

    event IdeaListedV3(uint256 indexed ideaId, address indexed creator, uint8 category, bytes32 contentHash);
    event IdeaDeactivatedV3(uint256 indexed ideaId);
    event UnlockOpened(uint256 indexed escrowId, uint256 indexed ideaId, address indexed buyer, uint8 level, uint64 revealDeadline);
    event UnlockFinalized(uint256 indexed escrowId, uint256 indexed ideaId, address indexed buyer, uint8 level, uint64 holdbackAmount, uint64 holdbackReleaseAt);
    event UnlockRefunded(uint256 indexed escrowId, address indexed buyer, uint8 reason); // 0 short payment, 1 reveal timeout, 2 already has access / sold exclusive
    event HoldbackReleased(uint256 indexed escrowId, address indexed seller, uint64 amount);
    event HoldbackDisputed(uint256 indexed escrowId, address indexed buyer, uint64 disputeDeadline);
    event DisputeResolved(uint256 indexed escrowId, bool refundedToBuyer, uint64 amount);
    event FeeUpdatedV3(uint256 feeBps, uint256 holdbackBps);

    error Reentrant();
    error BadCategory();
    error NoPrice();
    error NotCreator();
    error NotActive();
    error BadLevel();
    error TierNotOffered();
    error AlreadyUnlocked();
    error PendingExists();
    error NotOperator();
    error BadState();
    error RevealWindowExpired();
    error RevealWindowOpen();
    error NotBuyer();
    error NotPlatform();
    error HoldbackNotReady();
    error DisputeWindowClosed();
    error DisputeWindowOpen();

    modifier nonReentrant() {
        if (_locked) revert Reentrant();
        _locked = true;
        _;
        _locked = false;
    }

    constructor(
        address token_,
        address platform_,
        uint256 feeBps_,
        uint256 holdbackBps_,
        uint64 revealWindow_,
        uint64 holdbackWindow_,
        uint64 disputeWindow_
    ) {
        require(token_ != address(0), "zero token");
        require(platform_ != address(0), "zero platform");
        require(feeBps_ <= 2000, "fee too high");
        require(holdbackBps_ <= 5000, "holdback too high");
        require(revealWindow_ >= 60 && revealWindow_ <= 90 days, "bad reveal window");
        require(holdbackWindow_ >= 60 && holdbackWindow_ <= 90 days, "bad holdback window");
        require(disputeWindow_ >= 60 && disputeWindow_ <= 90 days, "bad dispute window");
        token = IERC7984V3(token_);
        platform = platform_;
        feeBps = feeBps_;
        holdbackBps = holdbackBps_;
        revealWindow = revealWindow_;
        holdbackWindow = holdbackWindow_;
        disputeWindow = disputeWindow_;
    }

    function setFeeAndHoldbackBps(uint256 feeBps_, uint256 holdbackBps_) external {
        if (msg.sender != platform) revert NotPlatform();
        require(feeBps_ <= 2000, "fee too high");
        require(holdbackBps_ <= 5000, "holdback too high");
        feeBps = feeBps_;
        holdbackBps = holdbackBps_;
        emit FeeUpdatedV3(feeBps_, holdbackBps_);
    }

    /// @notice List an idea and escrow its document keys under FHE in the
    /// same transaction. `keyChunks` is 12 external handles ordered
    /// [level1 chunk0..3, level2 chunk0..3, level3 chunk0..3], encrypted
    /// in one bundle for this contract + msg.sender (one inputProof).
    /// Chunks for a tier priced 0 are still deposited (encrypt zeros) so
    /// the deposit is uniform; they are never ACL-granted to any buyer.
    /// Prices and key shares are immutable after listing (no bait-switch
    /// against pending escrows). No listing fee in V3 (deliberate: avoids
    /// a native-token or operator flow at list time; revisit for anti-spam).
    function listIdea(
        bytes32 contentHash,
        bytes32 hookHash,
        string calldata ciphertextURI,
        uint8 category,
        uint64[3] calldata prices,
        bytes32[3] calldata keyCommitments,
        externalEuint64[12] calldata keyChunks,
        bytes calldata inputProof
    ) external nonReentrant returns (uint256 ideaId) {
        if (category > MAX_CATEGORY) revert BadCategory();
        if (prices[0] == 0 && prices[1] == 0 && prices[2] == 0) revert NoPrice();
        ideaId = nextIdeaId++;
        Idea storage idea = _ideas[ideaId];
        idea.creator = msg.sender;
        idea.contentHash = contentHash;
        idea.hookHash = hookHash;
        idea.ciphertextURI = ciphertextURI;
        idea.category = category;
        idea.prices = prices;
        idea.keyCommitments = keyCommitments;
        idea.createdAt = uint64(block.timestamp);
        idea.active = true;
        accessLevel[ideaId][msg.sender] = 3;
        for (uint8 level = 1; level <= LEVELS; level++) {
            for (uint8 i = 0; i < CHUNKS_PER_KEY; i++) {
                euint64 chunk = FHE.fromExternal(keyChunks[(level - 1) * CHUNKS_PER_KEY + i], inputProof);
                FHE.allowThis(chunk);
                FHE.allow(chunk, msg.sender); // seller recovery; seller knows plaintext already
                _keyChunks[ideaId][level][i] = chunk;
            }
        }
        emit IdeaListedV3(ideaId, msg.sender, category, contentHash);
    }

    /// @notice Stop new purchases. Pending escrows are unaffected: their
    /// price/key snapshots still finalize or refund normally.
    function deactivate(uint256 ideaId) external {
        Idea storage idea = _ideas[ideaId];
        if (idea.creator != msg.sender) revert NotCreator();
        idea.active = false;
        emit IdeaDeactivatedV3(ideaId);
    }

    /// @notice Open a confidential unlock escrow. Buyer must have called
    /// `token.setOperator(address(this), until)` first, and encrypt the
    /// amount for this contract + buyer (typically exactly the tier price;
    /// any excess is refunded at finalize, any shortfall refunds in full).
    function openUnlock(
        uint256 ideaId,
        uint8 level,
        externalEuint64 encAmount,
        bytes calldata inputProof
    ) external nonReentrant returns (uint256 escrowId) {
        if (level < 1 || level > LEVELS) revert BadLevel();
        Idea storage idea = _ideas[ideaId];
        if (!idea.active || idea.soldExclusive) revert NotActive();
        if (msg.sender == idea.creator) revert AlreadyUnlocked();
        uint64 price = idea.prices[level - 1];
        if (price == 0) revert TierNotOffered();
        if (accessLevel[ideaId][msg.sender] >= level) revert AlreadyUnlocked();
        bytes32 pendingKey = keccak256(abi.encode(msg.sender, ideaId, level));
        if (pendingEscrowOf[pendingKey] != 0) revert PendingExists();
        if (!token.isOperator(msg.sender, address(this))) revert NotOperator();

        euint64 amount = FHE.fromExternal(encAmount, inputProof);
        FHE.allowTransient(amount, address(token));
        euint64 transferred = token.confidentialTransferFrom(msg.sender, address(this), amount);
        FHE.allowThis(transferred);
        ebool paidEnough = FHE.ge(transferred, price);
        FHE.allowThis(paidEnough);
        FHE.makePubliclyDecryptable(paidEnough);

        escrowId = nextEscrowId++;
        Escrow storage e = _escrows[escrowId];
        e.buyer = msg.sender;
        e.seller = idea.creator;
        e.ideaId = ideaId;
        e.level = level;
        e.price = price;
        e.feeBps = uint16(feeBps);
        e.holdbackBps = uint16(holdbackBps);
        e.state = EscrowState.PendingReveal;
        e.revealDeadline = uint64(block.timestamp) + revealWindow;
        e.encPaid = transferred;
        e.encPaidEnough = paidEnough;
        pendingEscrowOf[pendingKey] = escrowId;
        emit UnlockOpened(escrowId, ideaId, msg.sender, level, e.revealDeadline);
    }

    /// @notice Finalize with the KMS-verified public decryption of the
    /// paid-enough boolean. Callable by anyone (buyer, seller, relayer).
    function finalizeUnlock(
        uint256 escrowId,
        bytes calldata abiEncodedCleartexts,
        bytes calldata decryptionProof
    ) external nonReentrant {
        Escrow storage e = _escrows[escrowId];
        if (e.state != EscrowState.PendingReveal) revert BadState();
        if (block.timestamp > e.revealDeadline) revert RevealWindowExpired();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = ebool.unwrap(e.encPaidEnough);
        FHE.checkSignatures(handles, abiEncodedCleartexts, decryptionProof);
        bool paidEnough = abi.decode(abiEncodedCleartexts, (bool));

        Idea storage idea = _ideas[e.ideaId];
        bool alreadyHas = accessLevel[e.ideaId][e.buyer] >= e.level;
        bool exclusiveGone = e.level == 3 && idea.soldExclusive;
        _clearPending(e);
        if (!paidEnough || alreadyHas || exclusiveGone) {
            e.state = EscrowState.Refunded;
            _payEncrypted(e.buyer, e.encPaid);
            emit UnlockRefunded(escrowId, e.buyer, !paidEnough ? 0 : 2);
            return;
        }

        _grantAccessAndKeys(e, idea);
        uint64 holdback = _splitAndPay(e);
        emit UnlockFinalized(escrowId, e.ideaId, e.buyer, e.level, holdback, e.holdbackReleaseAt);
    }

    /// @notice Reveal-timeout refund: nobody finalized in time, so the
    /// exact amount pulled goes back to the buyer. Anyone may trigger.
    function refundOnRevealTimeout(uint256 escrowId) external nonReentrant {
        Escrow storage e = _escrows[escrowId];
        if (e.state != EscrowState.PendingReveal) revert BadState();
        if (block.timestamp <= e.revealDeadline) revert RevealWindowOpen();
        _clearPending(e);
        e.state = EscrowState.Refunded;
        _payEncrypted(e.buyer, e.encPaid);
        emit UnlockRefunded(escrowId, e.buyer, 1);
    }

    /// @notice Buyer disputes during the holdback window (wrong key /
    /// content mismatch). Freezes the holdback pending arbitration.
    function disputeHoldback(uint256 escrowId) external {
        Escrow storage e = _escrows[escrowId];
        if (e.state != EscrowState.Holdback) revert BadState();
        if (msg.sender != e.buyer) revert NotBuyer();
        if (block.timestamp >= e.holdbackReleaseAt) revert DisputeWindowClosed();
        e.state = EscrowState.Disputed;
        e.disputeDeadline = uint64(block.timestamp) + disputeWindow;
        emit HoldbackDisputed(escrowId, e.buyer, e.disputeDeadline);
    }

    /// @notice Platform arbitration. Only the holdback is at stake; the
    /// buyer already holds the key (ACL grants cannot be revoked).
    function resolveDispute(uint256 escrowId, bool refundToBuyer) external nonReentrant {
        if (msg.sender != platform) revert NotPlatform();
        Escrow storage e = _escrows[escrowId];
        if (e.state != EscrowState.Disputed) revert BadState();
        uint64 amount = e.holdbackAmount;
        e.holdbackAmount = 0;
        e.state = refundToBuyer ? EscrowState.DisputeRefunded : EscrowState.Completed;
        _pay(refundToBuyer ? e.buyer : e.seller, amount);
        emit DisputeResolved(escrowId, refundToBuyer, amount);
    }

    /// @notice Platform inaction must not trap funds: after the dispute
    /// window the holdback defaults back to the buyer. Anyone may trigger.
    function claimDisputeTimeout(uint256 escrowId) external nonReentrant {
        Escrow storage e = _escrows[escrowId];
        if (e.state != EscrowState.Disputed) revert BadState();
        if (block.timestamp <= e.disputeDeadline) revert DisputeWindowOpen();
        uint64 amount = e.holdbackAmount;
        e.holdbackAmount = 0;
        e.state = EscrowState.DisputeRefunded;
        _pay(e.buyer, amount);
        emit DisputeResolved(escrowId, true, amount);
    }

    /// @notice Release an undisputed holdback to the seller after the
    /// holdback window. Anyone may trigger; seller need not be online.
    function releaseHoldback(uint256 escrowId) external nonReentrant {
        Escrow storage e = _escrows[escrowId];
        if (e.state != EscrowState.Holdback) revert BadState();
        if (block.timestamp < e.holdbackReleaseAt) revert HoldbackNotReady();
        uint64 amount = e.holdbackAmount;
        e.holdbackAmount = 0;
        e.state = EscrowState.Completed;
        _pay(e.seller, amount);
        emit HoldbackReleased(escrowId, e.seller, amount);
    }

    function _grantAccessAndKeys(Escrow storage e, Idea storage idea) internal {
        if (e.level > accessLevel[e.ideaId][e.buyer]) {
            accessLevel[e.ideaId][e.buyer] = e.level;
        }
        for (uint8 level = 1; level <= e.level; level++) {
            for (uint8 i = 0; i < CHUNKS_PER_KEY; i++) {
                FHE.allow(_keyChunks[e.ideaId][level][i], e.buyer);
            }
        }
        if (e.level == 3) {
            idea.soldExclusive = true;
            idea.active = false;
        }
    }

    function _splitAndPay(Escrow storage e) internal returns (uint64 holdback) {
        uint64 fee = uint64((uint256(e.price) * e.feeBps) / 10_000);
        uint64 sellerGross = e.price - fee;
        holdback = uint64((uint256(sellerGross) * e.holdbackBps) / 10_000);
        e.holdbackAmount = holdback;
        e.holdbackReleaseAt = uint64(block.timestamp) + holdbackWindow;
        e.state = holdback > 0 ? EscrowState.Holdback : EscrowState.Completed;
        // Excess over price back to buyer (exact encrypted difference;
        // paidEnough guarantees no underflow).
        euint64 excess = FHE.sub(e.encPaid, e.price);
        FHE.allowThis(excess);
        _payEncrypted(e.buyer, excess);
        _pay(platform, fee);
        _pay(e.seller, sellerGross - holdback);
    }

    function _clearPending(Escrow storage e) internal {
        pendingEscrowOf[keccak256(abi.encode(e.buyer, e.ideaId, e.level))] = 0;
    }

    /// @dev Pay an exact plaintext amount (fee/split/holdback; prices are
    /// public) from the pooled encrypted escrow balance.
    function _pay(address to, uint64 amount) internal {
        if (amount == 0) return;
        euint64 enc = FHE.asEuint64(amount);
        FHE.allowThis(enc);
        FHE.allowTransient(enc, address(token));
        token.confidentialTransfer(to, enc);
    }

    /// @dev Pay an encrypted amount this contract holds ACL for
    /// (full refund / excess refund).
    function _payEncrypted(address to, euint64 amount) internal {
        FHE.allowTransient(amount, address(token));
        token.confidentialTransfer(to, amount);
    }

    function getIdea(uint256 ideaId) external view returns (Idea memory) {
        return _ideas[ideaId];
    }

    function getEscrow(uint256 escrowId)
        external
        view
        returns (
            address buyer,
            address seller,
            uint256 ideaId,
            uint8 level,
            uint64 price,
            uint64 holdbackAmount,
            EscrowState state,
            uint64 revealDeadline,
            uint64 holdbackReleaseAt,
            uint64 disputeDeadline,
            euint64 encPaid,
            ebool encPaidEnough
        )
    {
        Escrow storage e = _escrows[escrowId];
        return (
            e.buyer, e.seller, e.ideaId, e.level, e.price, e.holdbackAmount,
            e.state, e.revealDeadline, e.holdbackReleaseAt, e.disputeDeadline,
            e.encPaid, e.encPaidEnough
        );
    }

    /// @notice Encrypted key chunk handle. Decryptable only by ACL holders:
    /// this contract, the seller, and buyers granted at finalize.
    function keyChunk(uint256 ideaId, uint8 level, uint8 index) external view returns (euint64) {
        require(level >= 1 && level <= LEVELS && index < CHUNKS_PER_KEY, "bad chunk");
        return _keyChunks[ideaId][level][index];
    }
}
