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
        address[] bidders;
        euint64 encHighestBid; // encrypted, USD cents
        euint64 encWinnerIndex; // encrypted index into bidders[]
    }

    IdeaRegistry public immutable registry;
    EscrowManager public immutable escrow;
    uint256 public nextAuctionId = 1;
    mapping(uint256 => Auction) private _auctions;
    mapping(uint256 => mapping(address => bool)) public hasBid;
    mapping(uint256 => mapping(address => uint256)) public collateralOf;

    event AuctionCreated(uint256 indexed auctionId, uint256 indexed ideaId, uint64 endTime);
    event BidPlaced(uint256 indexed auctionId, address indexed bidder); // no amount
    event AuctionClosed(uint256 indexed auctionId, uint256 bidderCount);
    event AuctionSettled(uint256 indexed auctionId, address indexed winner, uint256 paidWei);
    event CollateralRefunded(uint256 indexed auctionId, address indexed bidder, uint256 amount);

    error NotSeller();
    error AuctionEnded();
    error AuctionNotEnded();
    error AlreadyBid();
    error BadCollateral();
    error AlreadyClosed();
    error AlreadySettled();
    error BelowReserve();
    error WinnerMismatch();

    constructor(address registry_, address escrow_) {
        registry = IdeaRegistry(registry_);
        escrow = EscrowManager(escrow_);
    }

    function createAuction(
        uint256 ideaId,
        uint64 durationSeconds,
        uint256 collateral,
        uint256 reserveCents
    ) external returns (uint256 auctionId) {
        IdeaRegistry.Idea memory idea = registry.getIdea(ideaId);
        require(idea.active, "idea not active");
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
        FHE.makePubliclyDecryptable(a.encHighestBid);
        FHE.makePubliclyDecryptable(a.encWinnerIndex);
        emit AuctionClosed(auctionId, a.bidders.length);
    }

    /// @notice Winner pays the revealed winning amount (converted off-chain
    /// to wei at settlement for the testnet MVP) and receives exclusive
    /// access; seller/platform split happens in EscrowManager (95/5).
    /// @dev v1 limitation: revealed values are verified off-chain against
    /// the publicly decryptable handles before calling settle. On-chain
    /// KMS signature verification is a Week-2 hardening item.
    function settle(
        uint256 auctionId,
        uint256 winnerIndex,
        uint256 winningCents
    ) external payable {
        Auction storage a = _auctions[auctionId];
        require(a.closed, "not closed");
        if (a.settled) revert AlreadySettled();
        if (winningCents < a.reserveCents) revert BelowReserve();
        require(winnerIndex < a.bidders.length, "bad winner index");
        address winner = a.bidders[winnerIndex];
        if (msg.sender != winner) revert WinnerMismatch();
        a.settled = true;
        escrow.settleAuction{value: msg.value}(a.ideaId, winner);
        emit AuctionSettled(auctionId, winner, msg.value);
    }

    /// @notice Losers (and winner after settlement) reclaim collateral.
    function refundCollateral(uint256 auctionId) external {
        Auction storage a = _auctions[auctionId];
        require(a.settled, "not settled");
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
            uint256 bidderCount
        )
    {
        Auction storage a = _auctions[auctionId];
        return (a.ideaId, a.seller, a.endTime, a.collateral, a.reserveCents, a.closed, a.settled, a.bidders.length);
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
