import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

async function deployMyToken() {
  const [owner, recipient, spender] = await ethers.getSigners();
  const initialSupply = ethers.parseEther("1000000");
  const token = await ethers.deployContract("MyToken", [initialSupply]);
  await token.waitForDeployment();
  return { token, owner, recipient, spender, initialSupply };
}

describe("MyToken", function () {
  it("Assigns the initial supply and ownership to the deployer", async function () {
    const { token, owner, initialSupply } = await networkHelpers.loadFixture(deployMyToken);
    expect(await token.name()).to.equal("MyToken");
    expect(await token.symbol()).to.equal("MTK");
    expect(await token.decimals()).to.equal(18n);
    expect(await token.owner()).to.equal(owner.address);
    expect(await token.totalSupply()).to.equal(initialSupply);
    expect(await token.balanceOf(owner.address)).to.equal(initialSupply);
  });

  it("Allows the owner to mint tokens to another account", async function () {
    const { token, recipient, initialSupply } = await networkHelpers.loadFixture(deployMyToken);
    const amount = ethers.parseEther("100");
    await (await token.mint(recipient.address, amount)).wait();
    expect(await token.balanceOf(recipient.address)).to.equal(amount);
    expect(await token.totalSupply()).to.equal(initialSupply + amount);
  });

  it("Rejects minting by a non-owner", async function () {
    const { token, recipient, initialSupply } = await networkHelpers.loadFixture(deployMyToken);
    await expect(token.connect(recipient).mint(recipient.address, 1n))
      .to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount")
      .withArgs(recipient.address);
    expect(await token.totalSupply()).to.equal(initialSupply);
    expect(await token.balanceOf(recipient.address)).to.equal(0n);
  });

  it("Transfers tokens and updates both balances without changing the supply", async function () {
    const { token, owner, recipient, initialSupply } = await networkHelpers.loadFixture(deployMyToken);
    const amount = ethers.parseEther("250");
    await (await token.transfer(recipient.address, amount)).wait();
    expect(await token.balanceOf(owner.address)).to.equal(initialSupply - amount);
    expect(await token.balanceOf(recipient.address)).to.equal(amount);
    expect(await token.totalSupply()).to.equal(initialSupply);
  });

  it("Rejects a transfer exceeding the sender's balance", async function () {
    const { token, owner, recipient, initialSupply } = await networkHelpers.loadFixture(deployMyToken);
    await expect(token.transfer(recipient.address, initialSupply + 1n))
      .to.be.revertedWithCustomError(token, "ERC20InsufficientBalance")
      .withArgs(owner.address, initialSupply, initialSupply + 1n);
    expect(await token.balanceOf(owner.address)).to.equal(initialSupply);
    expect(await token.balanceOf(recipient.address)).to.equal(0n);
  });

  it("Allows transferFrom within an approved allowance", async function () {
    const { token, owner, recipient, spender, initialSupply } = await networkHelpers.loadFixture(deployMyToken);
    const amount = ethers.parseEther("50");
    await (await token.approve(spender.address, amount)).wait();
    await (await token.connect(spender).transferFrom(owner.address, recipient.address, amount)).wait();
    expect(await token.balanceOf(owner.address)).to.equal(initialSupply - amount);
    expect(await token.balanceOf(recipient.address)).to.equal(amount);
    expect(await token.allowance(owner.address, spender.address)).to.equal(0n);
    expect(await token.totalSupply()).to.equal(initialSupply);
  });

  it("Rejects transferFrom without an allowance", async function () {
    const { token, owner, recipient, spender } = await networkHelpers.loadFixture(deployMyToken);
    await expect(token.connect(spender).transferFrom(owner.address, recipient.address, 1n))
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance")
      .withArgs(spender.address, 0n, 1n);
  });
});
