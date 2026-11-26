import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { network } from "hardhat";

const { ethers } = await network.create();
const { chainId } = await ethers.provider.getNetwork();
assert.equal(chainId, 11155111n, "Select Ethereum Sepolia for this check.");

const deploymentFile = new URL(
  "../ignition/deployments/chain-11155111/deployed_addresses.json",
  import.meta.url,
);
const addresses = JSON.parse(await readFile(deploymentFile, "utf8"));
const greeterAddress = addresses["GreeterModule#Greeter"];
assert.ok(greeterAddress, "Deploy Greeter before running this check.");

const greeter = await ethers.getContractAt("Greeter", greeterAddress);
const greeting = await greeter.greet();
assert.equal(greeting, "Hello, Ruslan!");
console.log(`Greeter: ${greeterAddress}`);
console.log(`greet(): ${greeting}`);
