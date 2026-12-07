# Assignment 7 — Multi-signature wallet

This wallet holds ETH for two owners. Both owners must approve a payment before it can be sent. Anyone can add funds, but only the owners can decide how to spend them.

[Contract](contracts/MultiSigWallet.sol) · [Deployment module](ignition/modules/MultiSigWallet.ts) · [Tests](test/MultiSigWallet.ts)

## Why use it?

A team can use the wallet to pay a supplier from a shared budget. One person proposes the supplier's address and amount; the other checks the invoice and approves the payment. Once both agree, either owner can execute it.

This means one person cannot spend the shared funds alone. If one account is compromised, the attacker still needs approval from the other owner. The payment history also shows who proposed, approved and sent each payment.

The same idea is useful for a DAO treasury or for sharing control over an application's admin account. This project covers ETH payments only. It does not transfer tokens or call other contracts' functions.

Both demo accounts were controlled by the same student. The test demonstrates approvals from two distinct addresses, rather than control by two independent people.

## How a payment works

1. An owner calls `submitTransaction(recipient, amountWei)` to propose a payment. It gets an ID, starting at 0. Creating the proposal does not approve it.
2. Each owner calls `confirmTransaction(id)` from their own account. The same owner cannot approve twice.
3. An owner can withdraw their approval with `revokeConfirmation(id)` while the payment is still pending.
4. When both approvals are in place, either owner calls `executeTransaction(id)` to send the ETH.

Approval alone does not move the money. If an owner withdraws their approval before execution, the wallet waits for that approval again. Once a payment has been sent, it cannot be cancelled or sent a second time.

## How the contract keeps track

`owners` stores the owner addresses, and `isOwner` checks whether an address is allowed to manage payments. Each proposal stores the recipient, amount, number of approvals and whether it has been executed. `confirmations[id][owner]` records each owner's approval separately.

The recipient and amount cannot be edited after a proposal is created. A different payment needs a new proposal and new approvals. The owner list and required number of approvals are also fixed when the wallet is deployed.

The contract rejects invalid owners, duplicate owners and a confirmation threshold that cannot be reached. It also rejects payments with a zero amount, a zero recipient address or the wallet itself as recipient. Only owners can propose, approve, withdraw approval or execute, and each action checks that the proposal exists and is still pending.

Before sending ETH, the wallet checks its balance and the approvals, then marks the payment as executed. OpenZeppelin's `ReentrancyGuard` prevents the recipient from triggering another payment during the transfer. If the recipient rejects the transfer, execution is rolled back and the funds stay in the wallet. If there is not enough ETH, the wallet can be topped up and execution retried.

Each deposit, proposal, approval, revocation and execution emits an event. These records provide a payment history. Invoice validity and the business purpose of a payment are outside the contract's checks.

## Limits

A 2-of-2 wallet needs both owners to remain available. Losing either key, or one owner refusing to approve, can leave funds locked. This version has no account recovery or way to replace an owner. Approvals do not expire, and there is no spending limit. If both keys are compromised, an attacker can approve a payment.

This is a coursework implementation and has not been independently audited.

## Build and test

Runtime: Node.js 24 LTS. Working directory: `assignment-7`.

```bash
npm ci
npx hardhat build
npx hardhat test
npx tsc --noEmit
```

The build, all 17 tests, TypeScript checks and a local Ignition deployment passed in Ubuntu WSL.

The tests cover setup, deposits, proposals, approvals, revocation and execution. They also check invalid IDs, duplicate approvals, calls from non-owners, insufficient funds, rejected transfers and attempts to execute another payment during a transfer.

## Deploy on Sepolia

The deployment module creates a 2-of-2 wallet. Its first owner is the deploying account; the second comes from [parameters](ignition/parameters.json). Both accounts need Sepolia ETH to pay for their own transactions. The deployment script uses only the first account's key.

The encrypted Hardhat keystore supplies `SEPOLIA_RPC_URL` and `SEPOLIA_PRIVATE_KEY`. Configuration and deployment commands:

```bash
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npx hardhat ignition deploy ignition/modules/MultiSigWallet.ts --network sepolia --parameters ignition/parameters.json
```

The demo uses these public addresses:

- Account 1: `0xB7A301876fA233A752590A6c6Ef60C15fD624226`
- Account 2: `0xBffcA302B07F83Be5099aF18F545fD74FA9Ace98`

