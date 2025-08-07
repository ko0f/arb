// SPDX-License-Identifier: MIT
// OpenZeppelin Contracts (last updated v4.5.0) (token/ERC20/IERC20.sol)

pragma solidity >=0.8.0;

import "./IERC20.sol";

interface INativeWrapper is IERC20 {
	function deposit() external payable;
	function withdraw(uint256 wad) external;
}