"use client";
// External-wallet signing fix (19/12/2026, Le's MetaMask unlock failure):
// Privy connectWallet syncs the address into wagmi, but the wagmi connector's
// provider can be a different injected wallet (e.g. window.ethereum hijacked
// by another extension) or a stale session MetaMask no longer authorizes.
// eth_sendTransaction then fails with 4100 "account has not been authorized"
// and NO signing popup ever appears. Fix: for external wallets, sign through
// the EIP-6963 provider that actually holds the connected account, forcing
// eth_requestAccounts (authorization popup) and BSC testnet switch first.
// Embedded Privy wallets (social login) keep the wagmi path, which works.
import { useCallback, useState } from "react";
import { useAccount, useSignMessage, useWriteContract } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { createWalletClient, custom, type Abi, type Address, type Hash } from "viem";

type Eip1193 = { request: (a: { method: string; params?: unknown }) => Promise<unknown> };
type Discovered = { rdns: string; name: string; provider: Eip1193 };

export type WriteParams = {
  address: Address;
  abi: Abi | readonly unknown[];
  functionName: string;
  args?: readonly unknown[];
  value?: bigint;
  gas?: bigint;
};

async function discoverProviders(): Promise<Discovered[]> {
  if (typeof window === "undefined") return [];
  const found = new Map<string, Discovered>();
  const onAnnounce = (e: Event) => {
    const d = (e as CustomEvent).detail as { info?: { rdns?: string; name?: string; uuid?: string }; provider?: Eip1193 };
    if (d?.provider) found.set(d.info?.rdns || d.info?.uuid || d.info?.name || String(found.size),
      { rdns: d.info?.rdns || "", name: d.info?.name || "", provider: d.provider });
  };
  window.addEventListener("eip6963:announceProvider", onAnnounce);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise((r) => setTimeout(r, 350));
  window.removeEventListener("eip6963:announceProvider", onAnnounce);
  const eth = (window as unknown as { ethereum?: Eip1193 & { providers?: Eip1193[] } }).ethereum;
  if (eth && ![...found.values()].some((d) => d.provider === eth))
    found.set("window.ethereum", { rdns: "", name: "Injected", provider: eth });
  for (const p of eth?.providers ?? [])
    if (![...found.values()].some((d) => d.provider === p))
      found.set(`legacy-${found.size}`, { rdns: "", name: "Injected", provider: p });
  return [...found.values()];
}

const accountsOf = async (p: Eip1193): Promise<string[]> => {
  try { return ((await p.request({ method: "eth_accounts" })) as string[]) ?? []; } catch { return []; }
};
const has = (list: string[], addr: string) => list.some((a) => a.toLowerCase() === addr.toLowerCase());

async function ensureChain97(p: Eip1193) {
  const chainId = (await p.request({ method: "eth_chainId" })) as string;
  if (parseInt(chainId, 16) === bscTestnet.id) return;
  try {
    await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x61" }] });
  } catch (e) {
    if ((e as { code?: number })?.code === 4902) {
      await p.request({ method: "wallet_addEthereumChain", params: [{
        chainId: "0x61", chainName: "BNB Smart Chain Testnet",
        nativeCurrency: { name: "tBNB", symbol: "tBNB", decimals: 18 },
        rpcUrls: ["https://bsc-testnet-rpc.publicnode.com"],
        blockExplorerUrls: ["https://testnet.bscscan.com"],
      }] });
    } else throw e;
  }
}

/** Pick the injected provider that truly controls `address`, authorizing it
 *  (popup) when needed. MetaMask is preferred when several wallets exist. */
export async function providerFor(address: string): Promise<Eip1193 | null> {
  const providers = await discoverProviders();
  const sorted = [...providers].sort((a, b) =>
    Number(b.rdns === "io.metamask" || /metamask/i.test(b.name)) -
    Number(a.rdns === "io.metamask" || /metamask/i.test(a.name)));
  for (const d of sorted) if (has(await accountsOf(d.provider), address)) return d.provider;
  // Nobody holds it yet: ask each (MetaMask first) to authorize; the popup
  // lets the user pick the account. Accept only an exact address match.
  for (const d of sorted) {
    try {
      const accs = (await d.provider.request({ method: "eth_requestAccounts" })) as string[];
      if (has(accs ?? [], address)) return d.provider;
    } catch { /* user rejected this wallet; try the next */ }
  }
  return null;
}

export function useWalletWrite() {
  const { address, connector } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const [isPending, setIsPending] = useState(false);

  const write = useCallback(async (params: WriteParams, expectedAddress?: string): Promise<Hash> => {
    setIsPending(true);
    try {
      const signer = expectedAddress || address;
      const isEmbedded = connector?.id?.startsWith("io.privy.wallet")
        && (!signer || !address || signer.toLowerCase() === address.toLowerCase());
      if (!signer || isEmbedded) {
        return await writeContractAsync(params as never);
      }
      const provider = await providerFor(signer);
      if (!provider) {
        // No injected provider controls the displayed account: stale Privy
        // session. Surface a clear, actionable error instead of raw 4100.
        const err = new Error("WALLET_NOT_AUTHORIZED") as Error & { code?: number };
        err.code = 4100;
        throw err;
      }
      await ensureChain97(provider);
      const client = createWalletClient({ account: signer as Address, chain: bscTestnet, transport: custom(provider) });
      return await client.writeContract(params as never);
    } finally {
      setIsPending(false);
    }
  }, [address, connector, writeContractAsync]);

  return { write, isPending };
}

/** Sign a plain message (EIP-191) through the same provider selection as
 *  contract writes: embedded Privy via wagmi, external via the EIP-6963
 *  provider that actually holds the account. */
export function useWalletSign() {
  const { address, connector } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const sign = useCallback(async (message: string): Promise<string> => {
    const isEmbedded = connector?.id?.startsWith("io.privy.wallet");
    if (!address || isEmbedded) return signMessageAsync({ message });
    const provider = await providerFor(address);
    if (!provider) {
      const err = new Error("WALLET_NOT_AUTHORIZED") as Error & { code?: number };
      err.code = 4100;
      throw err;
    }
    const client = createWalletClient({ account: address as Address, chain: bscTestnet, transport: custom(provider) });
    return client.signMessage({ message });
  }, [address, connector, signMessageAsync]);
  return { sign };
}

/** Map raw wallet errors to a short localized message key. */
export function walletErrorKey(e: unknown): string | null {
  const code = (e as { code?: number })?.code;
  const msg = e instanceof Error ? e.message : String(e ?? "");
  if (code === 4001 || /user rejected|denied/i.test(msg)) return "wallet.rejected";
  if (code === 4100 || msg === "WALLET_NOT_AUTHORIZED" || /not been authorized|unauthorized/i.test(msg))
    return "wallet.unauthorized";
  if (/insufficient funds/i.test(msg)) return "wallet.insufficient";
  return null;
}
