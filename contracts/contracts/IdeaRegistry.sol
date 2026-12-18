// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IdeaRegistry — on-chain commitment + safe public metadata for ideas.
/// @notice Plaintext idea content NEVER goes on-chain. Only a keccak256
/// commitment of the original document, a hash of the public teaser hook,
/// and a pointer to client-side AES-256-GCM ciphertext are stored.
contract IdeaRegistry {
    struct Idea {
        address creator;
        bytes32 contentHash; // commitment of full document (plaintext hashed client-side)
        bytes32 hookHash; // commitment of Level-0 public teaser
        string ciphertextURI; // IPFS/object-storage URI of encrypted document
        uint8 category; // 0..14, see docs taxonomy
        uint256 level1Price; // wei (testnet BNB) to unlock title
        uint256 level2Price; // wei to unlock preview
        uint256 fullPrice; // wei for fixed-price full acquisition (0 = auction only)
        uint64 createdAt;
        bool active;
        bool soldExclusive;
    }

    address public immutable platform;
    uint256 public listingFee; // wei, configurable, target ~$0.10 equivalent
    uint256 public nextIdeaId = 1;

    mapping(uint256 => Idea) private _ideas;
    /// ideaId => buyer => highest unlocked level (0 none, 1 title, 2 preview, 3 full)
    mapping(uint256 => mapping(address => uint8)) public accessLevel;

    event IdeaListed(uint256 indexed ideaId, address indexed creator, uint8 category, bytes32 contentHash);
    event IdeaDeactivated(uint256 indexed ideaId);
    event AccessGranted(uint256 indexed ideaId, address indexed buyer, uint8 level);
    event ExclusiveSold(uint256 indexed ideaId, address indexed buyer);

    error NotCreator();
    error NotActive();
    error BadCategory();
    error BadFee();
    error AlreadySold();
    error NotEscrow();

    address public escrowManager;

    constructor(address platform_, uint256 listingFee_) {
        platform = platform_;
        listingFee = listingFee_;
    }

    function setEscrowManager(address escrow_) external {
        require(msg.sender == platform, "only platform");
        escrowManager = escrow_;
    }

    function setListingFee(uint256 fee_) external {
        require(msg.sender == platform, "only platform");
        listingFee = fee_;
    }

    function listIdea(
        bytes32 contentHash,
        bytes32 hookHash,
        string calldata ciphertextURI,
        uint8 category,
        uint256 level1Price,
        uint256 level2Price,
        uint256 fullPrice
    ) external payable returns (uint256 ideaId) {
        if (category > 14) revert BadCategory();
        if (msg.value != listingFee) revert BadFee();
        ideaId = nextIdeaId++;
        _ideas[ideaId] = Idea({
            creator: msg.sender,
            contentHash: contentHash,
            hookHash: hookHash,
            ciphertextURI: ciphertextURI,
            category: category,
            level1Price: level1Price,
            level2Price: level2Price,
            fullPrice: fullPrice,
            createdAt: uint64(block.timestamp),
            active: true,
            soldExclusive: false
        });
        accessLevel[ideaId][msg.sender] = 3;
        if (listingFee > 0) {
            (bool ok, ) = platform.call{value: listingFee}("");
            require(ok, "fee transfer failed");
        }
        emit IdeaListed(ideaId, msg.sender, category, contentHash);
    }

    function deactivate(uint256 ideaId) external {
        Idea storage idea = _ideas[ideaId];
        if (idea.creator != msg.sender) revert NotCreator();
        idea.active = false;
        emit IdeaDeactivated(ideaId);
    }

    /// @notice Only the EscrowManager may grant access after verified payment.
    function grantAccess(uint256 ideaId, address buyer, uint8 level) external {
        if (msg.sender != escrowManager) revert NotEscrow();
        if (level > accessLevel[ideaId][buyer]) {
            accessLevel[ideaId][buyer] = level;
        }
        emit AccessGranted(ideaId, buyer, level);
    }

    function markExclusiveSold(uint256 ideaId, address buyer) external {
        if (msg.sender != escrowManager) revert NotEscrow();
        Idea storage idea = _ideas[ideaId];
        if (idea.soldExclusive) revert AlreadySold();
        idea.soldExclusive = true;
        idea.active = false;
        accessLevel[ideaId][buyer] = 3;
        emit ExclusiveSold(ideaId, buyer);
    }

    function getIdea(uint256 ideaId) external view returns (Idea memory) {
        return _ideas[ideaId];
    }

    function isActive(uint256 ideaId) external view returns (bool) {
        return _ideas[ideaId].active;
    }
}
