// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint64, ebool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984V3} from "./IERC7984V3.sol";

/// @title ConfidentialAuctionV3 — sealed-bid auction settled in cUSDC (ERC-7984).
/// @notice Parallel to v2 (which settles in public tBNB and whose evidence is
/// untouched). Everything monetary here is confidential:
///  - Bids are euint64 cUSDC base units, compared homomorphically.
///  - Collateral is pulled in cUSDC at bid time. ERC-7984 transfers cap
///    silently at balance, so a bid only counts homomorphically when the
///    full collateral actually arrived: effectiveBid = select(collateral
///    enough, bid, 0). An under-collateralised "whale" bid can never win
///    or grief the auction, and no per-bid reveal is needed.
///  - At close ONLY the winner index and a meets-reserve boolean become
///    publicly decryptable. The winning amount is NEVER revealed: the
///    winner pays an encrypted amount and the contract checks
///    paid >= encHighestBid homomorphically, revealing only that boolean.
///  - Settlement splits 95/5 (fee configurable) with a holdback warranty
///    reserve, all as encrypted transfers computed from the still-sealed
///    winning amount. Excess over the winning amount is refunded encrypted.
///  - Document keys (3 levels x 4 euint64 chunks) are escrowed under FHE at
///    auction creation; the winner is ACL-granted every level at settlement
///    finalisation, so the seller need not come online (v3 unlock parity).
///  - Losers reclaim their exact encrypted collateral; a winner who does
///    not settle in time forfeits collateral to the seller (encrypted).
/// Honest limits: bidder addresses, timing, reserve and collateral size are
/// public metadata; ACL grants are irrevocable so a dispute can only claw
/// back the holdback; no independent audit yet.
contract ConfidentialAuctionV3 is ZamaMultiChainConfig {
    uint8 public constant MAX_CATEGORY = 14;
    uint8 public constant LEVELS = 3;
    uint8 public constant CHUNKS_PER_KEY = 4;
    /// Bid cap (cUSDC base units, 6dp = 1e9 cUSDC) so fee/holdback
    /// multiplication can never overflow euint64.
    uint64 public constant MAX_BID = 1_000_000_000_000_000;

    enum AuctionState {
        None,
        Open,
        ClosedPendingReveal, // closeAuction called, KMS reveal not yet submitted
        AwaitingSettlement, // winner revealed, meets reserve, winner must pay
        PendingSettlement, // payment pulled, paid-enough boolean awaiting KMS
        Holdback, // settled, holdback retained
        Disputed,
        Completed,
        BelowReserve, // closed, reserve not met, collateral refundable
        Cancelled // winner defaulted, collateral slashed, losers refundable
    }

    struct Auction {
        address seller;
        bytes32 contentHash;
        bytes32 hookHash;
        string ciphertextURI;
        uint8 category;
        uint64 reserve; // public, cUSDC base units
        uint64 collateral; // public, cUSDC base units, per bidder
        uint64 endTime;
        uint64 settleDeadline;
        uint64 paymentDeadline;
        uint64 holdbackReleaseAt;
        uint64 disputeDeadline;
        uint64 closeRevealDeadline;
        AuctionState state;
        address winner; // set at reveal, only if reserve met
        address[] bidders;
        bytes32[3] keyCommitments;
        euint64 encHighestBid; // never made publicly decryptable
        euint64 encWinnerIndex;
        ebool encMeetsReserve;
        euint64 encPaid;
        ebool encPaidEnough;
        euint64 encHoldback;
    }

    IERC7984V3 public immutable token;
    address public immutable platform;
    uint64 public immutable settleWindow;
    uint64 public immutable revealWindow;
    uint64 public immutable holdbackWindow;
    uint64 public immutable disputeWindow;
    uint256 public feeBps;
    uint256 public holdbackBps;

    uint256 public nextAuctionId = 1;
    mapping(uint256 => Auction) private _auctions;
    mapping(uint256 => mapping(uint8 => euint64[4])) private _keyChunks;
    mapping(uint256 => mapping(address => bool)) public hasBid;
    mapping(uint256 => mapping(address => euint64)) private _encCollateralOf;
    mapping(uint256 => mapping(address => bool)) public collateralClaimed;
    mapping(uint256 => mapping(address => uint8)) public accessLevel;

    bool private _locked;

    event AuctionCreatedV3(uint256 indexed auctionId, address indexed seller, uint64 endTime, uint64 reserve, uint64 collateral);
    event BidPlacedV3(uint256 indexed auctionId, address indexed bidder); // no amount
    event AuctionClosedV3(uint256 indexed auctionId, uint256 bidderCount);
    event AuctionRevealedV3(uint256 indexed auctionId, address indexed winner, bool meetsReserve);
    event SettlementOpenedV3(uint256 indexed auctionId, address indexed winner, uint64 paymentDeadline);
    event AuctionSettledV3(uint256 indexed auctionId, address indexed winner); // no amount: winning bid stays sealed
    event SettlementRefundedV3(uint256 indexed auctionId, address indexed winner, uint8 reason); // 0 short payment, 1 reveal timeout
    event CollateralRefundedV3(uint256 indexed auctionId, address indexed bidder);
    event AuctionCancelledV3(uint256 indexed auctionId, address indexed winner);
    event HoldbackReleasedV3(uint256 indexed auctionId, address indexed seller);
    event HoldbackDisputedV3(uint256 indexed auctionId, address indexed winner, uint64 disputeDeadline);
    event DisputeResolvedV3(uint256 indexed auctionId, bool refundedToWinner);
    event FeeUpdatedAuctionV3(uint256 feeBps, uint256 holdbackBps);

    error Reentrant();
    error BadCategory();
    error BadParams();
    error NotSeller();
    error AuctionEnded();
    error AuctionNotEnded();
    error AlreadyBid();
    error NotOperator();
    error BadState();
    error NotWinner();
    error NotPlatform();
    error SettleWindowExpired();
    error SettleWindowOpen();
    error RevealWindowExpired();
    error RevealWindowOpen();
    error HoldbackNotReady();
    error DisputeWindowClosed();
    error DisputeWindowOpen();
    error NothingToRefund();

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
        uint64 settleWindow_,
        uint64 revealWindow_,
        uint64 holdbackWindow_,
        uint64 disputeWindow_
    ) {
        require(token_ != address(0) && platform_ != address(0), "zero address");
        require(feeBps_ <= 2000 && holdbackBps_ <= 5000, "bps too high");
        require(settleWindow_ >= 60 && settleWindow_ <= 90 days, "bad settle window");
        require(revealWindow_ >= 60 && revealWindow_ <= 90 days, "bad reveal window");
        require(holdbackWindow_ >= 60 && holdbackWindow_ <= 90 days, "bad holdback window");
        require(disputeWindow_ >= 60 && disputeWindow_ <= 90 days, "bad dispute window");
        token = IERC7984V3(token_);
        platform = platform_;
        feeBps = feeBps_;
        holdbackBps = holdbackBps_;
        settleWindow = settleWindow_;
        revealWindow = revealWindow_;
        holdbackWindow = holdbackWindow_;
        disputeWindow = disputeWindow_;
    }

    function setFeeAndHoldbackBps(uint256 feeBps_, uint256 holdbackBps_) external {
        if (msg.sender != platform) revert NotPlatform();
        require(feeBps_ <= 2000 && holdbackBps_ <= 5000, "bps too high");
        feeBps = feeBps_;
        holdbackBps = holdbackBps_;
        emit FeeUpdatedAuctionV3(feeBps_, holdbackBps_);
    }

    /// @notice Create an auction and escrow the document keys under FHE in
    /// the same transaction (12 chunks, one input bundle for this contract
    /// + seller, exactly like IdeaMarketplaceV3.listIdea).
    function createAuction(
        bytes32 contentHash,
        bytes32 hookHash,
        string calldata ciphertextURI,
        uint8 category,
        uint64 durationSeconds,
        uint64 reserve,
        uint64 collateral,
        bytes32[3] calldata keyCommitments,
        externalEuint64[12] calldata keyChunks,
        bytes calldata inputProof
    ) external nonReentrant returns (uint256 auctionId) {
        if (category > MAX_CATEGORY) revert BadCategory();
        if (durationSeconds < 60 || durationSeconds > 90 days) revert BadParams();
        if (reserve == 0 || reserve > MAX_BID || collateral == 0 || collateral > MAX_BID) revert BadParams();
        auctionId = nextAuctionId++;
        Auction storage a = _auctions[auctionId];
        a.seller = msg.sender;
        a.contentHash = contentHash;
        a.hookHash = hookHash;
        a.ciphertextURI = ciphertextURI;
        a.category = category;
        a.reserve = reserve;
        a.collateral = collateral;
        a.endTime = uint64(block.timestamp) + durationSeconds;
        a.state = AuctionState.Open;
        a.keyCommitments = keyCommitments;
        a.encHighestBid = FHE.asEuint64(0);
        a.encWinnerIndex = FHE.asEuint64(0);
        FHE.allowThis(a.encHighestBid);
        FHE.allowThis(a.encWinnerIndex);
        accessLevel[auctionId][msg.sender] = 3;
        for (uint8 level = 1; level <= LEVELS; level++) {
            for (uint8 i = 0; i < CHUNKS_PER_KEY; i++) {
                euint64 chunk = FHE.fromExternal(keyChunks[(level - 1) * CHUNKS_PER_KEY + i], inputProof);
                FHE.allowThis(chunk);
                FHE.allow(chunk, msg.sender);
                _keyChunks[auctionId][level][i] = chunk;
            }
        }
        emit AuctionCreatedV3(auctionId, msg.sender, a.endTime, reserve, collateral);
    }

    /// @notice Place a sealed bid. `encBid` (cUSDC base units) and
    /// `encCollateral` (must encrypt exactly the public collateral amount)
    /// are encrypted in one bundle for this contract + bidder. The bidder
    /// must first `token.setOperator(this, until)` with a short expiry.
    /// The bid counts only if the full collateral actually arrived.
    function placeBid(
        uint256 auctionId,
        externalEuint64 encBid,
        externalEuint64 encCollateral,
        bytes calldata inputProof
    ) external nonReentrant {
        Auction storage a = _auctions[auctionId];
        if (a.state != AuctionState.Open || block.timestamp >= a.endTime) revert AuctionEnded();
        if (msg.sender == a.seller) revert NotSeller();
        if (hasBid[auctionId][msg.sender]) revert AlreadyBid();
        if (!token.isOperator(msg.sender, address(this))) revert NotOperator();

        euint64 bid = FHE.fromExternal(encBid, inputProof);
        euint64 collateralAmount = FHE.fromExternal(encCollateral, inputProof);
        FHE.allowTransient(collateralAmount, address(token));
        euint64 transferred = token.confidentialTransferFrom(msg.sender, address(this), collateralAmount);
        FHE.allowThis(transferred);

        _recordBid(auctionId, a, bid, transferred);

        emit BidPlacedV3(auctionId, msg.sender);
    }

    /// @notice Close after endTime. Only winner index + meets-reserve become
    /// publicly decryptable; the winning amount stays sealed forever.
    function closeAuction(uint256 auctionId) external {
        Auction storage a = _auctions[auctionId];
        if (a.state != AuctionState.Open) revert BadState();
        if (block.timestamp < a.endTime) revert AuctionNotEnded();
        if (a.bidders.length == 0) {
            a.state = AuctionState.BelowReserve;
            emit AuctionClosedV3(auctionId, 0);
            return;
        }
        a.state = AuctionState.ClosedPendingReveal;
        a.closeRevealDeadline = uint64(block.timestamp) + revealWindow;
        a.encMeetsReserve = FHE.ge(a.encHighestBid, a.reserve);
        FHE.allowThis(a.encMeetsReserve);
        FHE.makePubliclyDecryptable(a.encWinnerIndex);
        FHE.makePubliclyDecryptable(a.encMeetsReserve);
        emit AuctionClosedV3(auctionId, a.bidders.length);
    }

    /// @notice Submit the KMS proof for (winnerIndex, meetsReserve).
    function revealClose(
        uint256 auctionId,
        bytes calldata abiEncodedCleartexts,
        bytes calldata decryptionProof
    ) external {
        Auction storage a = _auctions[auctionId];
        if (a.state != AuctionState.ClosedPendingReveal) revert BadState();
        bytes32[] memory handles = new bytes32[](2);
        handles[0] = euint64.unwrap(a.encWinnerIndex);
        handles[1] = ebool.unwrap(a.encMeetsReserve);
        FHE.checkSignatures(handles, abiEncodedCleartexts, decryptionProof);
        (uint64 winnerIndex, bool meetsReserve) = abi.decode(abiEncodedCleartexts, (uint64, bool));
        require(winnerIndex < a.bidders.length, "bad winner index");
        if (!meetsReserve) {
            a.state = AuctionState.BelowReserve;
            emit AuctionRevealedV3(auctionId, address(0), false);
            return;
        }
        a.winner = a.bidders[winnerIndex];
        a.state = AuctionState.AwaitingSettlement;
        a.settleDeadline = uint64(block.timestamp) + settleWindow;
        emit AuctionRevealedV3(auctionId, a.winner, true);
    }

    /// @notice If nobody submits the close reveal in time, collateral must
    /// never be trapped: anyone can expire the auction to BelowReserve,
    /// after which every bidder reclaims exact collateral.
    function expireUnrevealedClose(uint256 auctionId) external {
        Auction storage a = _auctions[auctionId];
        if (a.state != AuctionState.ClosedPendingReveal) revert BadState();
        if (block.timestamp <= a.closeRevealDeadline) revert RevealWindowOpen();
        a.state = AuctionState.BelowReserve;
        emit AuctionRevealedV3(auctionId, address(0), false);
    }

    /// @notice Winner pays an encrypted amount (typically their own bid;
    /// excess is refunded at finalisation). Only paid >= winning bid is
    /// revealed, as a boolean, at finalisation.
    function settle(
        uint256 auctionId,
        externalEuint64 encAmount,
        bytes calldata inputProof
    ) external nonReentrant {
        Auction storage a = _auctions[auctionId];
        if (a.state != AuctionState.AwaitingSettlement) revert BadState();
        if (msg.sender != a.winner) revert NotWinner();
        if (block.timestamp > a.settleDeadline) revert SettleWindowExpired();
        if (!token.isOperator(msg.sender, address(this))) revert NotOperator();

        euint64 amount = FHE.fromExternal(encAmount, inputProof);
        FHE.allowTransient(amount, address(token));
        euint64 transferred = token.confidentialTransferFrom(msg.sender, address(this), amount);
        FHE.allowThis(transferred);
        a.encPaid = transferred;
        a.encPaidEnough = FHE.ge(transferred, a.encHighestBid);
        FHE.allowThis(a.encPaidEnough);
        FHE.makePubliclyDecryptable(a.encPaidEnough);
        a.paymentDeadline = uint64(block.timestamp) + revealWindow;
        a.state = AuctionState.PendingSettlement;
        emit SettlementOpenedV3(auctionId, msg.sender, a.paymentDeadline);
    }

    /// @notice Finalise with the KMS proof of the paid-enough boolean.
    /// Short payment refunds in full and the winner may retry before the
    /// settle deadline. Full payment splits 95/5 with holdback, refunds
    /// excess, and ACL-grants every key level to the winner — all computed
    /// from the still-sealed winning amount.
    function finalizeSettlement(
        uint256 auctionId,
        bytes calldata abiEncodedCleartexts,
        bytes calldata decryptionProof
    ) external nonReentrant {
        Auction storage a = _auctions[auctionId];
        if (a.state != AuctionState.PendingSettlement) revert BadState();
        if (block.timestamp > a.paymentDeadline) revert RevealWindowExpired();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = ebool.unwrap(a.encPaidEnough);
        FHE.checkSignatures(handles, abiEncodedCleartexts, decryptionProof);
        bool paidEnough = abi.decode(abiEncodedCleartexts, (bool));
        if (!paidEnough) {
            a.state = AuctionState.AwaitingSettlement;
            _payEncrypted(a.winner, a.encPaid);
            emit SettlementRefundedV3(auctionId, a.winner, 0);
            return;
        }

        _splitAndGrant(auctionId, a);
        emit AuctionSettledV3(auctionId, a.winner);
    }

    /// @notice Payment reveal timeout: refund the pulled amount in full;
    /// the winner may retry while the settle window is still open.
    function refundPaymentTimeout(uint256 auctionId) external nonReentrant {
        Auction storage a = _auctions[auctionId];
        if (a.state != AuctionState.PendingSettlement) revert BadState();
        if (block.timestamp <= a.paymentDeadline) revert RevealWindowOpen();
        a.state = AuctionState.AwaitingSettlement;
        _payEncrypted(a.winner, a.encPaid);
        emit SettlementRefundedV3(auctionId, a.winner, 1);
    }

    /// @notice Winner defaulted past the settle deadline: slash their exact
    /// collateral to the seller (encrypted), losers refund in full. Any
    /// pulled-but-unfinalised payment is refunded first.
    function cancelExpired(uint256 auctionId) external nonReentrant {
        Auction storage a = _auctions[auctionId];
        if (a.state != AuctionState.AwaitingSettlement && a.state != AuctionState.PendingSettlement) revert BadState();
        if (block.timestamp <= a.settleDeadline) revert SettleWindowOpen();
        bool hadPendingPayment = a.state == AuctionState.PendingSettlement;
        a.state = AuctionState.Cancelled;
        if (hadPendingPayment) _payEncrypted(a.winner, a.encPaid);
        collateralClaimed[auctionId][a.winner] = true;
        _payEncrypted(a.seller, _encCollateralOf[auctionId][a.winner]);
        emit AuctionCancelledV3(auctionId, a.winner);
    }

    /// @notice Reclaim exact encrypted collateral after settlement, below
    /// reserve, or cancellation (winner's collateral is already slashed).
    function refundCollateral(uint256 auctionId) external nonReentrant {
        Auction storage a = _auctions[auctionId];
        AuctionState s = a.state;
        if (
            s != AuctionState.Holdback && s != AuctionState.Disputed && s != AuctionState.Completed &&
            s != AuctionState.BelowReserve && s != AuctionState.Cancelled
        ) revert BadState();
        if (!hasBid[auctionId][msg.sender] || collateralClaimed[auctionId][msg.sender]) revert NothingToRefund();
        collateralClaimed[auctionId][msg.sender] = true;
        _payEncrypted(msg.sender, _encCollateralOf[auctionId][msg.sender]);
        emit CollateralRefundedV3(auctionId, msg.sender);
    }

    function disputeHoldback(uint256 auctionId) external {
        Auction storage a = _auctions[auctionId];
        if (a.state != AuctionState.Holdback) revert BadState();
        if (msg.sender != a.winner) revert NotWinner();
        if (block.timestamp >= a.holdbackReleaseAt) revert DisputeWindowClosed();
        a.state = AuctionState.Disputed;
        a.disputeDeadline = uint64(block.timestamp) + disputeWindow;
        emit HoldbackDisputedV3(auctionId, a.winner, a.disputeDeadline);
    }

    function resolveDispute(uint256 auctionId, bool refundToWinner) external nonReentrant {
        if (msg.sender != platform) revert NotPlatform();
        Auction storage a = _auctions[auctionId];
        if (a.state != AuctionState.Disputed) revert BadState();
        a.state = AuctionState.Completed;
        _payEncrypted(refundToWinner ? a.winner : a.seller, a.encHoldback);
        emit DisputeResolvedV3(auctionId, refundToWinner);
    }

    function claimDisputeTimeout(uint256 auctionId) external nonReentrant {
        Auction storage a = _auctions[auctionId];
        if (a.state != AuctionState.Disputed) revert BadState();
        if (block.timestamp <= a.disputeDeadline) revert DisputeWindowOpen();
        a.state = AuctionState.Completed;
        _payEncrypted(a.winner, a.encHoldback);
        emit DisputeResolvedV3(auctionId, true);
    }

    function releaseHoldback(uint256 auctionId) external nonReentrant {
        Auction storage a = _auctions[auctionId];
        if (a.state != AuctionState.Holdback) revert BadState();
        if (block.timestamp < a.holdbackReleaseAt) revert HoldbackNotReady();
        a.state = AuctionState.Completed;
        _payEncrypted(a.seller, a.encHoldback);
        emit HoldbackReleasedV3(auctionId, a.seller);
    }



    function _recordBid(uint256 auctionId, Auction storage a, euint64 bid, euint64 transferred) internal {
        // Effective bid is zero unless full collateral arrived and the bid
        // is within the overflow-safe cap — checked homomorphically, so an
        // under-collateralised bid never wins and nothing is revealed.
        ebool valid = FHE.and(FHE.ge(transferred, a.collateral), FHE.le(bid, MAX_BID));
        euint64 effectiveBid = FHE.select(valid, bid, FHE.asEuint64(0));
        uint256 myIndex = a.bidders.length;
        a.bidders.push(msg.sender);
        hasBid[auctionId][msg.sender] = true;
        _encCollateralOf[auctionId][msg.sender] = transferred;
        ebool isHigher = FHE.gt(effectiveBid, a.encHighestBid);
        a.encHighestBid = FHE.select(isHigher, effectiveBid, a.encHighestBid);
        a.encWinnerIndex = FHE.select(isHigher, FHE.asEuint64(uint64(myIndex)), a.encWinnerIndex);
        FHE.allowThis(a.encHighestBid);
        FHE.allowThis(a.encWinnerIndex);
        FHE.allow(bid, msg.sender); // bidder may decrypt their own bid
    }

    function _splitAndGrant(uint256 auctionId, Auction storage a) internal {
        euint64 winning = a.encHighestBid;
        euint64 fee = FHE.div(FHE.mul(winning, uint64(feeBps)), 10_000);
        euint64 sellerGross = FHE.sub(winning, fee);
        a.encHoldback = FHE.div(FHE.mul(sellerGross, uint64(holdbackBps)), 10_000);
        FHE.allowThis(a.encHoldback);
        a.holdbackReleaseAt = uint64(block.timestamp) + holdbackWindow;
        a.state = holdbackBps > 0 ? AuctionState.Holdback : AuctionState.Completed;
        accessLevel[auctionId][a.winner] = 3;
        for (uint8 level = 1; level <= LEVELS; level++) {
            for (uint8 i = 0; i < CHUNKS_PER_KEY; i++) {
                FHE.allow(_keyChunks[auctionId][level][i], a.winner);
            }
        }
        _payEncrypted(a.winner, FHE.sub(a.encPaid, winning));
        _payEncrypted(platform, fee);
        _payEncrypted(a.seller, FHE.sub(sellerGross, a.encHoldback));
    }

    function _payEncrypted(address to, euint64 amount) internal {
        FHE.allowThis(amount);
        FHE.allowTransient(amount, address(token));
        token.confidentialTransfer(to, amount);
    }

    function getAuction(uint256 auctionId)
        external
        view
        returns (
            address seller,
            bytes32 contentHash,
            string memory ciphertextURI,
            uint8 category,
            uint64 reserve,
            uint64 collateral,
            uint64 endTime,
            uint64 settleDeadline,
            AuctionState state,
            address winner,
            uint256 bidderCount,
            bytes32[3] memory keyCommitments
        )
    {
        Auction storage a = _auctions[auctionId];
        return (
            a.seller, a.contentHash, a.ciphertextURI, a.category, a.reserve,
            a.collateral, a.endTime, a.settleDeadline, a.state, a.winner,
            a.bidders.length, a.keyCommitments
        );
    }

    /// @notice Handles for KMS reveal steps. encHighestBid is exposed as a
    /// handle only — it is never made publicly decryptable and no account
    /// holds ACL on it, so the winning amount cannot be decrypted.
    function revealHandles(uint256 auctionId)
        external
        view
        returns (euint64 encWinnerIndex, ebool encMeetsReserve, ebool encPaidEnough, euint64 encHighestBid)
    {
        Auction storage a = _auctions[auctionId];
        return (a.encWinnerIndex, a.encMeetsReserve, a.encPaidEnough, a.encHighestBid);
    }

    function deadlines(uint256 auctionId) external view returns (uint64 holdbackReleaseAt, uint64 disputeDeadline, uint64 paymentDeadline, uint64 closeRevealDeadline) {
        Auction storage a = _auctions[auctionId];
        return (a.holdbackReleaseAt, a.disputeDeadline, a.paymentDeadline, a.closeRevealDeadline);
    }

    function bidderAt(uint256 auctionId, uint256 index) external view returns (address) {
        return _auctions[auctionId].bidders[index];
    }

    function keyChunk(uint256 auctionId, uint8 level, uint8 index) external view returns (euint64) {
        require(level >= 1 && level <= LEVELS && index < CHUNKS_PER_KEY, "bad chunk");
        return _keyChunks[auctionId][level][index];
    }
}
