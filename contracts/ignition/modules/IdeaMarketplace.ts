import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

// Deploy order: IdeaRegistry -> EscrowManager -> ConfidentialAuction.
// After deploy, call registry.setEscrowManager(escrowAddress) from platform account.
// Platform address + listing fee come from module parameters (no keys in repo).
export default buildModule("IdeaMarketplaceModule", (m) => {
  const platform = m.getParameter("platform");
  const listingFee = m.getParameter("listingFee", 1000000000000000n); // 0.001 tBNB
  const registry = m.contract("IdeaRegistry", [platform, listingFee]);
  const escrow = m.contract("EscrowManager", [registry, platform]);
  const auction = m.contract("ConfidentialAuction", [registry, escrow]);
  return { registry, escrow, auction };
});
