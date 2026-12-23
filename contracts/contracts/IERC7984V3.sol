// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";

/// @title IERC7984V3 — minimal ERC-7984 subset used by IdeaMarketplaceV3.
/// @notice Signatures follow the OpenZeppelin Confidential Contracts
/// `IERC7984` draft interface (docs.openzeppelin.com/confidential-contracts,
/// checked 23/12/2026):
///   setOperator(address,uint48)
///   isOperator(address,address) -> bool
///   confidentialBalanceOf(address) -> euint64
///   confidentialTransfer(address,externalEuint64,bytes) -> euint64
///   confidentialTransfer(address,euint64) -> euint64
///   confidentialTransferFrom(address,address,externalEuint64,bytes) -> euint64
///   confidentialTransferFrom(address,address,euint64) -> euint64
/// `euint64`/`externalEuint64` are bytes32 ciphertext handles at the ABI level.
///
/// VERIFIED 23/12/2026: implementation bytecode contains all selectors below; ACL semantics still need a real cUSDC E2E before claiming live UX. Historical note: the BSC-testnet cUSDCMock at
/// 0xbD875FBC6048461f703691793049Da082CeF9e78 is verified in this repo only
/// for `wrap(address,uint256)`, `underlying()`, name/symbol/decimals and an
/// encrypted `confidentialBalanceOf` (docs/CUSDC.md, frontend AuthButton).
/// `setOperator` / `confidentialTransferFrom` selectors and the ACL granted
/// on the returned `transferred` handle have NOT been verified against that
/// deployed contract from this repo. Verify with read-only eth_calls
/// (supportsInterface / isOperator) plus a fork or testnet end-to-end run
/// before pointing IdeaMarketplaceV3 at it. Do not assume this interface
/// matches the deployed mock until that check passes.
interface IERC7984V3 {
    event OperatorSet(address indexed holder, address indexed operator, uint48 until);
    event ConfidentialTransfer(address indexed from, address indexed to, euint64 indexed amount);

    function decimals() external view returns (uint8);
    function confidentialBalanceOf(address account) external view returns (euint64);
    function isOperator(address holder, address spender) external view returns (bool);
    function setOperator(address operator, uint48 until) external;

    function confidentialTransfer(address to, externalEuint64 encryptedAmount, bytes calldata inputProof)
        external
        returns (euint64 transferred);
    function confidentialTransfer(address to, euint64 amount) external returns (euint64 transferred);
    function confidentialTransferFrom(
        address from,
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (euint64 transferred);
    function confidentialTransferFrom(address from, address to, euint64 amount)
        external
        returns (euint64 transferred);
}
