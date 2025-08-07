// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0;

// import required interfaces
import "./interfaces/IERC20.sol";
import "./interfaces/IUniswapV2Router02.sol";
import "./interfaces/IUniswapV2Pair.sol";
import "./interfaces/IUniswapV2Factory.sol";
import "./interfaces/ISovrynSwapNetwork.sol";
import "./interfaces/IBdStablePool.sol";
import "./interfaces/INativeWrapper.sol";
import "hardhat/console.sol";

contract Arbitrage {

    address private owner;
    mapping(address => bool) private whitelist;
    uint8 public value = 0;

    constructor() {
        owner = msg.sender;
        whitelist[owner] = true;
    }

    receive() external payable {}

    function addUser(address user) external {
        require(msg.sender == owner, "A");
        whitelist[user] = true;
    }

    function removeUser(address user) external {
        require(msg.sender == owner, "A");
        require(user != owner, "B");
        whitelist[user] = false;
    }

    function setValue(uint8 _value) external {
        require(whitelist[msg.sender], "C");
        value = _value;
    }

    function _swap(
        address[] memory tokens,  // 4 / in internal calls, memory is cheaper
        uint256[] memory amounts, // 4
        address[] memory routers, // 3
        uint256[] memory routerType
    ) internal {
        for (uint256 i = 0; i < routers.length; ) {
            IERC20(tokens[i]).approve(address(routers[i]), amounts[i]);
            uint256 ii = i;
            unchecked { ++ii; }

            if (routerType[i] == 0) {
                address[] memory path;
                if (routers.length > i + 2 && routers[i + 1] == routers[i] && routers[i + 2] == routers[i]) {
                    path = new address[](4);
                    path[0] = tokens[i];
                    path[1] = tokens[i + 1];
                    path[2] = tokens[i + 2];
                    path[3] = tokens[i + 3];
                    unchecked { ii += 2; }
                } else if (routers.length > i + 1 && routers[i + 1] == routers[i]) {
                    path = new address[](3);
                    path[0] = tokens[i];
                    path[1] = tokens[i + 1];
                    path[2] = tokens[i + 2];
                    unchecked { ++ii; }
                } else {
                    path = new address[](2);
                    path[0] = tokens[i];
                    path[1] = tokens[i + 1];
                }
                
                uint256[] memory swapAmounts = IUniswapV2Router01(routers[i])
                    .swapExactTokensForTokens(
                        amounts[i],
                        amounts[ii],
                        path,
                        address(this),
                        block.timestamp
                    );

                amounts[ii] = swapAmounts[swapAmounts.length - 1];
            } 
            else if (routerType[i] == 1) {
                ISovrynSwapNetwork router = ISovrynSwapNetwork(routers[i]);

                IERC20[] memory conversionPath;
                if (routers.length > i + 2 && routers[i + 1] == address(router) && routers[i + 2] == address(router)) {
                    unchecked { ii += 2; }
                } else if (routers.length > i + 1 && routers[i + 1] == address(router)) {
                    unchecked { ++ii; }
                } 
                conversionPath = router.conversionPath(IERC20(tokens[i]), IERC20(tokens[ii]));

                amounts[ii] = router.convertByPath(conversionPath, amounts[i], amounts[ii], address(this), address(0), 0);
            } 
            else 
                require(false, "D");

            i = ii;
        }
    }

    function swap( 
        address[] calldata tokens,  // 4 / calldata instead of memory saves 2949 gas
        uint256[] calldata amounts, // 4
        address[] calldata routers, // 3
        uint256[] calldata routerType,
        uint256            deadline // 0x133713371337 to allow unprofitable trade
    ) payable external {
        require(whitelist[msg.sender], "C");
        require(block.timestamp <= deadline, "T");

        if (msg.value > 0)
            INativeWrapper(tokens[0]).deposit{value: msg.value}();
        else
            IERC20(tokens[0]).transferFrom(msg.sender, address(this), amounts[0]);

        _swap(tokens, amounts, routers, routerType);

        if (msg.value > 0) {
            INativeWrapper outToken = INativeWrapper(tokens[tokens.length - 1]); // not accessing a map twice is cheaper
            outToken.withdraw( outToken.balanceOf(address(this)) ); // not using a var = 10 gas

            uint256 balance = address(this).balance;
            require(balance > msg.value || deadline == 0x133713371337, "H"); // make sure it's a profitable trade

            payable(msg.sender).transfer(balance);
        } else {
            IERC20 outToken = IERC20(tokens[tokens.length - 1]);
            uint256 balance = outToken.balanceOf(address(this));
            if (address(outToken) == tokens[0])
                require(balance > amounts[0] || deadline == 0x133713371337, "H");

            outToken.transfer(msg.sender, balance);
        }
    }

    function blindexMintSwap(
        address stablePool,
        address collatToken,
        address bdxToken,
        address stableToken,
        uint256 inCollatAmount,
        uint256 inBdxAmount,
        uint256 outStableAmount,
        address swapRouter,
        uint256 outCollatAmount
    ) external payable {
        require(whitelist[msg.sender], "C");

        if (msg.value > 0)
            INativeWrapper(collatToken).deposit{value: msg.value}();
        else
            IERC20(collatToken).transferFrom(msg.sender, address(this), inCollatAmount);
        IERC20(bdxToken).transferFrom(msg.sender, address(this), inBdxAmount);
        
        uint256 oldStableBalance = IERC20(stableToken).balanceOf(address(this));

        IERC20(collatToken).approve(stablePool, inCollatAmount);
        IERC20(bdxToken).approve(stablePool, inBdxAmount);

        IBdStablePool(stablePool).mintFractionalBdStable(inCollatAmount, inBdxAmount, outStableAmount, false);

        // make sure we got enough minted stable
        uint256 mintedStableAmount = IERC20(stableToken).balanceOf(address(this)) - oldStableBalance;
        require(mintedStableAmount >= outStableAmount, "F");

        IERC20(stableToken).approve(swapRouter, mintedStableAmount);

        address[] memory path = new address[](2);
        path[0] = stableToken;
        path[1] = collatToken;

        uint256[] memory swapAmounts = IUniswapV2Router01(swapRouter)
            .swapExactTokensForTokens(
                mintedStableAmount,
                outCollatAmount,
                path,
                address(this),
                block.timestamp
            );

        uint256 outAmount = swapAmounts[swapAmounts.length - 1];
        require(outAmount >= outCollatAmount, "G");

        // send back output + change from minting
        if (msg.value > 0) {
            INativeWrapper(collatToken).withdraw( INativeWrapper(collatToken).balanceOf(address(this)) ); // not using a var = 10 gas
            payable(msg.sender).transfer( address(this).balance );
        } else {
            IERC20(collatToken).transfer(msg.sender, IERC20(collatToken).balanceOf(address(this)));
        }
        IERC20(bdxToken).transfer(msg.sender, IERC20(bdxToken).balanceOf(address(this)));
    }

    function withdraw(address token) external {
        require(msg.sender == owner, "A");
        IERC20(token).transfer(msg.sender, IERC20(token).balanceOf(address(this)));
    }

    function withdrawETH() external payable {
        require(msg.sender == owner, "A");
        payable(msg.sender).transfer(address(this).balance);
    }
}
