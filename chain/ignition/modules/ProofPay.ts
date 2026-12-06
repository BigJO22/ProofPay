import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const ProofPayModule = buildModule("ProofPayModule", (m) => {
  const arbitrator = m.getParameter(
    "arbitrator",
    "0x3b267b689721a3c737d62ad36407e7b94dfcdeea"
  );

  const mockUSDT = m.contract("MockUSDT");

  const escrow = m.contract("ProofPayEscrow", [arbitrator]);

  m.call(escrow, "setTokenAllowed", [
    mockUSDT,
    true,
  ]);

  return {
    mockUSDT,
    escrow,
  };
});

export default ProofPayModule;