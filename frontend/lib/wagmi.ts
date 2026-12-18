import { createConfig, http } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { injected } from "wagmi/connectors";
import { createConfig as createPrivyConfig } from "@privy-io/wagmi";

// BSC testnet chainId 97 — verified 17/12/2026 from docs.zama.org protocol addresses.
// When a Privy App ID is configured, @privy-io/wagmi keeps wagmi in sync with
// the embedded wallet created on social login, so unlock/submit/bid flows sign
// exactly like an external wallet. Without it, plain injected-wallet wagmi.
export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID || "";

const transports = { [bscTestnet.id]: http(process.env.NEXT_PUBLIC_BSC_TESTNET_RPC_URL) };

export const wagmiConfig = PRIVY_APP_ID
  ? createPrivyConfig({ chains: [bscTestnet], transports })
  : createConfig({ chains: [bscTestnet], connectors: [injected()], transports });
