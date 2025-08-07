const { expect } = require("chai");
const hre = require("hardhat");
const ethers = hre.ethers;
const bn = ethers.BigNumber;

const compiledUniswapPair = require("@uniswap/v2-core/build/UniswapV2Pair");
const compiledUniswapFactory = require("@uniswap/v2-core/build/UniswapV2Factory.json");
const compiledWETH = require("canonical-weth/build/contracts/WETH9.json");
const compiledUniswapRouter = require("@uniswap/v2-periphery/build/UniswapV2Router02");

describe("Arbitrage", () => {

    describe("Uniswap", () => {
        let ownerAccount, userAccount, unauthAccount, arb;
        let tokenFactory, STACK, USDC, WETH, SOV;
        let uniswapFactory, uniswapRouter, uniswapSTACK_USDC, uniswapSTACK_WETH, uniswapUSDC_WETH;
        let uniswapFactory2, uniswapRouter2, uniswapSOV_USDC, uniswapSOV_WETH;

        async function getTokenReserves(pair, token) {
            const reserves = await pair.getReserves();
            if (token == await pair.token0())
                return reserves[0];
            return reserves[1];
        }

        beforeEach(async () => {
            [ownerAccount, userAccount, unauthAccount] = await ethers.getSigners();

            const Arbitrage = await ethers.getContractFactory("Arbitrage");
            arb = new hre.GasTracker(await Arbitrage.deploy(), {logAfterTx: true});
            await arb.deployed();

            uniswapFactory = await new ethers.ContractFactory(compiledUniswapFactory.interface, compiledUniswapFactory.bytecode, ownerAccount).deploy(ownerAccount.address);
            uniswapFactory2 = await new ethers.ContractFactory(compiledUniswapFactory.interface, compiledUniswapFactory.bytecode, ownerAccount).deploy(ownerAccount.address);

            WETH = await new ethers.ContractFactory(compiledWETH.abi, compiledWETH.bytecode, ownerAccount).deploy();

            uniswapRouter = await new ethers.ContractFactory(compiledUniswapRouter.abi, compiledUniswapRouter.bytecode, ownerAccount).deploy(uniswapFactory.address, WETH.address);
            uniswapRouter2 = await new ethers.ContractFactory(compiledUniswapRouter.abi, compiledUniswapRouter.bytecode, ownerAccount).deploy(uniswapFactory2.address, WETH.address);

            tokenFactory = await ethers.getContractFactory("Token");
            STACK = await tokenFactory.deploy("STACK", "STACK", ethers.utils.parseUnits("1000000", "ether"));
            SOV = await tokenFactory.deploy("SOV", "SOV", ethers.utils.parseUnits("1000000", "ether"));
            USDC = await tokenFactory.deploy("USDC", "USDC", ethers.utils.parseUnits("1000000", "ether")); // 6 decimals
            // tokenC = await tokenFactory.deploy("DFYN", "DFYN", ethers.utils.parseUnits("1000000", "ether"));
            await STACK.deployed();
            await SOV.deployed();
            await USDC.deployed();
            // await tokenC.deployed();

            await STACK.approve(uniswapRouter.address, ethers.utils.parseUnits("999999999999", "ether"));
            await USDC.approve(uniswapRouter.address, ethers.utils.parseUnits("999999999999", "ether"));
            await STACK.approve(arb.address, ethers.utils.parseUnits("999999999999", "ether"));
            await USDC.approve(arb.address, ethers.utils.parseUnits("999999999999", "ether"));
            await SOV.approve(uniswapRouter2.address, ethers.utils.parseUnits("999999999999", "ether"));
            await USDC.approve(uniswapRouter2.address, ethers.utils.parseUnits("999999999999", "ether"));
            // await tokenC.approve(uniswapRouter.address, ethers.utils.parseUnits("999999999999", "ether"));
            await WETH.approve(uniswapRouter.address, ethers.utils.parseUnits("20", "ether"));
            await WETH.approve(uniswapRouter2.address, ethers.utils.parseUnits("10", "ether"));
            await WETH.deposit({value: ethers.utils.parseUnits("30", "ether")});

            await uniswapFactory.createPair(STACK.address, USDC.address);
            await uniswapRouter.addLiquidity(
                STACK.address, 
                USDC.address, // 1 STACK = 0.05 USDC
                ethers.utils.parseUnits("100000", "ether"), 
                ethers.utils.parseUnits("5000", "ether"), 
                ethers.utils.parseUnits("100000", "ether"), 
                ethers.utils.parseUnits("5000", "ether"), 
                ownerAccount.address, "99999999999999");

            await uniswapFactory.createPair(WETH.address, USDC.address);
            await uniswapRouter.addLiquidity(
                WETH.address, 
                USDC.address, // 1 ETH = 3,000 USDC
                ethers.utils.parseUnits("10", "ether"), 
                ethers.utils.parseUnits("30000", "ether"), 
                ethers.utils.parseUnits("10", "ether"), 
                ethers.utils.parseUnits("30000", "ether"), 
                ownerAccount.address, "99999999999999");

            await uniswapFactory.createPair(WETH.address, STACK.address);
            await uniswapRouter.addLiquidity(
                WETH.address, 
                STACK.address, // 1 ETH = 60,000 STACK 
                ethers.utils.parseUnits("10", "ether"), 
                ethers.utils.parseUnits("600000", "ether"), 
                ethers.utils.parseUnits("10", "ether"), 
                ethers.utils.parseUnits("600000", "ether"), 
                ownerAccount.address, "99999999999999");

            await uniswapFactory2.createPair(WETH.address, SOV.address);
            await uniswapRouter2.addLiquidity(
                WETH.address, 
                SOV.address, // 1 ETH = 60,000 STACK 
                ethers.utils.parseUnits("10", "ether"), 
                ethers.utils.parseUnits("600000", "ether"), 
                ethers.utils.parseUnits("10", "ether"), 
                ethers.utils.parseUnits("600000", "ether"), 
                ownerAccount.address, "99999999999999");
    
            await uniswapFactory2.createPair(SOV.address, USDC.address);
            await uniswapRouter2.addLiquidity(
                SOV.address, 
                USDC.address, // 1 STACK = 0.05 USDC
                ethers.utils.parseUnits("100000", "ether"), 
                ethers.utils.parseUnits("5000", "ether"), 
                ethers.utils.parseUnits("100000", "ether"), 
                ethers.utils.parseUnits("5000", "ether"), 
                ownerAccount.address, "99999999999999");

            let pairAddress = await uniswapFactory.getPair(STACK.address, USDC.address);
            uniswapSTACK_USDC = new ethers.ContractFactory(compiledUniswapPair.abi, compiledUniswapPair.bytecode, ownerAccount).attach(pairAddress);
            pairAddress = await uniswapFactory.getPair(USDC.address, WETH.address);
            uniswapUSDC_WETH = new ethers.ContractFactory(compiledUniswapPair.abi, compiledUniswapPair.bytecode, ownerAccount).attach(pairAddress);
            pairAddress = await uniswapFactory.getPair(STACK.address, WETH.address);
            uniswapSTACK_WETH = new ethers.ContractFactory(compiledUniswapPair.abi, compiledUniswapPair.bytecode, ownerAccount).attach(pairAddress);
            pairAddress = await uniswapFactory2.getPair(SOV.address, USDC.address);
            uniswapSOV_USDC = new ethers.ContractFactory(compiledUniswapPair.abi, compiledUniswapPair.bytecode, ownerAccount).attach(pairAddress);
            pairAddress = await uniswapFactory2.getPair(SOV.address, WETH.address);
            uniswapSOV_WETH = new ethers.ContractFactory(compiledUniswapPair.abi, compiledUniswapPair.bytecode, ownerAccount).attach(pairAddress);
        });

        it("swaps 2 tokens", async () => {
            await arb.swap(
                [USDC.address, WETH.address],
                [ethers.utils.parseUnits("50", "ether"), "0"],
                [uniswapRouter.address],
                ["0"],
                "999999999999999999"
            );
        })

        it("swaps 3 tokens", async () => {
            await arb.swap(
                [USDC.address, WETH.address, STACK.address],
                [ethers.utils.parseUnits("50", "ether"), "0", "0"],
                [uniswapRouter.address, uniswapRouter.address],
                ["0", "0"],
                "999999999999999999"
            );
        })

        it("swaps 3 tokens, 2 exchanges", async () => {
            await arb.swap(
                [STACK.address, USDC.address, SOV.address],
                [ethers.utils.parseUnits("50", "ether"), "0", "0"],
                [uniswapRouter.address, uniswapRouter2.address],
                ["0", "0"],
                "999999999999999999"
            );
        })

        it("swaps 4 tokens, 2 exchanges", async () => {
            // create arbitrage
            await uniswapRouter.swapExactTokensForETH(
                ethers.utils.parseUnits("4000", "ether"), "0", 
                [USDC.address, WETH.address], 
                ownerAccount.address, 
                "99999999999999999"
            );

            await arb.swap(
                [WETH.address, USDC.address, SOV.address, WETH.address],
                [ethers.utils.parseUnits("0.01", "ether"), "0", "0", "0"],
                [uniswapRouter.address, uniswapRouter2.address, uniswapRouter2.address],
                ["0", "0", "0"],
                "999999999999999999",
                {value: ethers.utils.parseUnits("0.01", "ether")}
            );
        })

        it("reverts unprofitable swap: STACK → USDC → ETH → STACK", async () => {
            const tx = arb.swap(
                [STACK.address, USDC.address, WETH.address, STACK.address],
                [ethers.utils.parseUnits("10000", "ether"), "0", "0"],
                [uniswapRouter.address, uniswapRouter.address],
                ["0", "0"],
                "999999999999999999"
            );
            await expect(tx).to.be.revertedWith("H");
        })

        it("allows unprofitable swap: STACK → USDC → ETH → STACK", async () => {
            const balance1 = await STACK.balanceOf(ownerAccount.address);
            const tx = await arb.swap(
                [STACK.address, USDC.address, WETH.address, STACK.address],
                [ethers.utils.parseUnits("10000", "ether"), "0", "0"],
                [uniswapRouter.address, uniswapRouter.address],
                ["0", "0"],
                "0x133713371337"
            );
            const balance2 = await STACK.balanceOf(ownerAccount.address);
            expect(balance2.lt(balance1)).to.be.true; // expect to be NOT profitable
        })

        it("swap: STACK → USDC → ETH → STACK", async () => {
            // create arbitrage
            await uniswapRouter.swapExactTokensForETH(
                ethers.utils.parseUnits("60000", "ether"), "0", 
                [STACK.address, WETH.address], 
                ownerAccount.address, 
                "99999999999999999"
            );
        
            const balance1 = await STACK.balanceOf(ownerAccount.address);
            const tx = await arb.swap(
                [STACK.address, USDC.address, WETH.address, STACK.address],
                [ethers.utils.parseUnits("600", "ether"), "0", "0", "0"],
                [uniswapRouter.address, uniswapRouter.address, uniswapRouter.address],
                ["0", "0", "0"],
                "999999999999999999"
            );
            let balance2 = await STACK.balanceOf(ownerAccount.address);
            expect(balance2.gt(balance1)).to.be.true; // expect to be profitable
            expect(balance2.sub(balance1).toString()).to.eq("113534106150610197516"); // 113.53410615061019 STACK
        })

        it("reverts unprofitable swap: ETH → STACK → USDC → ETH", async () => {
            const tx = arb.swap(
                [WETH.address, STACK.address, USDC.address, WETH.address],
                [ethers.utils.parseUnits("0.01", "ether"), "0", "0", "0"],
                [uniswapRouter.address, uniswapRouter.address, uniswapRouter.address],
                ["0", "0", "0"],
                "999999999999999999",
                {value: ethers.utils.parseUnits("0.01", "ether"), gasLimit: "1000000"});
            await expect(tx).to.be.revertedWith("H");
        })

        it("swap: ETH → STACK → USDC → ETH", async () => {
            // create arbitrage
            await uniswapRouter.swapExactETHForTokens("0", 
                [WETH.address, USDC.address], 
                ownerAccount.address, 
                "99999999999999999",
                {value: ethers.utils.parseUnits("1", "ether")});

            let balance1 = await ownerAccount.getBalance();
            // balBefore = balBefore.div(bn.from(10).pow(18));

            const tx = await arb.swap(
                [WETH.address, STACK.address, USDC.address, WETH.address],
                [ethers.utils.parseUnits("0.01", "ether"), "0", "0", "0"],
                [uniswapRouter.address, uniswapRouter.address, uniswapRouter.address],
                ["0", "0", "0"],
                "999999999999999999",
                {value: ethers.utils.parseUnits("0.01", "ether")});
            const receipt = await tx.wait();

            let balance2 = await ownerAccount.getBalance();
            balance2 = balance2.add(receipt.gasUsed.mul(tx.gasPrice)); // add gas cost
            expect(balance2.gt(balance1)).to.be.true; // expect profit
            expect(balance2.sub(balance1).toString()).to.eq("1892411530484555"); // 0.001892411530485
        })

    });

});
