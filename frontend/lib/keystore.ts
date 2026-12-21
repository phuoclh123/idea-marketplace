// Key management + ciphertext storage (19/12/2026 upgrade).
//
// Separation of concerns, honestly:
// - CIPHERTEXT PACKAGE (v3): document + media ciphertext, IVs, salt and the
//   public manifest. Contains NO keys (the upload API rejects packages that
//   contain key material). Stored on IPFS via Pinata when the deployment has
//   LIGHTHOUSE_API_KEY / PINATA_JWT configured (server-only secret, wallet-signed upload), so a
//   buyer on another machine can fetch it by CID. Without storage configured
//   it falls back to the seller's browser local vault, labelled as such.
// - KEYS: per-level AES keys stay in the seller's browser keystore, keyed by
//   contentHash. After a buyer pays, the seller wraps exactly the paid
//   levels' keys to the buyer's ECDH public key and publishes only the
//   wrapped blob on-chain (IdeaRegistry.publishWrappedKey). The buyer
//   unwraps locally with their ECDH private key.
// - RECOVERY: the whole keystore (seller keys + buyer ECDH keypair +
//   unwrapped buyer keys) exports as one passphrase-wrapped backup file
//   (PBKDF2-SHA256 310k -> AES-256-GCM, see crypto.ts) and imports on a new
//   device. Losing both the device and the backup still loses the keys;
//   threshold/KMS automated release remains roadmap, not claimed here.
import { decryptDocument, exportVaultBackup, generateBuyerKeyPair, importVaultBackup } from "./crypto";
import type { Attachment } from "./attachments";
import { stripUriFragment } from "./publicMetadata";

export type EncBundle = { ciphertextB64: string; ivB64: string };
export type KeyBundle = { doc?: string; l2?: string; l3?: string; saltB64?: string };

export type SealedPackageV3 = {
  v: 3;
  contentHash: string;
  manifest: {
    images: number; files: number;
    /** Opt-in public Level-1 metadata pointer + hash (plaintext, seller-chosen). */
    publicMetadataUri?: string; publicMetadataSha256?: string;
  };
  doc: EncBundle & { saltB64: string };
  media: { l2: EncBundle | null; l3: EncBundle | null };
};

const SELLER_KEYS = "idea-seller-keys-v1";
const BUYER_KEYS = "idea-buyer-keys-v1";
const BUYER_ECDH = "idea-buyer-ecdh-v1";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
function writeJson(key: string, value: unknown) {
  window.localStorage.setItem(key, JSON.stringify(value));
}

/** Seller keys for one listing, keyed by its on-chain contentHash. */
export function saveSellerKeys(contentHash: string, keys: KeyBundle) {
  const all = readJson<Record<string, KeyBundle>>(SELLER_KEYS, {});
  all[contentHash.toLowerCase()] = keys;
  writeJson(SELLER_KEYS, all);
}
export function loadSellerKeys(contentHash: string): KeyBundle | null {
  return readJson<Record<string, KeyBundle>>(SELLER_KEYS, {})[contentHash.toLowerCase()] ?? null;
}

/** Keys a buyer has unwrapped for one idea (only the levels they paid for). */
export function saveBuyerKeys(ideaId: string, keys: KeyBundle) {
  const all = readJson<Record<string, KeyBundle>>(BUYER_KEYS, {});
  all[ideaId] = { ...all[ideaId], ...keys };
  writeJson(BUYER_KEYS, all);
}
export function loadBuyerKeys(ideaId: string): KeyBundle | null {
  return readJson<Record<string, KeyBundle>>(BUYER_KEYS, {})[ideaId] ?? null;
}

/** Buyer ECDH P-256 keypair, generated once per browser and kept in the
 *  keystore (exportable via the recovery backup). */
