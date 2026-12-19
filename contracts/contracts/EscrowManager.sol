// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IdeaRegistry} from "./IdeaRegistry.sol";

/// @title EscrowManager — progressive unlock payments + fixed-price sale.
/// @notice Platform fee 5% (500 bps), configurable by platform. Payments in
/// native testnet BNB for MVP; stablecoin settlement is Phase 2 after token
/// addresses are verified on BSC testnet. No confidential data in events.
contract EscrowManager {
    IdeaRegistry public immutable registry;
    address public immutable platform;
    uint256 public feeBps = 500; // 5%
    bool private _locked;
    address public auctionContract;
    /// Pull-payment fallback if a push transfer is rejected by receiver.
    mapping(address => uint256) public pendingWithdrawals;

    event LevelUnlocked(uint256 indexed ideaId, address indexed buyer, uint8 level, uint256 paid);
    event FullPurchased(uint256 indexed ideaId, address indexed buyer, uint256 paid);
    event FeeUpdated(uint256 feeBps);

    error BadPayment();
    error NotActive();
    error AlreadyUnlocked();
    error Reentrant();
    error NoFixedPrice();
    error NotAuction();

    modifier nonReentrant() {
        if (_locked) revert Reentrant();
        _locked = true;
        _;
        _locked = false;
    }

    constructor(address registry_, address platform_) {
        registry = IdeaRegistry(registry_);
        platform = platform_;
    }

    function setAuctionContract(address auction_) external {
        require(msg.sender == platform, "only platform");
        require(auctionContract == address(0), "auction already set");
        require(auction_ != address(0), "zero auction");
        auctionContract = auction_;
    }

    function withdrawPending() external nonReentrant {
        uint256 amount = pendingWithdrawals[msg.sender];
        require(amount > 0, "nothing pending");
        pendingWithdrawals[msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "withdraw failed");
    }

    function setFeeBps(uint256 feeBps_) external {
        require(msg.sender == platform, "only platform");
        require(feeBps_ <= 2000, "fee too high");
        feeBps = feeBps_;
        emit FeeUpdated(feeBps_);
    }

    /// @notice Pay to unlock Level 1 (title) or Level 2 (preview).
    function unlockLevel(uint256 ideaId, uint8 level) external payable nonReentrant {
        require(level == 1 || level == 2, "level must be 1 or 2");
        IdeaRegistry.Idea memory idea = registry.getIdea(ideaId);
        if (!idea.active) revert NotActive();
        if (registry.accessLevel(ideaId, msg.sender) >= level) revert AlreadyUnlocked();
        uint256 price = level == 1 ? idea.level1Price : idea.level2Price;
        if (msg.value != price) revert BadPayment();
        _split(idea.creator, msg.value);
        registry.grantAccess(ideaId, msg.sender, level);
        emit LevelUnlocked(ideaId, msg.sender, level, msg.value);
    }

    /// @notice Fixed-price exclusive acquisition (Level 3).
    function buyFull(uint256 ideaId) external payable nonReentrant {
        IdeaRegistry.Idea memory idea = registry.getIdea(ideaId);
        if (!idea.active) revert NotActive();
        if (idea.fullPrice == 0) revert NoFixedPrice();
        if (msg.value != idea.fullPrice) revert BadPayment();
        _split(idea.creator, msg.value);
        registry.markExclusiveSold(ideaId, msg.sender);
        emit FullPurchased(ideaId, msg.sender, msg.value);
    }

    /// @notice Settlement hook for ConfidentialAuction winner payment.
    /// The auction contract forwards the winning amount here for fee split.
    function settleAuction(uint256 ideaId, address winner) external payable nonReentrant {
        if (msg.sender != auctionContract) revert NotAuction();
        IdeaRegistry.Idea memory idea = registry.getIdea(ideaId);
        if (!idea.active || idea.soldExclusive) revert NotActive();
        require(msg.value > 0, "zero settlement");
        _split(idea.creator, msg.value);
        registry.markExclusiveSold(ideaId, winner);
        emit FullPurchased(ideaId, winner, msg.value);
    }

    function _split(address creator, uint256 amount) internal {
        uint256 fee = (amount * feeBps) / 10_000;
        uint256 sellerAmount = amount - fee;
        if (sellerAmount > 0) {
            (bool ok1, ) = creator.call{value: sellerAmount}("");
            if (!ok1) pendingWithdrawals[creator] += sellerAmount;
        }
        if (fee > 0) {
            (bool ok2, ) = platform.call{value: fee}("");
            if (!ok2) pendingWithdrawals[platform] += fee;
        }
    }
}
