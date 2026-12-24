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

// Relayer readiness: a fresh ciphertext can take a while to propagate to
// the gateway chain; decryptPublicValues then fails with 503
// readiness_check_timed_out ("Ciphertext not ready for decryption").
// Retry with backoff instead of surfacing a dead-end error mid-purchase —
// the escrow stays pending on-chain and finalize succeeds once ready.
async function decryptPublicWithRetry(
  sdk: Awaited<ReturnType<typeof sdkFor>>, handles: `0x${string}`[],
) {
  let last: unknown;
  for (let attempt = 1; attempt <= 12; attempt++) {
    try {
      return await sdk.decryption.decryptPublicValues(handles);
    } catch (e) {
      last = e;
      const msg = e instanceof Error ? e.message : String(e);
      const transient = /503|readiness|not ready|timed?_?out|gateway|fetch|network/i.test(msg);
      if (!transient || attempt === 12) throw e;
      await new Promise((r) => setTimeout(r, Math.min(30_000, 5_000 * attempt)));
    }
  }
  throw last;
}

/** KMS public decryption of a made-publicly-decryptable handle, returning
 *  the exact args FHE.checkSignatures expects on-chain. */
export async function publicDecryptProof(handle: `0x${string}`, userAddress: `0x${string}`) {
  const sdk = await sdkFor(userAddress);
  const reveal = await decryptPublicWithRetry(sdk, [handle]);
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

/** Encrypt the 3 per-level AES-256 keys as 12 euint64 chunks in ONE bundle
 *  for the V3 contract + seller (single inputProof), mirroring the E2E
 *  script. Keys stay client-side; only FHE ciphertext goes on-chain. */
export async function encryptKeyChunks(
  keysB64: [string, string, string], contractAddress: `0x${string}`, userAddress: `0x${string}`,
) {
  const chunks: bigint[] = [];
  for (const k of keysB64) {
    const raw = Uint8Array.from(atob(k), (c) => c.charCodeAt(0));
    if (raw.length !== 32) throw new Error("key must be 32 bytes");
    for (let i = 0; i < 4; i++) {
      let v = 0n;
      for (let j = 0; j < 8; j++) v = (v << 8n) | BigInt(raw[i * 8 + j]);
      chunks.push(v);
    }
  }
  const sdk = await sdkFor(userAddress);
  const result = await sdk.encrypt({
    values: chunks.map((value) => ({ value, type: "euint64" as const })),
    contractAddress, userAddress,
  });
  return { encryptedValues: result.encryptedValues as `0x${string}`[], inputProof: result.inputProof };
}

/** Encrypt two euint64 values in one bundle (auction v3 bid + collateral). */
export async function encryptUint64PairFor(
  a: bigint, b: bigint, contractAddress: `0x${string}`, userAddress: `0x${string}`,
) {
  const sdk = await sdkFor(userAddress);
  const result = await sdk.encrypt({
    values: [{ value: a, type: "euint64" }, { value: b, type: "euint64" }],
    contractAddress, userAddress,
  });
  return {
    encryptedValues: result.encryptedValues as `0x${string}`[],
    inputProof: result.inputProof,
  };
}

/** KMS public decryption of several handles in one proof (auction v3
 *  winner index + meets-reserve), args ready for FHE.checkSignatures. */
export async function publicDecryptProofMulti(handles: `0x${string}`[], userAddress: `0x${string}`) {
  const sdk = await sdkFor(userAddress);
  const reveal = await decryptPublicWithRetry(sdk, handles);
  return {
    clearValues: reveal.clearValues,
    abiEncodedCleartexts: reveal.abiEncodedClearValues,
    decryptionProof: reveal.decryptionProof,
  };
}