export async function loadOrCreateBuyerKeyPair(): Promise<{ publicJwk: JsonWebKey; privateJwk: JsonWebKey }> {
  const existing = readJson<{ publicJwk: JsonWebKey; privateJwk: JsonWebKey } | null>(BUYER_ECDH, null);
  if (existing?.publicJwk && existing?.privateJwk) return existing;
  const pair = await generateBuyerKeyPair();
  writeJson(BUYER_ECDH, pair);
  return pair;
}
export function loadBuyerKeyPair(): { publicJwk: JsonWebKey; privateJwk: JsonWebKey } | null {
  return readJson(BUYER_ECDH, null);
}

/** Copyable code a buyer sends the seller so the seller can wrap keys. */
export function makeKeyRequest(ideaId: string, buyer: string, publicJwk: JsonWebKey): string {
  return btoa(JSON.stringify({ v: 1, kind: "idea-key-request", ideaId, buyer, publicJwk }));
}
export function parseKeyRequest(code: string): { ideaId: string; buyer: string; publicJwk: JsonWebKey } | null {
  try {
    const r = JSON.parse(atob(code.trim()));
    if (r?.kind !== "idea-key-request" || !r.ideaId || !/^0x[0-9a-fA-F]{40}$/.test(r.buyer ?? "") || !r.publicJwk?.x || !r.publicJwk?.y) return null;
    return { ideaId: String(r.ideaId), buyer: r.buyer, publicJwk: r.publicJwk };
  } catch { return null; }
}

// --- Ciphertext package storage ---
export type StorageResult = { uri: string; provider: "ipfs" | "local" };

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const uploadMessage = (sha256: string, ts: number) =>
  `IDEA MARKETPLACE ciphertext upload\nsha256:${sha256}\nts:${ts}`;

/** Upload the ciphertext package to IPFS (Lighthouse/Pinata) through our API route.
 *  The wallet signature proves the uploader controls a wallet and binds the
 *  exact package hash; provider keys never reach the browser. Falls back
 *  to the local vault when storage is not configured or upload fails. */
export async function storeCiphertextPackage(
  pkg: SealedPackageV3,
  sign: (message: string) => Promise<string>,
): Promise<StorageResult> {
  const body = JSON.stringify(pkg);
  try {
    const ts = Date.now();
    const sha = await sha256Hex(body);
    const signature = await sign(uploadMessage(sha, ts));
    const res = await fetch("/api/ciphertext", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ package: body, sha256: sha, ts, signature }),
    });
    if (res.ok) {
      const data = (await res.json()) as { uri?: string };
      if (data.uri?.startsWith("ipfs://")) return { uri: data.uri, provider: "ipfs" };
    }
  } catch { /* fall through to local vault */ }
  const uri = `local-vault://${pkg.contentHash}`;
  window.localStorage.setItem(uri, body);
  return { uri, provider: "local" };
}

const IPFS_GATEWAYS = [
  "https://gateway.pinata.cloud/ipfs/",
  "https://ipfs.io/ipfs/",
  "https://dweb.link/ipfs/",
  "https://w3s.link/ipfs/",
  "https://nftstorage.link/ipfs/",
];

/** Fetch a ciphertext package from wherever its on-chain URI points.
 *  Legacy local-vault v2 packages (ciphertext + keys together, pre-upgrade)
 *  are normalised to v3 shape; their embedded keys are returned separately
 *  so old listings keep opening in the seller's browser. */
