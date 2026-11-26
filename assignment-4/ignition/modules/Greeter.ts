import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("GreeterModule", (module) => {
  const name = module.getParameter("name", "Ruslan");
  const greeter = module.contract("Greeter", [name]);
  return { greeter };
});
