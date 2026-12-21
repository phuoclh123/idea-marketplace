// Opt-in public Level-1 metadata for real listings (21/12/2026).
//
// The sealed document still contains all 19 fields encrypted. Only when the
// seller explicitly enables "Publish for scoring" on the final submit step
// are the exact fields below published as a separate plaintext JSON pinned
// to IPFS (Pinata/Lighthouse via /api/public-metadata, wallet-signed). Its
// SHA-256 and URI ride in the ciphertext package manifest AND as a fragment
// on the on-chain ciphertextURI (`ipfs://<pkg>#public=<uri>&pmh=<sha256>`),
// so Explore/Detail can discover and verify it without any contract change.
// Nothing here reads or reveals sealed Level 2/3 content.

export type PublicMetadata = {
  v: 1;
  kind: "idea-public-metadata";
  contentHash: string;
  seller: string;
  categoryIndex: number;
  category: string;
  title: string;
  hook: string;
  problem: string;
  targetUsers: string;
  businessModel: string;
  keywords: string[];
  mvpTime: string;
  commercialRights: string;
  publishedAt: string;
};

export const PUBLIC_METADATA_CAPS = {
  title: 200, hook: 500, problem: 2000, targetUsers: 1000,
  businessModel: 1000, mvpTime: 80, keyword: 40, keywords: 12,
} as const;

const cap = (s: string, n: number) => s.trim().slice(0, n);

export function buildPublicMetadata(input: {
  contentHash: string; seller: string; categoryIndex: number; category: string;
  title: string; hook: string; problem: string; targetUsers: string;
  businessModel: string; keywordsRaw: string; mvpTime: string; commercialRights: string;
}): PublicMetadata {
  const keywords = [...new Set(
    input.keywordsRaw.split(/[,\n]/).map((k) => cap(k, PUBLIC_METADATA_CAPS.keyword)).filter(Boolean),
  )].slice(0, PUBLIC_METADATA_CAPS.keywords);
  return {
    v: 1,
    kind: "idea-public-metadata",
    contentHash: input.contentHash.toLowerCase(),
    seller: input.seller.toLowerCase(),
    categoryIndex: input.categoryIndex,
    category: input.category,
    title: cap(input.title, PUBLIC_METADATA_CAPS.title),
    hook: cap(input.hook, PUBLIC_METADATA_CAPS.hook),
    problem: cap(input.problem, PUBLIC_METADATA_CAPS.problem),
    targetUsers: cap(input.targetUsers, PUBLIC_METADATA_CAPS.targetUsers),
    businessModel: cap(input.businessModel, PUBLIC_METADATA_CAPS.businessModel),
    keywords,
    mvpTime: cap(input.mvpTime, PUBLIC_METADATA_CAPS.mvpTime),
    commercialRights: input.commercialRights.trim(),
    publishedAt: new Date().toISOString(),
  };
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const publicMetadataMessage = (sha256: string, ts: number) =>
  `IDEA MARKETPLACE public metadata upload\nsha256:${sha256}\nts:${ts}`;

/** Pin the plaintext metadata JSON via our signed API; local fallback is
 *  labelled honestly (only this browser can then read it). */
export async function storePublicMetadata(
  meta: PublicMetadata,
  sign: (message: string) => Promise<string>,
): Promise<{ uri: string; sha256: string; provider: "ipfs" | "local" }> {
  const body = JSON.stringify(meta);
  const sha256 = await sha256Hex(body);
  try {
    const ts = Date.now();
    const signature = await sign(publicMetadataMessage(sha256, ts));
    const res = await fetch("/api/public-metadata", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ metadata: body, sha256, ts, signature }),
    });
    if (res.ok) {
      const data = (await res.json()) as { uri?: string };
      if (data.uri?.startsWith("ipfs://")) return { uri: data.uri, sha256, provider: "ipfs" };
    }
  } catch { /* fall through to local fallback */ }
  const uri = `local-public://${sha256}`;
  try { window.localStorage.setItem(uri, body); } catch { /* storage full/blocked */ }
  return { uri, sha256, provider: "local" };
}

/** Append the public-metadata pointer to the on-chain ciphertext URI. */
export function withPublicPointer(ciphertextUri: string, metaUri: string, metaSha256: string): string {
  return `${ciphertextUri}#public=${encodeURIComponent(metaUri)}&pmh=${metaSha256}`;
}

/** Strip any `#public=…` fragment before fetching the ciphertext package. */
export function stripUriFragment(uri: string): string {
  const i = uri.indexOf("#");
  return i >= 0 ? uri.slice(0, i) : uri;
}

export function parsePublicPointer(ciphertextUri?: string): { uri: string; sha256?: string } | null {
  if (!ciphertextUri) return null;
  const i = ciphertextUri.indexOf("#");
  if (i < 0) return null;
  const params = new URLSearchParams(ciphertextUri.slice(i + 1));
  const uri = params.get("public");
  if (!uri) return null;
  return { uri, sha256: params.get("pmh") ?? undefined };
}

const IPFS_GATEWAYS = [
  "https://gateway.pinata.cloud/ipfs/",
  "https://ipfs.io/ipfs/",
  "https://dweb.link/ipfs/",
  "https://w3s.link/ipfs/",
];

function isPublicMetadata(x: unknown): x is PublicMetadata {
  const m = x as Partial<PublicMetadata> | null;
  return Boolean(
    m && m.v === 1 && m.kind === "idea-public-metadata" &&
    typeof m.contentHash === "string" && typeof m.hook === "string" &&
    typeof m.problem === "string" && typeof m.targetUsers === "string" &&
    typeof m.businessModel === "string" && Array.isArray(m.keywords),
  );
}

/** Fetch + verify public metadata. Hash mismatch or contentHash mismatch
 *  (when expected) returns null — never display unverified metadata. */
export async function fetchPublicMetadata(
  pointer: { uri: string; sha256?: string },
  expectedContentHash?: string,
): Promise<PublicMetadata | null> {
  let raw: string | null = null;
  if (pointer.uri.startsWith("local-public://")) {
    try { raw = window.localStorage.getItem(pointer.uri); } catch { raw = null; }
  } else if (pointer.uri.startsWith("ipfs://")) {
    const cid = pointer.uri.slice("ipfs://".length);
    for (const gw of IPFS_GATEWAYS) {
      try {
        const res = await fetch(gw + cid, { signal: AbortSignal.timeout(10_000) });
        if (res.ok) { raw = await res.text(); break; }
      } catch { /* try next gateway */ }
    }
  }
  if (!raw || raw.length > 32_000) return null;
  if (pointer.sha256 && (await sha256Hex(raw)) !== pointer.sha256.toLowerCase()) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPublicMetadata(parsed)) return null;
    if (expectedContentHash && parsed.contentHash.toLowerCase() !== expectedContentHash.toLowerCase()) return null;
    return parsed;
  } catch { return null; }
}
