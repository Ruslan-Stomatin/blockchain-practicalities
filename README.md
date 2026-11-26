# Blockchain Practicalities

Coursework using Hardhat and Ethereum Sepolia.

## Assignment 4 Preparing for the development

Counter and Greeter deployed with Hardhat Ignition. Greeter was created with the name `Ruslan`; calling `greet()` returns `Hello, Ruslan!`.

[Code](assignment-4/contracts/) · [Deployment modules](assignment-4/ignition/modules/) · [Tests](assignment-4/test/)

- [Counter deployment](https://sepolia.etherscan.io/tx/0x66f7c572321ccb271fc7c3e9dfcb8cefccdc8ccb8f25099681bc6a9892c90438)
- [Greeter deployment](https://sepolia.etherscan.io/tx/0xc287b7001e7ca0c58b4d8327d54ad3b1e241484835c08d4675f9cd6a6086078c)

## Running the project

From the assignment folder, with Node.js 24 LTS:

```bash
npm ci
npx hardhat build
npx hardhat test
npx tsc --noEmit
```
