const { expect } = require("chai");
const hre = require("hardhat");
const ethers = hre.ethers;
const bn = ethers.BigNumber;

describe("Arbitrage", () => {

    describe("Failure", () => {
        let ownerAccount, userAccount, unauthAccount, arb;

        beforeEach(async () => {
            [ownerAccount, userAccount, unauthAccount] = await ethers.getSigners();
    
            const Arbitrage = await ethers.getContractFactory("Arbitrage");
            arb = new hre.GasTracker(await Arbitrage.deploy(), {logAfterTx: true});
            await arb.deployed();
        });

        it("timeout", async function () {
            const tx = arb.swap(
                [ownerAccount.address, userAccount.address],
                [ethers.utils.parseUnits("10000", "ether"), "0"],
                [ownerAccount.address],
                ["0"],
                Math.trunc(+new Date() / 1000) - 60, // 1 minute ago
            );
            await expect(tx).to.be.revertedWith("T")
        });
    });

});
