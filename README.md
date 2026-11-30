# Blockchain Practicalities

Coursework using Hardhat and Ethereum Sepolia.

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

## Running the project

From the assignment folder, with Node.js 24 LTS:

```bash
npm ci
npx hardhat build
npx hardhat test
npx tsc --noEmit
```
