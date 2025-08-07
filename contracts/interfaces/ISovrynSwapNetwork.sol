// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0;

import './IERC20.sol';

interface ISovrynSwapNetwork {
	function convertByPath(
		IERC20[] calldata _path,
		uint256 _amount,
		uint256 _minReturn,
		address _beneficiary,
		address _affiliateAccount,
		uint256 _affiliateFee
	) external payable returns (uint256);

	function rateByPath(IERC20[] calldata _path, uint256 _amount) external view returns (uint256);

	function conversionPath(IERC20 _sourceToken, IERC20 _targetToken) external view returns (IERC20[] memory);
}