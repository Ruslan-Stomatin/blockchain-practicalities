import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("UpgradeDemo", (module) => {
  const owner = module.getAccount(0);
  const recipient = module.getParameter<string>("recipient");
  const tokenUnit = 10n ** 18n;
  const implementationV1 = module.contract("MyTokenV1");
  const initializationData = module.encodeFunctionCall(
    implementationV1, "initialize", [1_000_000n * tokenUnit],
  );
  const proxy = module.contract("TokenProxy", [implementationV1, initializationData]);
  const tokenV1 = module.contractAt("MyTokenV1", proxy, { id: "TokenV1" });
  const mint = module.call(tokenV1, "mint", [owner, 100n * tokenUnit], { id: "MintV1" });
  const transfer = module.call(tokenV1, "transfer", [recipient, 25n * tokenUnit], {
    id: "TransferV1", after: [mint],
  });

  const ownerBalanceBefore = module.staticCall(tokenV1, "balanceOf", [owner], 0, {
    id: "OwnerBalanceBefore", after: [transfer],
  });
  const recipientBalanceBefore = module.staticCall(tokenV1, "balanceOf", [recipient], 0, {
    id: "RecipientBalanceBefore", after: [transfer],
  });
  const totalSupplyBefore = module.staticCall(tokenV1, "totalSupply", [], 0, {
    id: "TotalSupplyBefore", after: [transfer],
  });
  const implementationV2 = module.contract("MyTokenV2", [], {
    after: [ownerBalanceBefore, recipientBalanceBefore, totalSupplyBefore],
  });
  const upgrade = module.call(tokenV1, "upgradeToAndCall", [implementationV2, "0x"], {
    id: "UpgradeToV2",
    after: [ownerBalanceBefore, recipientBalanceBefore, totalSupplyBefore],
  });
  const tokenV2 = module.contractAt("MyTokenV2", proxy, { id: "TokenV2" });
  module.staticCall(tokenV2, "balanceOf", [owner], 0, {
    id: "OwnerBalanceAfter", after: [upgrade],
  });
  module.staticCall(tokenV2, "balanceOf", [recipient], 0, {
    id: "RecipientBalanceAfter", after: [upgrade],
  });
  module.staticCall(tokenV2, "totalSupply", [], 0, {
    id: "TotalSupplyAfter", after: [upgrade],
  });
  module.staticCall(tokenV2, "version", [], 0, { id: "VersionAfter", after: [upgrade] });

  return { implementationV1, proxy, implementationV2 };
});
