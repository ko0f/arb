// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0;

interface IBdStablePool {
	
	function mintFractionalBdStable(
        uint256 collateral_amount_in_max,
        uint256 bdx_in_max,
        uint256 bdStable_out_min,
        bool useNativeToken
    ) external payable;

	function redeemFractionalBdStable(
        uint256 BdStable_amount,
        uint256 BDX_out_min,
        uint256 COLLATERAL_out_min
    ) external;

	function collectRedemption(bool useNativeToken) external;

	function recollateralizeBdStable(
        uint256 collateral_amount,
        uint256 BDX_out_min,
        bool useNativeToken
    ) external payable;

	function buyBackBDX(
        uint256 BDX_amount,
        uint256 COLLATERAL_out_min,
        bool useNativeToken
    ) external;
}