// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint64, ebool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IdeaRegistry} from "./IdeaRegistry.sol";
import {EscrowManager} from "./EscrowManager.sol";

/// @title ConfidentialAuction — sealed-bid auction with real Zama FHE.
/// @notice Bids are submitted as encrypted euint64 (amount in USD cents).
/// The contract compares bids homomorphically (FHE.gt + FHE.select) and
/// tracks the encrypted highest bid and encrypted winner index. No bid
/// value ever appears in plaintext on-chain, in events, or in storage.
/// At close, only the winning amount and winner index are made publicly
/// decryptable so settlement can proceed; losing bids stay encrypted.
/// Collateral is native testnet BNB, refunded to losers after settlement.
contract ConfidentialAuction is ZamaMultiChainConfig {
    struct Auction {
        uint256 ideaId;
        address seller;
        uint64 endTime;
        uint256 collateral; // wei each bidder deposits
        uint256 reserveCents; // minimum acceptable winning bid (public)
        bool closed;
        bool settled;
        bool cancelled;
        uint64 closedAt;
        address[] bidders;
        euint64 encHighestBid; // encrypted, USD cents
        euint64 encWinnerIndex; // encrypted index into bidders[]
    }

    IdeaRegistry public immutable registry;
    EscrowManager public immutable escrow;
    /// Testnet settlement conversion: wei paid per USD cent of winning bid.
    /// Binds settlement value on-chain to the KMS-verified winning bid.
    /// Mainnet plan: confidential stablecoin settlement (roadmap).
    uint256 public immutable weiPerCent;
    /// Winner must settle within this window after close, else anyone may
    /// cancel: losers refund in full, winner collateral is slashed to seller.
    uint64 public immutable settleWindow;
    uint256 public nextAuctionId = 1;
    mapping(uint256 => Auction) private _auctions;
    mapping(uint256 => mapping(address => bool)) public hasBid;
    mapping(uint256 => mapping(address => uint256)) public collateralOf;

    event AuctionCreated(uint256 indexed auctionId, uint256 indexed ideaId, uint64 endTime);
    event BidPlaced(uint256 indexed auctionId, address indexed bidder); // no amount
    event AuctionClosed(uint256 indexed auctionId, uint256 bidderCount);
    event AuctionSettled(uint256 indexed auctionId, address indexed winner, uint256 paidWei);
    event CollateralRefunded(uint256 indexed auctionId, address indexed bidder, uint256 amount);
    event AuctionCancelled(uint256 indexed auctionId, address indexed winner, uint256 slashedCollateral);

    error NotSeller();
    error AuctionEnded();
    error AuctionNotEnded();
    error AlreadyBid();
    error BadCollateral();
    error AlreadyClosed();
    error AlreadySettled();
    error BelowReserve();
    error WinnerMismatch();
    error BadPayment();
    error SettleWindowExpired();
    error SettleWindowOpen();
    error AlreadyCancelled();

    constructor(address registry_, address escrow_, uint256 weiPerCent_, uint64 settleWindow_) {
        require(weiPerCent_ > 0, "zero weiPerCent");
        require(settleWindow_ > 0, "zero settleWindow");
        registry = IdeaRegistry(registry_);
        escrow = EscrowManager(escrow_);
        weiPerCent = weiPerCent_;
        settleWindow = settleWindow_;
    }

    function createAuction(
        uint256 ideaId,
        uint64 durationSeconds,
        uint256 collateral,
        uint256 reserveCents
    ) external returns (uint256 auctionId) {
        require(durationSeconds > 0, "zero duration");
        IdeaRegistry.Idea memory idea = registry.getIdea(ideaId);
        require(idea.active && !idea.soldExclusive, "idea not active");
        if (idea.creator != msg.sender) revert NotSeller();
        auctionId = nextAuctionId++;
        Auction storage a = _auctions[auctionId];
        a.ideaId = ideaId;
        a.seller = msg.sender;
        a.endTime = uint64(block.timestamp) + durationSeconds;
        a.collateral = collateral;
        a.reserveCents = reserveCents;
        a.encHighestBid = FHE.asEuint64(0);
        a.encWinnerIndex = FHE.asEuint64(0);
        FHE.allowThis(a.encHighestBid);
        FHE.allowThis(a.encWinnerIndex);
        emit AuctionCreated(auctionId, ideaId, a.endTime);
    }

    /// @notice Submit a sealed bid. `encBid` is an externalEuint64 handle
    /// encrypted client-side via the Zama SDK for this contract + bidder.
    function placeBid(
        uint256 auctionId,
        externalEuint64 encBid,
        bytes calldata inputProof
    ) external payable {
        Auction storage a = _auctions[auctionId];
        if (a.closed || block.timestamp >= a.endTime) revert AuctionEnded();
        if (msg.sender == a.seller) revert NotSeller();
        if (hasBid[auctionId][msg.sender]) revert AlreadyBid();
        if (msg.value != a.collateral) revert BadCollateral();

        euint64 bid = FHE.fromExternal(encBid, inputProof);
        uint256 myIndex = a.bidders.length;
        a.bidders.push(msg.sender);
        hasBid[auctionId][msg.sender] = true;
        collateralOf[auctionId][msg.sender] = msg.value;

        // Homomorphic comparison: is this bid strictly higher?
        ebool isHigher = FHE.gt(bid, a.encHighestBid);
        a.encHighestBid = FHE.select(isHigher, bid, a.encHighestBid);
        a.encWinnerIndex = FHE.select(
            isHigher,
            FHE.asEuint64(uint64(myIndex)),
            a.encWinnerIndex
        );
        FHE.allowThis(a.encHighestBid);
        FHE.allowThis(a.encWinnerIndex);
        // Bidder may decrypt their own bid handle later if needed.
        FHE.allow(bid, msg.sender);

        emit BidPlaced(auctionId, msg.sender);
    }

    /// @notice Close after endTime; reveal ONLY winner index + winning amount
    /// via public decryption. Losing bids remain encrypted forever.
    function closeAuction(uint256 auctionId) external {
        Auction storage a = _auctions[auctionId];
        if (a.closed) revert AlreadyClosed();
        if (block.timestamp < a.endTime) revert AuctionNotEnded();
        a.closed = true;
        a.closedAt = uint64(block.timestamp);
        FHE.makePubliclyDecryptable(a.encHighestBid);
        FHE.makePubliclyDecryptable(a.encWinnerIndex);
        emit AuctionClosed(auctionId, a.bidders.length);
    }

    /// @notice Winner settles with KMS-verified public decryption.
    /// `abiEncodedCleartexts` must encode (winningCents, winnerIndex) in the
    /// same order as handles [encHighestBid, encWinnerIndex]; FHE.checkSignatures
    /// verifies KMS signatures on-chain, so revealed values cannot be forged.
    /// Payment is bound on-chain: msg.value == winningCents * weiPerCent.
    function settle(
        uint256 auctionId,
        bytes calldata abiEncodedCleartexts,
        bytes calldata decryptionProof
    ) external payable {
        Auction storage a = _auctions[auctionId];
        require(a.closed, "not closed");
        if (a.settled) revert AlreadySettled();
        if (a.cancelled) revert AlreadyCancelled();
        if (block.timestamp > uint256(a.closedAt) + settleWindow) revert SettleWindowExpired();

        bytes32[] memory handles = new bytes32[](2);
        handles[0] = euint64.unwrap(a.encHighestBid);
        handles[1] = euint64.unwrap(a.encWinnerIndex);
        FHE.checkSignatures(handles, abiEncodedCleartexts, decryptionProof);
        (uint64 winningCents, uint64 winnerIndex) = abi.decode(abiEncodedCleartexts, (uint64, uint64));

        if (winningCents < a.reserveCents) revert BelowReserve();
        require(winnerIndex < a.bidders.length, "bad winner index");
        address winner = a.bidders[winnerIndex];
        if (msg.sender != winner) revert WinnerMismatch();
        if (msg.value != uint256(winningCents) * weiPerCent) revert BadPayment();
        a.settled = true;
        escrow.settleAuction{value: msg.value}(a.ideaId, winner);
        emit AuctionSettled(auctionId, winner, msg.value);
    }

    /// @notice After the settle window, anyone may cancel with the same
    /// KMS-verified reveal: losers can then refund in full and the winner's
    /// collateral is slashed to the seller. Also usable when there were no
    /// bids (empty cleartexts/proof) so collateral can never be stuck.
    function cancelExpired(
        uint256 auctionId,
        bytes calldata abiEncodedCleartexts,
        bytes calldata decryptionProof
    ) external {
        Auction storage a = _auctions[auctionId];
        require(a.closed, "not closed");
        if (a.settled) revert AlreadySettled();
        if (a.cancelled) revert AlreadyCancelled();
        if (block.timestamp <= uint256(a.closedAt) + settleWindow) revert SettleWindowOpen();
        a.cancelled = true;
        address winner = address(0);
        uint256 slashed = 0;
        if (a.bidders.length > 0) {
            bytes32[] memory handles = new bytes32[](2);
            handles[0] = euint64.unwrap(a.encHighestBid);
            handles[1] = euint64.unwrap(a.encWinnerIndex);
            FHE.checkSignatures(handles, abiEncodedCleartexts, decryptionProof);
            (, uint64 winnerIndex) = abi.decode(abiEncodedCleartexts, (uint64, uint64));
            require(winnerIndex < a.bidders.length, "bad winner index");
            winner = a.bidders[winnerIndex];
            slashed = collateralOf[auctionId][winner];
            if (slashed > 0) {
                collateralOf[auctionId][winner] = 0;
                (bool ok, ) = a.seller.call{value: slashed}("");
                require(ok, "slash transfer failed");
            }
        }
        emit AuctionCancelled(auctionId, winner, slashed);
    }

    /// @notice Collateral is refundable after settlement, or after an
    /// expired auction is cancelled (winner collateral already slashed).
    function refundCollateral(uint256 auctionId) external {
        Auction storage a = _auctions[auctionId];
        require(a.settled || a.cancelled, "not settled");
        uint256 amount = collateralOf[auctionId][msg.sender];
        require(amount > 0, "nothing to refund");
        collateralOf[auctionId][msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "refund failed");
        emit CollateralRefunded(auctionId, msg.sender, amount);
    }

    function getAuction(uint256 auctionId)
        external
        view
        returns (
            uint256 ideaId,
            address seller,
            uint64 endTime,
            uint256 collateral,
            uint256 reserveCents,
            bool closed,
            bool settled,
            uint256 bidderCount,
            bool cancelled,
            uint64 closedAt
        )
    {
        Auction storage a = _auctions[auctionId];
        return (a.ideaId, a.seller, a.endTime, a.collateral, a.reserveCents, a.closed, a.settled, a.bidders.length, a.cancelled, a.closedAt);
    }

    function encHighestBid(uint256 auctionId) external view returns (euint64) {
        return _auctions[auctionId].encHighestBid;
    }

    function encWinnerIndex(uint256 auctionId) external view returns (euint64) {
        return _auctions[auctionId].encWinnerIndex;
    }

    function bidderAt(uint256 auctionId, uint256 index) external view returns (address) {
        return _auctions[auctionId].bidders[index];
    }
}