## Public demonstration

The wallet was deployed on Sepolia at `0x350d8fdb1faa13Ab1E9033F65646355a6350b02E`. Its source code was verified on Blockscout.

- [Deployment transaction](https://sepolia.etherscan.io/tx/0x746c8622a221866983a77aada5e61156ec6de52d01f2e97fd9619bab9f99e2f8), block 12252474
- [Contract on Blockscout](https://eth-sepolia.blockscout.com/address/0x350d8fdb1faa13Ab1E9033F65646355a6350b02E)
- [Deployment checks](evidence/deployment-check.json): two owners, two required approvals, no proposals and an empty wallet

The wallet received **0.0002 ETH**. Proposal **0** transferred **0.0001 ETH** to Account 2. Both owners approved it. Account 2 withdrew its approval, approved again, and then executed the payment.

| Step | Transaction | Screenshot |
| --- | --- | --- |
| Deposit 0.0002 ETH | [Deposit](https://sepolia.etherscan.io/tx/0xe111ccf21fc9d9bf7dfbe75edf00c52811fcb10ca48ef9fcacfeed9a55d903d3) | [Deposit](evidence/01-deposit.png) |
| Propose payment | [Submission](https://sepolia.etherscan.io/tx/0xc1a89053fbdf1ffcc400130d25d268581d318fe146428d224c24f8fe042cba13) | [Proposal](evidence/02-submit.png) |
| Account 1 confirms | [First approval](https://sepolia.etherscan.io/tx/0x678051189af99902fc66ad03ce47eb78b6fa8497dc1eecdcd62495a970fa4140) | [Account 1](evidence/03-confirm-owner1.png) |
| Account 2 confirms | [Second approval](https://sepolia.etherscan.io/tx/0x50c3e57952c969bd4d8c1691c72240ad335c7058071181a824f0b23646b79431) | [Account 2](evidence/04-confirm-owner2.png) |
| Account 2 revokes | [Revocation](https://sepolia.etherscan.io/tx/0xda923521cf10657aacd4014fe4afea1348c590595c1be3515cfbc3685267a3a0) | [Revocation](evidence/05-revoke-owner2.png) |
| Account 2 confirms again | [New approval](https://sepolia.etherscan.io/tx/0x5307b81e71b9015b769426537941ba78e793e9e322a033dd1a97e581cd12e5fa) | [Reconfirmation](evidence/06-reconfirm-owner2.png) |
| Execute payment | [Successful payment](https://sepolia.etherscan.io/tx/0xf6ae65a7dc31b667dd5b15b7ba91248807c035e228095eda1334b18446e0411c) | [Execution](evidence/07-execute.png) |

The checks show the [wallet after the deposit](evidence/state-after-deposit.json), the [new proposal](evidence/proposal-check.json), [both approvals](evidence/two-confirmations.json), the [withdrawn approval](evidence/after-revocation.json), the [second approval restored](evidence/before-execution.json) and the [completed payment](evidence/after-execution.json).

After Account 2 withdrew its approval, the count fell from 2 to 1. A read-only execution attempt returned `NotEnoughConfirmations`. After Account 2 approved again, the count returned to 2 and the payment succeeded. Trying to execute it again returned `AlreadyExecuted`. These rejected attempts were RPC checks; no failed transactions were sent.

The payment completed at block 12257789, leaving **0.0001 ETH** in the wallet. Account 2 received **0.0001 ETH** but also paid **0.000225213001351278 ETH** to execute the payment, so its balance went down overall. The recorded balances match the transfer and fee. [All eight transaction receipts](evidence/transaction-receipts.json) show success.

Amounts in `submitTransaction` are expressed in wei: `100000000000000` wei equals `0.0001` ETH.

## References

- [Safe concepts](https://docs.safe.global/advanced/smart-account-concepts) explains owners and the approval threshold. Safe has a wider set of features; this wallet records each approval in a separate on-chain transaction.
- [Gnosis/ConsenSys MultiSigWallet](https://github.com/gnosis/MultiSigWallet/blob/master/contracts/MultiSigWallet.sol) was a reference for proposal IDs, individual approvals and revocation. The old contract is not a dependency. This version uses Solidity `0.8.34`, fixed owners and a separate execution step.
