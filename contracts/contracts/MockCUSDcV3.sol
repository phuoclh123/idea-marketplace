// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint64, ebool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984V3} from "./IERC7984V3.sol";

/// @title MockCUSDcV3 — LOCAL TEST ONLY confidential token.
/// @notice Minimal ERC-7984 subset with the semantics IdeaMarketplaceV3
/// relies on, mirroring the OpenZeppelin IERC7984 draft behaviour:
/// - balances are euint64 handles; holders get ACL on their own balance;
/// - operators are time-bounded (setOperator) with no amount cap;
/// - transfers cap silently at the sender balance and return the actual
///   transferred amount (they do NOT revert on insufficient balance);
/// - the operator/caller and both parties get ACL on the transferred
///   amount handle (OZ docs: "Operators are given ACL allowance for the
///   transferred amount of transfers they initiate").
/// Deliberate simplifications vs a production ERC-7984: no overflow cap
/// on recipient balance (uint64 at 6 decimals overflows only above
/// ~18 trillion tokens), no hooks/RWA restrictions, no unwrap/wrap of an
/// underlying ERC-20, and `mintForTest` is unrestricted. NEVER deploy
/// this as a real token; production must use Zama's cUSDC after verifying
/// its interface (see IERC7984V3.sol blocker note).
contract MockCUSDcV3 is ZamaMultiChainConfig, IERC7984V3 {
    string public constant name = "Confidential USDC (Mock V3 local)";
    string public constant symbol = "cUSDCMockV3";
    uint8 public constant decimals = 6;

    mapping(address => euint64) private _balances;
    mapping(address => mapping(address => uint48)) private _operatorUntil;
    euint64 private _totalSupply;

    error UnauthorizedSpender(address holder, address spender);
    error UnauthorizedUseOfEncryptedAmount();
    error InvalidReceiver();

    constructor() {
        _totalSupply = FHE.asEuint64(0);
        FHE.allowThis(_totalSupply);
    }

    /// @notice Test faucet: mint a plaintext amount into an encrypted
    /// balance. Stands in for USDCMock.mint + approve + cUSDCMock.wrap.
    function mintForTest(address to, uint64 amount) external returns (euint64 minted) {
        if (to == address(0)) revert InvalidReceiver();
        euint64 enc = FHE.asEuint64(amount);
        FHE.allowThis(enc);
        minted = _update(address(0), to, enc);
    }

    function confidentialBalanceOf(address account) external view override returns (euint64) {
        return _balances[account];
    }

    function confidentialTotalSupply() external view returns (euint64) {
        return _totalSupply;
    }

    function isOperator(address holder, address spender) public view override returns (bool) {
        return holder == spender || _operatorUntil[holder][spender] > block.timestamp;
    }

    function setOperator(address operator, uint48 until) external override {
        _operatorUntil[msg.sender][operator] = until;
        emit OperatorSet(msg.sender, operator, until);
    }

    function confidentialTransfer(address to, externalEuint64 encryptedAmount, bytes calldata inputProof)
        external
        override
        returns (euint64 transferred)
    {
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        return _update(msg.sender, to, amount);
    }

    function confidentialTransfer(address to, euint64 amount) external override returns (euint64 transferred) {
        if (!FHE.isAllowed(amount, msg.sender)) revert UnauthorizedUseOfEncryptedAmount();
        return _update(msg.sender, to, amount);
    }

    function confidentialTransferFrom(
        address from,
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external override returns (euint64 transferred) {
        if (!isOperator(from, msg.sender)) revert UnauthorizedSpender(from, msg.sender);
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        return _update(from, to, amount);
    }

    function confidentialTransferFrom(address from, address to, euint64 amount)
        external
        override
        returns (euint64 transferred)
    {
        if (!isOperator(from, msg.sender)) revert UnauthorizedSpender(from, msg.sender);
        if (!FHE.isAllowed(amount, msg.sender)) revert UnauthorizedUseOfEncryptedAmount();
        return _update(from, to, amount);
    }

    function _balanceOrZero(address account) internal returns (euint64 bal) {
        bal = _balances[account];
        if (!FHE.isInitialized(bal)) {
            bal = FHE.asEuint64(0);
            FHE.allowThis(bal);
            _balances[account] = bal;
        }
    }

    function _update(address from, address to, euint64 amount) internal returns (euint64 transferred) {
        if (to == address(0) && from != address(0)) revert InvalidReceiver();
        if (from == address(0)) {
            transferred = amount;
            _totalSupply = FHE.add(_totalSupply, amount);
            FHE.allowThis(_totalSupply);
        } else {
            euint64 fromBal = _balanceOrZero(from);
            ebool enough = FHE.ge(fromBal, amount);
            transferred = FHE.select(enough, amount, fromBal);
            euint64 newFrom = FHE.sub(fromBal, transferred);
            FHE.allowThis(newFrom);
            FHE.allow(newFrom, from);
            _balances[from] = newFrom;
        }
        if (to != address(0)) {
            euint64 toBal = _balanceOrZero(to);
            euint64 newTo = FHE.add(toBal, transferred);
            FHE.allowThis(newTo);
            FHE.allow(newTo, to);
            _balances[to] = newTo;
        }
        FHE.allowThis(transferred);
        FHE.allow(transferred, msg.sender);
        if (from != address(0)) FHE.allow(transferred, from);
        if (to != address(0)) FHE.allow(transferred, to);
        emit ConfidentialTransfer(from, to, transferred);
    }
}
