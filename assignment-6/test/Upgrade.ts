import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();
const implementationSlot = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";

async function deployProxy() {
  const [owner, recipient, spender] = await ethers.getSigners();
  const initialSupply = ethers.parseEther("1000000");
  const implementationV1 = await ethers.deployContract("MyTokenV1");
  const initializationData = implementationV1.interface.encodeFunctionData("initialize", [initialSupply]);
  const proxy = await ethers.deployContract("TokenProxy", [await implementationV1.getAddress(), initializationData]);
  const proxyAddress = await proxy.getAddress();
  const tokenV1 = await ethers.getContractAt("MyTokenV1", proxyAddress);
  return { owner, recipient, spender, initialSupply, implementationV1, proxyAddress, tokenV1 };
}

describe("UUPS token upgrade", function () {
  it("Initializes the proxy with the deployer's ownership and token supply", async function () {
    const { tokenV1, owner, initialSupply } = await networkHelpers.loadFixture(deployProxy);
    expect(await tokenV1.name()).to.equal("MyToken");
    expect(await tokenV1.symbol()).to.equal("MTK");
    expect(await tokenV1.decimals()).to.equal(18n);
    expect(await tokenV1.owner()).to.equal(owner.address);
    expect(await tokenV1.totalSupply()).to.equal(initialSupply);
    expect(await tokenV1.balanceOf(owner.address)).to.equal(initialSupply);
  });

  it("Mints and transfers through V1 while updating balances", async function () {
    const { tokenV1, owner, recipient, initialSupply } = await networkHelpers.loadFixture(deployProxy);
    const mintedAmount = ethers.parseEther("100");
    const transferredAmount = ethers.parseEther("25");
    await (await tokenV1.mint(owner.address, mintedAmount)).wait();
    await (await tokenV1.transfer(recipient.address, transferredAmount)).wait();
    expect(await tokenV1.balanceOf(owner.address)).to.equal(initialSupply + mintedAmount - transferredAmount);
    expect(await tokenV1.balanceOf(recipient.address)).to.equal(transferredAmount);
    expect(await tokenV1.totalSupply()).to.equal(initialSupply + mintedAmount);
  });

  it("Rejects minting by a non-owner", async function () {
    const { tokenV1, recipient } = await networkHelpers.loadFixture(deployProxy);
    await expect(tokenV1.connect(recipient).mint(recipient.address, 1n))
      .to.be.revertedWithCustomError(tokenV1, "OwnableUnauthorizedAccount")
      .withArgs(recipient.address);
  });

  it("Prevents reinitializing the proxy", async function () {
    const { tokenV1, initialSupply } = await networkHelpers.loadFixture(deployProxy);
    await expect(tokenV1.initialize(initialSupply)).to.be.revertedWithCustomError(tokenV1, "InvalidInitialization");
  });

  it("Disables initialization on both implementation contracts", async function () {
    const { implementationV1, initialSupply } = await networkHelpers.loadFixture(deployProxy);
    const implementationV2 = await ethers.deployContract("MyTokenV2");
    await expect(implementationV1.initialize(initialSupply)).to.be.revertedWithCustomError(implementationV1, "InvalidInitialization");
    await expect(implementationV2.initialize(initialSupply)).to.be.revertedWithCustomError(implementationV2, "InvalidInitialization");
  });

  it("Rejects an upgrade by a non-owner and keeps the original implementation", async function () {
    const { tokenV1, recipient, proxyAddress, implementationV1 } = await networkHelpers.loadFixture(deployProxy);
    const implementationV2 = await ethers.deployContract("MyTokenV2");
    await expect(tokenV1.connect(recipient).upgradeToAndCall(await implementationV2.getAddress(), "0x"))
      .to.be.revertedWithCustomError(tokenV1, "OwnableUnauthorizedAccount")
      .withArgs(recipient.address);
    const storedImplementation = await ethers.provider.getStorage(proxyAddress, implementationSlot);
    expect(ethers.getAddress(`0x${storedImplementation.slice(-40)}`)).to.equal(await implementationV1.getAddress());
  });

  it("Upgrades to V2 while preserving balances, allowances, ownership and metadata", async function () {
    const { tokenV1, owner, recipient, spender, proxyAddress } = await networkHelpers.loadFixture(deployProxy);
    await (await tokenV1.mint(owner.address, ethers.parseEther("100"))).wait();
    await (await tokenV1.transfer(recipient.address, ethers.parseEther("25"))).wait();
    const approvedAmount = ethers.parseEther("10");
    await (await tokenV1.approve(spender.address, approvedAmount)).wait();
    const ownerBalanceBefore = await tokenV1.balanceOf(owner.address);
    const recipientBalanceBefore = await tokenV1.balanceOf(recipient.address);
    const totalSupplyBefore = await tokenV1.totalSupply();
    const implementationV2 = await ethers.deployContract("MyTokenV2");
    await expect(tokenV1.upgradeToAndCall(await implementationV2.getAddress(), "0x"))
      .to.emit(tokenV1, "Upgraded").withArgs(await implementationV2.getAddress());
    const tokenV2 = await ethers.getContractAt("MyTokenV2", proxyAddress);
    expect(await tokenV2.version()).to.equal("V2");
    expect(await tokenV2.balanceOf(owner.address)).to.equal(ownerBalanceBefore);
    expect(await tokenV2.balanceOf(recipient.address)).to.equal(recipientBalanceBefore);
    expect(await tokenV2.totalSupply()).to.equal(totalSupplyBefore);
    expect(await tokenV2.allowance(owner.address, spender.address)).to.equal(approvedAmount);
    expect(await tokenV2.owner()).to.equal(owner.address);
    expect(await tokenV2.name()).to.equal("MyToken");
    expect(await tokenV2.symbol()).to.equal("MTK");
    const storedImplementation = await ethers.provider.getStorage(proxyAddress, implementationSlot);
    expect(ethers.getAddress(`0x${storedImplementation.slice(-40)}`)).to.equal(await implementationV2.getAddress());
    await (await tokenV2.connect(recipient).transfer(owner.address, ethers.parseEther("1"))).wait();
    await (await tokenV2.mint(recipient.address, ethers.parseEther("2"))).wait();
    expect(await tokenV2.balanceOf(recipient.address)).to.equal(recipientBalanceBefore + ethers.parseEther("1"));
  });
});
