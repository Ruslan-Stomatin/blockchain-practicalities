import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { formatUnits } from "ethers";

const deploymentId = process.argv[2] ?? "chain-11155111";
assert.match(deploymentId, /^[a-zA-Z0-9_-]+$/);
const deploymentDirectory = new URL(`../ignition/deployments/${deploymentId}/`, import.meta.url);
const addresses = JSON.parse(await readFile(new URL("deployed_addresses.json", deploymentDirectory), "utf8"));
const journal = (await readFile(new URL("journal.jsonl", deploymentDirectory), "utf8"))
  .trim().split(/\r?\n/).map((line) => JSON.parse(line, (_key, value) =>
    value?._kind === "bigint" ? BigInt(value.value) : value));
const chainId = journal.find((entry) => entry.type === "DEPLOYMENT_INITIALIZE").chainId;
const owner = journal.find((entry) =>
  entry.type === "DEPLOYMENT_EXECUTION_STATE_INITIALIZE" && entry.futureId === "UpgradeDemo#MyTokenV1").from;
const parameters = JSON.parse(await readFile(new URL("../ignition/parameters.json", import.meta.url), "utf8"));

function readCall(name) {
  const entry = journal.findLast((record) =>
    record.type === "STATIC_CALL_EXECUTION_STATE_COMPLETE" && record.futureId === `UpgradeDemo#${name}`);
  assert.equal(entry?.result.type, "SUCCESS", `Missing successful call: ${name}`);
  return entry.result.value;
}

const ownerBalanceBefore = readCall("OwnerBalanceBefore");
const recipientBalanceBefore = readCall("RecipientBalanceBefore");
const totalSupplyBefore = readCall("TotalSupplyBefore");
const ownerBalanceAfter = readCall("OwnerBalanceAfter");
const recipientBalanceAfter = readCall("RecipientBalanceAfter");
const totalSupplyAfter = readCall("TotalSupplyAfter");
const version = readCall("VersionAfter");
assert.equal(ownerBalanceBefore, 1_000_075n * 10n ** 18n);
assert.equal(recipientBalanceBefore, 25n * 10n ** 18n);
assert.equal(totalSupplyBefore, 1_000_100n * 10n ** 18n);
assert.equal(ownerBalanceAfter, ownerBalanceBefore);
assert.equal(recipientBalanceAfter, recipientBalanceBefore);
assert.equal(totalSupplyAfter, totalSupplyBefore);
assert.equal(version, "V2");

const transactions = {};
for (const entry of journal.filter((record) => record.type === "TRANSACTION_CONFIRM")) {
  assert.equal(entry.receipt.status, "SUCCESS");
  transactions[entry.futureId.replace("UpgradeDemo#", "")] = {
    hash: entry.hash,
    blockNumber: entry.receipt.blockNumber,
    ...(chainId === 11155111 ? { url: `https://sepolia.etherscan.io/tx/${entry.hash}` } : {}),
  };
}
assert.ok(transactions.MintV1 && transactions.TransferV1 && transactions.UpgradeToV2);
const report = {
  chainId,
  owner,
  recipient: parameters.UpgradeDemo.recipient,
  proxy: addresses["UpgradeDemo#TokenProxy"],
  implementationV1: addresses["UpgradeDemo#MyTokenV1"],
  implementationV2: addresses["UpgradeDemo#MyTokenV2"],
  before: {
    ownerBalance: formatUnits(ownerBalanceBefore, 18),
    recipientBalance: formatUnits(recipientBalanceBefore, 18),
    totalSupply: formatUnits(totalSupplyBefore, 18),
  },
  after: {
    ownerBalance: formatUnits(ownerBalanceAfter, 18),
    recipientBalance: formatUnits(recipientBalanceAfter, 18),
    totalSupply: formatUnits(totalSupplyAfter, 18),
    version,
  },
  balancesPreserved: true,
  transactions,
};
const evidenceDirectory = new URL("../evidence/", import.meta.url);
await mkdir(evidenceDirectory, { recursive: true });
await writeFile(new URL("upgrade-report.json", evidenceDirectory), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
