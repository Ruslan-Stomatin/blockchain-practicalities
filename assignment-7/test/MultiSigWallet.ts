import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();
const amount = ethers.parseEther("0.001");

async function deployWallet() {
  const [firstOwner, secondOwner, recipient, outsider] = await ethers.getSigners();
  const wallet = await ethers.deployContract("MultiSigWallet", [[firstOwner.address, secondOwner.address], 2]);
  await (await firstOwner.sendTransaction({ to: await wallet.getAddress(), value: amount * 2n })).wait();
  return { wallet, firstOwner, secondOwner, recipient, outsider };
}

async function submitTransfer() {
  const fixture = await deployWallet();
  await (await fixture.wallet.submitTransaction(fixture.recipient.address, amount)).wait();
  return fixture;
}

async function approveTransfer() {
  const fixture = await submitTransfer();
  await (await fixture.wallet.confirmTransaction(0)).wait();
  await (await fixture.wallet.connect(fixture.secondOwner).confirmTransaction(0)).wait();
  return fixture;
}

describe("MultiSigWallet", function () {
  it("Stores distinct owners and the threshold", async function () {
    const { wallet, firstOwner, secondOwner, outsider } = await networkHelpers.loadFixture(deployWallet);
    expect(await wallet.owners(0)).to.equal(firstOwner.address);
    expect(await wallet.owners(1)).to.equal(secondOwner.address);
    expect(await wallet.isOwner(firstOwner.address)).to.equal(true);
    expect(await wallet.isOwner(outsider.address)).to.equal(false);
    expect(await wallet.requiredConfirmations()).to.equal(2n);
    expect(await wallet.getTransactionCount()).to.equal(0n);
  });

  it("Rejects empty, zero-address and duplicate owners", async function () {
    const [owner] = await ethers.getSigners();
    for (const owners of [[], [ethers.ZeroAddress], [owner.address, owner.address]]) {
      await expect(ethers.deployContract("MultiSigWallet", [owners, 1]))
        .to.be.revertedWithCustomError(await ethers.getContractFactory("MultiSigWallet"), "InvalidOwners");
    }
  });

  it("Rejects zero and unattainable thresholds", async function () {
    const [owner] = await ethers.getSigners();
    for (const threshold of [0, 2]) {
      await expect(ethers.deployContract("MultiSigWallet", [[owner.address], threshold]))
        .to.be.revertedWithCustomError(await ethers.getContractFactory("MultiSigWallet"), "InvalidThreshold");
    }
  });

  it("Accepts deposits from non-owners and logs them", async function () {
    const { wallet, outsider } = await networkHelpers.loadFixture(deployWallet);
    await expect(outsider.sendTransaction({ to: await wallet.getAddress(), value: amount }))
      .to.emit(wallet, "Deposit").withArgs(outsider.address, amount);
    expect(await ethers.provider.getBalance(await wallet.getAddress())).to.equal(amount * 3n);
  });

  it("Stores a proposed payment without automatically approving it", async function () {
    const { wallet, firstOwner, recipient } = await networkHelpers.loadFixture(deployWallet);
    await expect(wallet.submitTransaction(recipient.address, amount))
      .to.emit(wallet, "Submission").withArgs(0n, firstOwner.address, recipient.address, amount);
    expect(await wallet.transactions(0)).to.deep.equal([recipient.address, amount, 0n, false]);
    expect(await wallet.getTransactionCount()).to.equal(1n);
  });

  it("Rejects zero amounts, zero recipients and self-transfers", async function () {
    const { wallet, recipient } = await networkHelpers.loadFixture(deployWallet);
    for (const [destination, value] of [[ethers.ZeroAddress, amount], [await wallet.getAddress(), amount], [recipient.address, 0n]] as const) {
      await expect(wallet.submitTransaction(destination, value)).to.be.revertedWithCustomError(wallet, "InvalidTransaction");
    }
  });

  it("Prevents non-owners from proposing, confirming, revoking or executing", async function () {
    const { wallet, recipient, outsider } = await networkHelpers.loadFixture(submitTransfer);
    const unauthorized = wallet.connect(outsider);
    for (const call of [
      () => unauthorized.submitTransaction(recipient.address, amount),
      () => unauthorized.confirmTransaction(0),
      () => unauthorized.revokeConfirmation(0),
      () => unauthorized.executeTransaction(0),
    ]) await expect(call()).to.be.revertedWithCustomError(wallet, "NotOwner");
  });

  it("Rejects missing transaction IDs for all transaction actions", async function () {
    const { wallet } = await networkHelpers.loadFixture(deployWallet);
    for (const call of [() => wallet.confirmTransaction(0), () => wallet.revokeConfirmation(0), () => wallet.executeTransaction(0)]) {
      await expect(call()).to.be.revertedWithCustomError(wallet, "InvalidTransaction");
    }
  });

  it("Counts each owner once and logs confirmations", async function () {
    const { wallet, firstOwner, secondOwner } = await networkHelpers.loadFixture(submitTransfer);
    await expect(wallet.confirmTransaction(0)).to.emit(wallet, "Confirmation").withArgs(0n, firstOwner.address);
    await expect(wallet.confirmTransaction(0)).to.be.revertedWithCustomError(wallet, "AlreadyConfirmed");
    await expect(wallet.connect(secondOwner).confirmTransaction(0)).to.emit(wallet, "Confirmation").withArgs(0n, secondOwner.address);
    expect((await wallet.transactions(0)).confirmationCount).to.equal(2n);
  });

  it("Requires the threshold before sending ETH", async function () {
    const { wallet } = await networkHelpers.loadFixture(submitTransfer);
    await expect(wallet.executeTransaction(0)).to.be.revertedWithCustomError(wallet, "NotEnoughConfirmations");
    await (await wallet.confirmTransaction(0)).wait();
    await expect(wallet.executeTransaction(0)).to.be.revertedWithCustomError(wallet, "NotEnoughConfirmations");
    expect((await wallet.transactions(0)).executed).to.equal(false);
  });

  it("Revokes only the caller's approval, blocks execution, and allows reconfirmation", async function () {
    const { wallet, secondOwner } = await networkHelpers.loadFixture(approveTransfer);
    await expect(wallet.connect(secondOwner).revokeConfirmation(0))
      .to.emit(wallet, "Revocation").withArgs(0n, secondOwner.address);
    expect(await wallet.confirmations(0, secondOwner.address)).to.equal(false);
    expect((await wallet.transactions(0)).confirmationCount).to.equal(1n);
    await expect(wallet.executeTransaction(0)).to.be.revertedWithCustomError(wallet, "NotEnoughConfirmations");
    await expect(wallet.connect(secondOwner).revokeConfirmation(0)).to.be.revertedWithCustomError(wallet, "NotConfirmed");
    await (await wallet.connect(secondOwner).confirmTransaction(0)).wait();
    expect((await wallet.transactions(0)).confirmationCount).to.equal(2n);
  });

  it("Rejects revocation without a prior confirmation", async function () {
    const { wallet } = await networkHelpers.loadFixture(submitTransfer);
    await expect(wallet.revokeConfirmation(0)).to.be.revertedWithCustomError(wallet, "NotConfirmed");
  });

  it("Sends the exact amount, logs execution, and prevents all later changes", async function () {
    const { wallet, recipient, secondOwner } = await networkHelpers.loadFixture(approveTransfer);
    const recipientBefore = await ethers.provider.getBalance(recipient.address);
    await expect(wallet.connect(secondOwner).executeTransaction(0))
      .to.emit(wallet, "Execution").withArgs(0n, secondOwner.address);
    expect(await ethers.provider.getBalance(recipient.address)).to.equal(recipientBefore + amount);
    expect(await ethers.provider.getBalance(await wallet.getAddress())).to.equal(amount);
    expect((await wallet.transactions(0)).executed).to.equal(true);
    for (const call of [() => wallet.executeTransaction(0), () => wallet.confirmTransaction(0), () => wallet.revokeConfirmation(0)]) {
      await expect(call()).to.be.revertedWithCustomError(wallet, "AlreadyExecuted");
    }
  });

  it("Keeps confirmations independent between proposals", async function () {
    const { wallet, recipient } = await networkHelpers.loadFixture(approveTransfer);
    await (await wallet.submitTransaction(recipient.address, amount)).wait();
    expect((await wallet.transactions(1)).confirmationCount).to.equal(0n);
    await expect(wallet.executeTransaction(1)).to.be.revertedWithCustomError(wallet, "NotEnoughConfirmations");
  });

  it("Allows funding an approved payment later", async function () {
    const { wallet, recipient, firstOwner, secondOwner } = await networkHelpers.loadFixture(deployWallet);
    await (await wallet.submitTransaction(recipient.address, amount * 3n)).wait();
    await (await wallet.confirmTransaction(0)).wait();
    await (await wallet.connect(secondOwner).confirmTransaction(0)).wait();
    await expect(wallet.executeTransaction(0)).to.be.revertedWithCustomError(wallet, "InsufficientBalance");
    expect((await wallet.transactions(0)).executed).to.equal(false);
    await (await firstOwner.sendTransaction({ to: await wallet.getAddress(), value: amount })).wait();
    await (await wallet.executeTransaction(0)).wait();
    expect((await wallet.transactions(0)).executed).to.equal(true);
  });

  it("Rolls back execution and preserves funds when the recipient rejects ETH", async function () {
    const { wallet, secondOwner } = await networkHelpers.loadFixture(deployWallet);
    const receiver = await ethers.deployContract("RejectEther");
    await (await wallet.submitTransaction(await receiver.getAddress(), amount)).wait();
    await (await wallet.confirmTransaction(0)).wait();
    await (await wallet.connect(secondOwner).confirmTransaction(0)).wait();
    await expect(wallet.executeTransaction(0)).to.be.revertedWithCustomError(wallet, "TransferFailed");
    expect((await wallet.transactions(0)).executed).to.equal(false);
    expect(await ethers.provider.getBalance(await wallet.getAddress())).to.equal(amount * 2n);
  });

  it("Blocks reentrant execution of another approved payment", async function () {
    const [funder, recipient] = await ethers.getSigners();
    const receiver = await ethers.deployContract("ReentrantOwner");
    const wallet = await ethers.deployContract("MultiSigWallet", [[await receiver.getAddress()], 1]);
    await (await receiver.setWallet(await wallet.getAddress())).wait();
    await (await receiver.prepareTransactions(recipient.address)).wait();
    await (await funder.sendTransaction({ to: await wallet.getAddress(), value: 2n })).wait();
    await (await receiver.execute()).wait();
    expect(await receiver.reentrySucceeded()).to.equal(false);
    expect(await receiver.reentryError()).to.equal(ethers.id("ReentrancyGuardReentrantCall()").slice(0, 10));
    expect((await wallet.transactions(0)).executed).to.equal(true);
    expect((await wallet.transactions(1)).executed).to.equal(false);
    expect(await ethers.provider.getBalance(await wallet.getAddress())).to.equal(1n);
  });
});
