// Real FHE bid encryption via @zama-fhe/sdk bscTestnet preset (chain 97).
// Relayer testnet needs no API key (verified 17/12/2026, docs.zama.org).
import { createPublicClient, createWalletClient, custom, http } from "viem";
import { bscTestnet as viemBscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { web } from "@zama-fhe/sdk/web";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet as fheBscTestnet, type FheChain } from "@zama-fhe/sdk/chains";

const RPC = process.env.NEXT_PUBLIC_BSC_TESTNET_RPC_URL ?? "https://bsc-testnet-dataseed.bnbchain.org";

export async function encryptBidCents(bidCents: bigint, auctionAddress: `0x${string}`, userAddress: `0x${string}`) {
  const ethereum = (window as unknown as { ethereum?: unknown }).ethereum;
  if (!ethereum) throw new Error("No injected wallet found");
  const publicClient = createPublicClient({ chain: viemBscTestnet, transport: http(RPC) });
  const walletClient = createWalletClient({ chain: viemBscTestnet, transport: custom(ethereum as never) });
  const chain = { ...fheBscTestnet, network: RPC } as const satisfies FheChain;
  const config = createConfig({
    chains: [chain],
    publicClient,
    walletClient,
    relayers: { [chain.id]: web() },
  });
  const sdk = new ZamaSDK(config);
  const result = await sdk.encrypt({
    values: [{ value: bidCents, type: "euint64" }],
    contractAddress: auctionAddress,
    userAddress,
  });
  return { encryptedBid: result.encryptedValues[0] as `0x${string}`, inputProof: result.inputProof };
}