export async function fetchCiphertextPackage(
  uriWithPointer: string,
): Promise<{ pkg: SealedPackageV3; legacyKeys: KeyBundle | null } | null> {
  // On-chain URI may carry a `#public=…&pmh=…` metadata pointer fragment.
  const uri = stripUriFragment(uriWithPointer);
  let raw: string | null = null;
  if (uri.startsWith("local-vault://")) {
    try { raw = window.localStorage.getItem(uri); } catch { raw = null; }
  } else if (uri.startsWith("ipfs://")) {
    const cid = uri.slice("ipfs://".length);
    for (const gw of IPFS_GATEWAYS) {
      try {
        const res = await fetch(gw + cid, { signal: AbortSignal.timeout(12_000) });
        if (res.ok) { raw = await res.text(); break; }
      } catch { /* try next gateway */ }
    }
  } else if (uri.startsWith("https://")) {
    try {
      const res = await fetch(uri, { signal: AbortSignal.timeout(12_000) });
      if (res.ok) raw = await res.text();
    } catch { raw = null; }
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.v === 3 && parsed.doc?.ciphertextB64) {
      return { pkg: parsed as SealedPackageV3, legacyKeys: null };
    }
    if (parsed?.v === 2 && parsed.doc?.ciphertextB64) {
      // Legacy package: keys were stored next to ciphertext in the seller's
      // browser only. Surface them as legacyKeys for that same browser.
      const pkg: SealedPackageV3 = {
        v: 3,
        contentHash: parsed.doc.contentHash ?? uri.replace("local-vault://", ""),
        manifest: parsed.media?.manifest ?? { images: 0, files: 0 },
        doc: { ciphertextB64: parsed.doc.ciphertextB64, ivB64: parsed.doc.ivB64, saltB64: parsed.doc.saltB64 ?? "" },
        media: {
          l2: parsed.media?.l2 ? { ciphertextB64: parsed.media.l2.ciphertextB64, ivB64: parsed.media.l2.ivB64 } : null,
          l3: parsed.media?.l3 ? { ciphertextB64: parsed.media.l3.ciphertextB64, ivB64: parsed.media.l3.ivB64 } : null,
        },
      };
      const legacyKeys: KeyBundle = {
        doc: parsed.doc.keyB64, l2: parsed.media?.l2?.keyB64, l3: parsed.media?.l3?.keyB64,
        saltB64: parsed.doc.saltB64,
      };
      return { pkg, legacyKeys };
    }
  } catch { return null; }
  return null;
}

export async function openMediaBundle(bundle: EncBundle | null, keyB64: string | undefined): Promise<Attachment[]> {
  if (!bundle || !keyB64) return [];
  const plain = await decryptDocument(bundle.ciphertextB64, bundle.ivB64, keyB64);
  const list = JSON.parse(plain) as Attachment[];
  return Array.isArray(list) ? list : [];
}

// --- Recovery backup (passphrase-wrapped keystore export/import) ---
export async function exportKeystoreBackup(passphrase: string): Promise<string> {
  const payload = JSON.stringify({
    v: 1,
    exportedAt: new Date().toISOString(),
    sellerKeys: readJson(SELLER_KEYS, {}),
    buyerKeys: readJson(BUYER_KEYS, {}),
    buyerEcdh: readJson(BUYER_ECDH, null),
  });
  return exportVaultBackup(payload, passphrase);
}

export async function importKeystoreBackup(backupJson: string, passphrase: string): Promise<{ seller: number; buyer: number }> {
  const payload = JSON.parse(await importVaultBackup(backupJson, passphrase));
  if (payload?.v !== 1) throw new Error("bad backup");
  const seller = { ...readJson<Record<string, KeyBundle>>(SELLER_KEYS, {}), ...(payload.sellerKeys ?? {}) };
  const buyer = { ...readJson<Record<string, KeyBundle>>(BUYER_KEYS, {}), ...(payload.buyerKeys ?? {}) };
  writeJson(SELLER_KEYS, seller);
  writeJson(BUYER_KEYS, buyer);
  if (payload.buyerEcdh?.privateJwk && !loadBuyerKeyPair()) writeJson(BUYER_ECDH, payload.buyerEcdh);
  return { seller: Object.keys(payload.sellerKeys ?? {}).length, buyer: Object.keys(payload.buyerKeys ?? {}).length };
}

export function keystoreCounts(): { seller: number; buyer: number; hasEcdh: boolean } {
  return {
    seller: Object.keys(readJson(SELLER_KEYS, {})).length,
    buyer: Object.keys(readJson(BUYER_KEYS, {})).length,
    hasEcdh: Boolean(loadBuyerKeyPair()),
  };
}
