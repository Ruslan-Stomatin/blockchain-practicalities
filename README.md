# Blockchain Practicalities

Assignments 4–7, using Hardhat and OpenZeppelin, with contracts deployed on Ethereum Sepolia.

- [Assignment 4 — first contracts](#assignment-4-preparing-for-the-development)
- [Assignment 5 — ERC20 token](#assignment-5-erc20-token)
- [Assignment 6 — contract upgrade](#assignment-6-contract-upgradeability)
- [Assignment 7 — multi-signature wallet](#assignment-7-multi-signature-wallet)

## Assignment 4 Preparing for the development

Counter and Greeter deployed with Hardhat Ignition. Greeter was created with the name `Ruslan`; calling `greet()` returns `Hello, Ruslan!`.

[Code](assignment-4/contracts/) · [Deployment modules](assignment-4/ignition/modules/) · [Tests](assignment-4/test/)

- [Counter deployment](https://sepolia.etherscan.io/tx/0x66f7c572321ccb271fc7c3e9dfcb8cefccdc8ccb8f25099681bc6a9892c90438)
- [Greeter deployment](https://sepolia.etherscan.io/tx/0xc287b7001e7ca0c58b4d8327d54ad3b1e241484835c08d4675f9cd6a6086078c)

## Assignment 5 ERC20 Token

MyToken (`MTK`) is an ERC20 token with an initial supply of 1,000,000 tokens and 18 decimals. The deployer receives the initial supply. Only the owner can mint more tokens.

[Contract](assignment-5/contracts/MyToken.sol) · [Deployment module](assignment-5/ignition/modules/MyToken.ts) · [Tests](assignment-5/test/MyToken.ts)

- [Deployed token](https://sepolia.etherscan.io/token/0x18452917bb5D9Ba180eF4a9eb9eC82C22D62A2cf)
- [Deployment transaction](https://sepolia.etherscan.io/tx/0xbeb8232302cbaafcbda2c0385072990c0bd52d0a6a26b4ca6bcd2391f6d40b87)
- [Explorer screenshot](assignment-5/evidence/sepolia-contract.jpg)

All 7 tests passed, including minting permissions, transfers, balances and allowances.

## Assignment 6 Contract Upgradeability

MyToken was deployed behind a UUPS proxy and upgraded from V1 to V2. The proxy address stayed the same. V2 adds `version()`, which returns `V2`, and keeps the existing token data.

[Token V1](assignment-6/contracts/MyTokenV1.sol) · [Proxy](assignment-6/contracts/TokenProxy.sol) · [Token V2](assignment-6/contracts/MyTokenV2.sol) · [Deployment module](assignment-6/ignition/modules/UpgradeDemo.ts) · [Tests](assignment-6/test/Upgrade.ts)

Before the upgrade, 100 MTK were minted through the V1 proxy and 25 MTK were sent to the second MetaMask account. These links show the results:

| Check | Explorer | Screenshot |
| --- | --- | --- |
| Mint 100 MTK — Success | [Mint transaction](https://sepolia.etherscan.io/tx/0x563705976155673c80a0617a916a39b60e6601a45f2dc80399d6c20428d56bb2) | [Mint](assignment-6/evidence/01-mint-v1.jpg) |
| Transfer 25 MTK — Success | [Transfer transaction](https://sepolia.etherscan.io/tx/0x193024016407367c5d93ab38d5d3f019d1c341e43f455d7a14892f197a57392d) | [Transfer](assignment-6/evidence/02-transfer-v1.jpg) |
| Upgrade to V2 — Success | [Upgrade transaction](https://sepolia.etherscan.io/tx/0xa1fe094730445afce4e57f78f5eea762ebc465846016dfcd8b5ed594308977f0) | [Upgrade](assignment-6/evidence/03-upgrade-v2.jpg), [event](assignment-6/evidence/04-upgraded-event.jpg) |
| Balances after upgrade | [Token holders](https://sepolia.etherscan.io/token/0x687854710e2Aaf6cf20849C90c70eE6ca91122cd) | [Balances](assignment-6/evidence/05-balances-after-upgrade.jpg) |
| `version()` returns `V2` | [Read through the proxy](https://eth-sepolia.blockscout.com/address/0x687854710e2Aaf6cf20849C90c70eE6ca91122cd?tab=read_write_proxy) | [V2 output](assignment-6/evidence/06-version-v2.jpg) |

The Holders tab shows the token balances. The proxy's `version()` function returns **`(string): V2`**.

| Value | Before upgrade | After upgrade |
| --- | --- | --- |
| Owner balance | 1,000,075 MTK | 1,000,075 MTK |
| Second account balance | 25 MTK | 25 MTK |
| Total supply | 1,000,100 MTK | 1,000,100 MTK |

The balances were checked at blocks 12245901 and 12245911. All 7 tests passed, including checks that balances, allowances and ownership survive the upgrade.

[Before/after report and transaction links](assignment-6/evidence/upgrade-report.json) · [Ignition journal](assignment-6/ignition/deployments/chain-11155111/journal.jsonl)

<details>
<summary>Contract addresses</summary>

Token operations go through the proxy. The implementations contain the logic, so their Transactions tabs can be empty. The ETH balance shown on an address page is separate from the MTK balances.

- Proxy: `0x687854710e2Aaf6cf20849C90c70eE6ca91122cd`
- V1: `0x16D071822166A7d52b42EeA0a6a97C46e9628B30` — [deployment](https://sepolia.etherscan.io/tx/0xd365941c28d1699637e068f37d4cb208a05b406f38ca3ab58681db0ba6307c9c)
- V2: `0x34aE3F291750EAd8967e5eFE759B3392c26b30A6` — [deployment](https://sepolia.etherscan.io/tx/0x20bcfe38774aca9a0078367a59b6321be30ae570e031f756a608391f32f5ae61)

Blockscout calls its EIP-1967 detector "Transparent Proxy". This project uses UUPS: upgrade permission is checked by `MyTokenV1._authorizeUpgrade()` in the implementation.

</details>

## Assignment 7 Multi-signature Wallet

A shared ETH wallet where both owners must approve a payment before it can be sent. Either owner can withdraw their approval while the payment is pending.

[Contract](assignment-7/contracts/MultiSigWallet.sol) · [Deployment module](assignment-7/ignition/modules/MultiSigWallet.ts) · [Tests](assignment-7/test/MultiSigWallet.ts) · [How it works, business example and deployment steps](assignment-7/README.md)

The build, all 17 tests, TypeScript checks and a local deployment passed. On Sepolia, both accounts approved a payment, Account 2 withdrew and restored its approval, and the payment was sent.

- [Verified wallet and contract functions](https://eth-sepolia.blockscout.com/address/0x350d8fdb1faa13Ab1E9033F65646355a6350b02E?tab=read_write_contract)
- [Deployment transaction](https://sepolia.etherscan.io/tx/0x746c8622a221866983a77aada5e61156ec6de52d01f2e97fd9619bab9f99e2f8)
- [Successful payment of 0.0001 ETH](https://sepolia.etherscan.io/tx/0xf6ae65a7dc31b667dd5b15b7ba91248807c035e228095eda1334b18446e0411c), [screenshot](assignment-7/evidence/07-execute.png)
- [All steps, transaction links and screenshots](assignment-7/README.md#public-demonstration)

With only one approval, a read-only execution attempt returned `NotEnoughConfirmations`. After the second approval was restored, payment 0 sent 0.0001 ETH to Account 2 and left 0.0001 ETH in the wallet. A second execution attempt returned `AlreadyExecuted`. The rejected attempts were RPC checks, so they did not cost gas.

## Running the projects

Runtime: Node.js 24 LTS. Working directory: the relevant assignment folder.

```bash
npm ci
npx hardhat build
npx hardhat test
npx tsc --noEmit
```

Builds and tests were run in Ubuntu WSL.

<details>
<summary>Deploying on Sepolia</summary>

The encrypted Hardhat keystore supplies the Sepolia RPC URL and deployment key. Configuration commands:

```bash
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
```

Each deployment command uses its assignment folder as the working directory.

Assignment 4:

```bash
npx hardhat ignition deploy ignition/modules/Counter.ts --network sepolia
npx hardhat ignition deploy ignition/modules/Greeter.ts --network sepolia
npx hardhat run scripts/check-greeting.ts --network sepolia
```

Assignment 5:

```bash
npx hardhat ignition deploy ignition/modules/MyToken.ts --network sepolia
```

Assignment 6:

```bash
npx hardhat ignition deploy ignition/modules/UpgradeDemo.ts --network sepolia --parameters ignition/parameters.json
node scripts/check-upgrade.js
```

The Assignment 6 module deploys V1 and the proxy, initializes 1,000,000 MTK, mints another 100 MTK, transfers 25 MTK, records the balances, deploys V2, upgrades the proxy and reads the balances and `version()` again. The recipient is set in `ignition/parameters.json`.

Assignment 6 local validation uses `--network hardhatMainnet --deployment-id local-validation --write-localhost-deployment`. The results are checked by `node scripts/check-upgrade.js local-validation`.

</details>
