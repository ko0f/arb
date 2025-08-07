const { expect } = require("chai");
const hre = require("hardhat");
const ethers = hre.ethers;
const bn = ethers.BigNumber;

const compiledWETH = require("canonical-weth/build/contracts/WETH9.json");

describe("Arbitrage", () => {

    describe("Redcue", () => {
        let ownerAccount, userAccount, unauthAccount, arb, WETH;

        beforeEach(async () => {
            [ownerAccount, userAccount, unauthAccount] = await ethers.getSigners();
    
            const Arbitrage = await ethers.getContractFactory("Arbitrage");
            arb = new hre.GasTracker(await Arbitrage.deploy(), {logAfterTx: true});
            await arb.deployed();

            WETH = await new ethers.ContractFactory(compiledWETH.abi, compiledWETH.bytecode, ownerAccount).deploy();
        });

        it("rescues ETH", async function () {
            await ownerAccount.sendTransaction({to: arb.address, value: ethers.utils.parseUnits("1", "ether")});
            const balance1 = await ownerAccount.getBalance();
            const tx = await arb.withdrawETH();
            const receipt = await tx.wait();
            let balance2 = await ownerAccount.getBalance();
            balance2 = balance2.add(receipt.gasUsed.mul(tx.gasPrice)); // add gas cost
            expect(balance2.gt(balance1)).to.be.true;
            expect(balance1.add(ethers.utils.parseUnits("1", "ether")).toString()).to.eq(balance2.toString());
        });

        it("rescues tokens", async function () {
            const tokenFactory = await ethers.getContractFactory("Token");
            const STACK = await tokenFactory.deploy("STACK", "STACK", ethers.utils.parseUnits("1000000", "ether"));
            await STACK.deployed();

            await STACK.transfer(arb.address, ethers.utils.parseUnits("1", "ether"));
            const balance1 = await STACK.balanceOf(ownerAccount.address);
            const tx = await arb.withdraw(STACK.address);
            const balance2 = await STACK.balanceOf(ownerAccount.address);
            expect(balance2.gt(balance1)).to.be.true;
            expect(balance1.add(ethers.utils.parseUnits("1", "ether")).toString()).to.eq(balance2.toString());
        });
    });

});
