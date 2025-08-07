const { expect } = require("chai");
const hre = require("hardhat");
const ethers = hre.ethers;
const bn = ethers.BigNumber;

const compiledTestSovrynSwap = require("../artifacts-ext/sovryn/TestSovrynSwap.sol/TestSovrynSwap.json");
const compiledTestToken = require("../artifacts-ext/sovryn/TestToken.sol/TestToken.json");
const compiledTestWrbtc = require("../artifacts-ext/sovryn/TestWrbtc.sol/TestWrbtc.json");
const compiledWRBTC = require("../artifacts-ext/sovryn/WRBTC.sol/WRBTC.json");
const compiledProtocol = require("../artifacts-ext/sovryn/Protocol.sol/sovrynProtocol.json");
const compiledISovryn = require("../artifacts-ext/sovryn/ISovryn.sol/ISovryn.json");
const compiledSOV = require("../artifacts-ext/sovryn/SOV.sol/SOV.json");
const compiledProtocolSettings = require("../artifacts-ext/sovryn/ProtocolSettings.sol/ProtocolSettings.json");
const compiledProtocolSettingsMockup = require("../artifacts-ext/sovryn/ProtocolSettingsMockup.sol/ProtocolSettingsMockup.json");
const compiledLoanSettings = require("../artifacts-ext/sovryn/LoanSettings.sol/LoanSettings.json");
const compiledLoanMaintenance = require("../artifacts-ext/sovryn/LoanMaintenance.sol/LoanMaintenance.json");
const compiledAffiliates = require("../artifacts-ext/sovryn/Affiliates.sol/Affiliates.json");
const compiledSwapsExternal = require("../artifacts-ext/sovryn/SwapsExternal.sol/SwapsExternal.json");
const compiledPriceFeedsLocal = require("../artifacts-ext/sovryn/PriceFeedsLocal.sol/PriceFeedsLocal.json");
const compiledSwapsImplSovrynSwap = require("../artifacts-ext/sovryn/SwapsImplSovrynSwap.sol/SwapsImplSovrynSwap.json");

