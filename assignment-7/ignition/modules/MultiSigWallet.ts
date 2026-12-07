import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("MultiSigWalletModule", (module) => {
  const firstOwner = module.getAccount(0);
  const secondOwner = module.getParameter<string>("secondOwner");
  const wallet = module.contract("MultiSigWallet", [[firstOwner, secondOwner], 2]);
  return { wallet };
});
