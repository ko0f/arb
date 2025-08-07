const { expect } = require("chai");
const hre = require("hardhat");
const ethers = hre.ethers;
const bn = ethers.BigNumber;

describe("Arbitrage", () => {

    describe("Access", () => {
        let ownerAccount, userAccount, unauthAccount, arb;

        beforeEach(async () => {
            [ownerAccount, userAccount, unauthAccount] = await ethers.getSigners();
    
            const Arbitrage = await ethers.getContractFactory("Arbitrage");
            arb = new hre.GasTracker(await Arbitrage.deploy(), {logAfterTx: true});
            await arb.deployed();
        });

        it("reject, not owner", async function () {
            await expect( arb.connect(userAccount).addUser(userAccount.address) ).to.be.revertedWith("A");
        });

        it("whitelists user", async function () {
            expect( await arb.value() ).to.eq(0);
            await arb.addUser(userAccount.address);
            await arb.connect(userAccount).setValue(1);
            expect( await arb.value() ).to.eq(1);
        });

        it("removes user", async function () {
            expect( await arb.value() ).to.eq(0);
            await arb.addUser(userAccount.address);
            await arb.connect(userAccount).setValue(1);
            expect( await arb.value() ).to.eq(1);
            await arb.connect(ownerAccount).removeUser(userAccount.address);
            await expect( arb.connect(userAccount).setValue(2) ).to.be.revertedWith("C");
            expect( await arb.value() ).to.eq(1);
        });
    });

});
