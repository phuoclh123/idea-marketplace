import { createConfig, fallback, http } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { injected } from "wagmi/connectors";
import { createConfig as createPrivyConfig } from "@privy-io/wagmi";

// BSC testnet chainId 97 — verified 17/12/2026 from docs.zama.org protocol addresses.
// When a Privy App ID is configured, @privy-io/wagmi keeps wagmi in sync with
// the embedded wallet created on social login, so unlock/submit/bid flows sign
// exactly like an external wallet. Without it, plain injected-wallet wagmi.
export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID || "";

// RPC resilience (V2.2 audit): primary endpoint with retry+timeout, then two
// independent public fallbacks. A single dataseed/publicnode hiccup must not
// blank the marketplace stats or listings.
const rpcUrls = [
  process.env.NEXT_PUBLIC_BSC_TESTNET_RPC_URL,
  "https://bsc-testnet-rpc.publicnode.com",
  "https://bsc-testnet-dataseed.bnbchain.org",
  "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
].filter((u, i, a): u is string => Boolean(u) && a.indexOf(u) === i);
const transports = {
  [bscTestnet.id]: fallback(
    rpcUrls.map((url) => http(url, { retryCount: 3, retryDelay: 800, timeout: 10_000 })),
    { rank: false },
  ),
};

export const wagmiConfig = PRIVY_APP_ID
  ? createPrivyConfig({ chains: [bscTestnet], transports })
  : createConfig({ chains: [bscTestnet], connectors: [injected()], transports });
