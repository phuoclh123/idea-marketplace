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

// --- V3 helpers: encrypt values / public-decrypt proof / user-decrypt ---
// Uses the EIP-6963 provider that actually holds the account (same fix as
// walletWrite), falling back to window.ethereum for embedded wallets.
import { providerFor } from "./walletWrite";

async function sdkFor(userAddress: `0x${string}`) {
  const provider = (await providerFor(userAddress)) ??
    (window as unknown as { ethereum?: unknown }).ethereum;
  if (!provider) throw new Error("No injected wallet found");
  const publicClient = createPublicClient({ chain: viemBscTestnet, transport: http(RPC) });
  const walletClient = createWalletClient({
    account: userAddress, chain: viemBscTestnet, transport: custom(provider as never),
  });
  const chain = { ...fheBscTestnet, network: RPC } as const satisfies FheChain;
  return new ZamaSDK(createConfig({
    chains: [chain], publicClient, walletClient, relayers: { [chain.id]: web() },
  }));
}

export async function encryptUint64For(
  value: bigint, contractAddress: `0x${string}`, userAddress: `0x${string}`,
) {
  const sdk = await sdkFor(userAddress);
  const result = await sdk.encrypt({
    values: [{ value, type: "euint64" }], contractAddress, userAddress,
  });
  return { encryptedValue: result.encryptedValues[0] as `0x${string}`, inputProof: result.inputProof };
}

/** KMS public decryption of a made-publicly-decryptable handle, returning
 *  the exact args FHE.checkSignatures expects on-chain. */
export async function publicDecryptProof(handle: `0x${string}`, userAddress: `0x${string}`) {
  const sdk = await sdkFor(userAddress);
  const reveal = await sdk.decryption.decryptPublicValues([handle]);
  return {
    clearValue: reveal.clearValues[handle],
    abiEncodedCleartexts: reveal.abiEncodedClearValues,
    decryptionProof: reveal.decryptionProof,
  };
}

/** User-decrypt ACL-granted handles (e.g. V3 key chunks). Throws when the
 *  account is not entitled — that failure is the ACL working. */
export async function userDecryptHandles(
  handles: `0x${string}`[], contractAddress: `0x${string}`, userAddress: `0x${string}`,
): Promise<bigint[]> {
  const sdk = await sdkFor(userAddress);
  const res = await sdk.decryption.decryptValues(
    handles.map((h) => ({ encryptedValue: h, contractAddress })),
  );
  return handles.map((h) => BigInt(res[h] as bigint));
}