describe("Arbitrage", () => {

    describe("Sovryn", () => {
        let ownerAccount, userAccount, unauthAccount, arb;
        let sovrynSwapSimulator, WRBTC, TST, USDC;

        beforeEach(async () => {
            [ownerAccount, userAccount, unauthAccount] = await ethers.getSigners();

            const Arbitrage = await ethers.getContractFactory("Arbitrage");
            arb = new hre.GasTracker(await Arbitrage.deploy(), {logAfterTx: true});
            await arb.deployed();

            TST = await new ethers.ContractFactory(compiledTestToken.abi, compiledTestToken.bytecode, ownerAccount).deploy('Test token', 'TST', 18, ethers.utils.parseUnits("100000", "ether"));
            USDC = await new ethers.ContractFactory(compiledTestToken.abi, compiledTestToken.bytecode, ownerAccount).deploy('USDC token', 'USDC', 18, ethers.utils.parseUnits("100000", "ether"));
            WRBTC = await new ethers.ContractFactory(compiledTestWrbtc.abi, compiledTestWrbtc.bytecode, ownerAccount).deploy();
            const sovrynproxy = await new ethers.ContractFactory(compiledProtocol.abi, compiledProtocol.bytecode, ownerAccount).deploy();
            const sovryn = new ethers.ContractFactory(compiledISovryn.abi, compiledISovryn.bytecode, ownerAccount).attach(sovrynproxy.address);            
            const tokenSOV = await new ethers.ContractFactory(compiledSOV.abi, compiledSOV.bytecode, ownerAccount).deploy(ethers.utils.parseUnits("1000", "ether"));
            const ProtocolSettings = await new ethers.ContractFactory(compiledProtocolSettings.abi, compiledProtocolSettings.bytecode, ownerAccount).deploy();
            const ProtocolSettingsMockup = await new ethers.ContractFactory(compiledProtocolSettingsMockup.abi, compiledProtocolSettingsMockup.bytecode, ownerAccount).deploy();
            const LoanSettings = await new ethers.ContractFactory(compiledLoanSettings.abi, compiledLoanSettings.bytecode, ownerAccount).deploy();
            const LoanMaintenance = await new ethers.ContractFactory(compiledLoanMaintenance.abi, compiledLoanMaintenance.bytecode, ownerAccount).deploy();
            const Affiliates = await new ethers.ContractFactory(compiledAffiliates.abi, compiledAffiliates.bytecode, ownerAccount).deploy();
            const SwapsExternal = await new ethers.ContractFactory(compiledSwapsExternal.abi, compiledSwapsExternal.bytecode, ownerAccount).deploy();

            await sovryn.replaceContract(ProtocolSettings.address);
            await sovryn.replaceContract(ProtocolSettingsMockup.address);
            await sovryn.replaceContract(LoanSettings.address);
            await sovryn.replaceContract(LoanMaintenance.address);
            await sovryn.replaceContract(SwapsExternal.address);
            await sovryn.replaceContract(Affiliates.address);

            await sovryn.setWrbtcToken(WRBTC.address);
            await sovryn.setSovrynProtocolAddress(sovryn.address);
            await sovryn.setSOVTokenAddress(tokenSOV.address);
    
            const feeds = await new ethers.ContractFactory(compiledPriceFeedsLocal.abi, compiledPriceFeedsLocal.bytecode, ownerAccount).deploy(WRBTC.address, sovryn.address);
            await feeds.setRates(TST.address, WRBTC.address, ethers.utils.parseUnits("1", "ether"));
            await feeds.setRates(TST.address, USDC.address, ethers.utils.parseUnits("100", "ether"));

            const swaps = await new ethers.ContractFactory(compiledSwapsImplSovrynSwap.abi, compiledSwapsImplSovrynSwap.bytecode, ownerAccount).deploy();
            sovrynSwapSimulator = await new ethers.ContractFactory(compiledTestSovrynSwap.abi, compiledTestSovrynSwap.bytecode, ownerAccount).deploy(feeds.address);
            await sovryn.setSovrynSwapContractRegistryAddress(sovrynSwapSimulator.address);
            await sovryn.setSupportedTokens([TST.address, WRBTC.address, USDC.address], [true, true, true]);
            await sovryn.setPriceFeedContract(
                feeds.address //priceFeeds
            );
            await sovryn.setSwapsImplContract(
                swaps.address // swapsImpl
            );
            await sovryn.setFeesController(ownerAccount.address);
    
            await WRBTC.mint(sovryn.address, ethers.utils.parseUnits("500", "ether"));
            await WRBTC.mint(ownerAccount.address, ethers.utils.parseUnits("500", "ether"));
            await TST.mint(ownerAccount.address, ethers.utils.parseUnits("50000", "ether"));
            await TST.approve(arb.address, ethers.utils.parseUnits("50000", "ether"));
            await USDC.mint(ownerAccount.address, ethers.utils.parseUnits("50000", "ether"));
            await USDC.approve(arb.address, ethers.utils.parseUnits("50000", "ether"));
        });

        it("swap directly, using sim", async () => {
            const balance1 = await TST.balanceOf(ownerAccount.address);
            const path = await sovrynSwapSimulator.conversionPath(TST.address, WRBTC.address);
            await sovrynSwapSimulator.convertByPath(path, ethers.utils.parseUnits("5", "ether"), "0", ownerAccount.address, ownerAccount.address, "0");
            const balance2 = await TST.balanceOf(ownerAccount.address);
            expect(balance1.sub(balance2).toString()).to.eq( ethers.utils.parseUnits("5", "ether"));
        });

        it("swaps two tokens", async () => {
            await arb.swap(
                [TST.address, WRBTC.address],
                [ethers.utils.parseUnits("50", "ether"), "0"],
                [sovrynSwapSimulator.address],
                ["1"],
                "999999999999999999"
            );
        })

        it("swaps three tokens", async () => {
            await arb.swap(
                [TST.address, WRBTC.address, USDC.address],
                [ethers.utils.parseUnits("50", "ether"), "0", "0"],
                [sovrynSwapSimulator.address, sovrynSwapSimulator.address],
                ["1", "1"],
                "999999999999999999"
            );
        })

        it("reverts unprofitable swap: TST → WRBTC → USDC → TST", async () => {
            const tx = arb.swap(
                [TST.address, WRBTC.address, USDC.address, TST.address],
                [ethers.utils.parseUnits("10", "ether"), "0", "0"],
                [sovrynSwapSimulator.address, sovrynSwapSimulator.address],
                ["1", "1"],
                "999999999999999999"
            );
            await expect(tx).to.be.revertedWith("H");
        })

        // it("swap: STACK → USDC → ETH → STACK", async () => {
        //     // create arbitrage
        //     await uniswapRouter.swapExactTokensForETH(
        //         ethers.utils.parseUnits("60000", "ether"), "0", 
        //         [STACK.address, WETH.address], 
        //         ownerAccount.address, 
        //         "99999999999999999");
        
        //     const balance1 = await STACK.balanceOf(ownerAccount.address);
        //     const tx = await arb.swap(
        //         [STACK.address, USDC.address, WETH.address, STACK.address],
        //         [ethers.utils.parseUnits("600", "ether"), "0", "0", "0"],
        //         [uniswapRouter.address, uniswapRouter.address, uniswapRouter.address],
        //         ["0", "0", "0"],
        //         "999999999999999999"
        //     );
        //     const receipt = await tx.wait();

        //     let balance2 = await STACK.balanceOf(ownerAccount.address);
        //     expect(balance2.gt(balance1)).to.be.true; // expect to be profitable
        //     expect(balance2.sub(balance1).toString()).to.eq("113534106150610197516"); // 113.53410615061019 STACK
        // })

        it("reverts unprofitable swap: WRBTC → TST → USDC → WRBTC", async () => {
            const tx = arb.swap(
                [WRBTC.address, TST.address, USDC.address, WRBTC.address],
                [ethers.utils.parseUnits("0.01", "ether"), "0", "0", "0"],
                [sovrynSwapSimulator.address, sovrynSwapSimulator.address, sovrynSwapSimulator.address],
                ["1", "1", "1"],
                "999999999999999999",
                {value: ethers.utils.parseUnits("0.01", "ether")});
            await expect(tx).to.be.revertedWith("H");
        })

        // it("swap: ETH → STACK → USDC → ETH", async () => {
        //     // create arbitrage
        //     await uniswapRouter.swapExactETHForTokens("0", 
        //         [WETH.address, USDC.address], 
        //         ownerAccount.address, 
        //         "99999999999999999", 
        //         {value: ethers.utils.parseUnits("1", "ether")});

        //     let balance1 = await ownerAccount.getBalance();
        //     // balBefore = balBefore.div(bn.from(10).pow(18));

        //     const tx = await arb.swap(
        //         [WETH.address, STACK.address, USDC.address, WETH.address],
        //         [ethers.utils.parseUnits("0.01", "ether"), "0", "0", "0"],
        //         [uniswapRouter.address, uniswapRouter.address, uniswapRouter.address],
        //         ["0", "0", "0"],
        //         "999999999999999999",
        //         {value: ethers.utils.parseUnits("0.01", "ether")});
        //     const receipt = await tx.wait();

        //     let balance2 = await ownerAccount.getBalance();
        //     balance2 = balance2.add(receipt.gasUsed.mul(tx.gasPrice)); // add gas cost
        //     expect(balance2.gt(balance1)).to.be.true; // expect profit
        //     expect(balance2.sub(balance1).toString()).to.eq("1892411530484555"); // 0.001892411530485
        // })

    });

});
