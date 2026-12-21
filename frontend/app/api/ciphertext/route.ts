// Ciphertext package upload -> IPFS (Pinata configured on production;
// Lighthouse supported as a second provider),
// server-side only.
//
// Security model:
// - The package is AES-256-GCM ciphertext + IVs + salt + manifest. It must
//   contain NO key material: any "keyB64" field is rejected outright.
// - Upload requires a wallet signature over the package SHA-256 + timestamp
//   (EIP-191), so anonymous quota abuse is attributable and rate-limited
//   per wallet address. Provider keys (LIGHTHOUSE_API_KEY / PINATA_JWT)
//   stay on the server and never reach the browser.
// - Without any provider key the route returns 501 and the client falls
//   back to the seller's local vault, labelled honestly in the UI.
// Free tiers: Lighthouse 5 GB trial / Pinata 1 GB, no card required.
import { createHash } from "node:crypto";
import { recoverMessageAddress } from "viem";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PACKAGE_BYTES = 3_600_000; // media cap 3.2 MB + document + overhead
const hits = new Map<string, number[]>();

function rateLimited(address: string): boolean {
  const now = Date.now();
  const list = (hits.get(address) ?? []).filter((t) => now - t < 3_600_000);
  list.push(now);
  hits.set(address, list);
  return list.length > 20; // 20 uploads/hour/wallet
}

const lighthouseKey = () => process.env.LIGHTHOUSE_API_KEY?.trim() || undefined;
const pinataJwt = () => process.env.PINATA_JWT?.trim() || undefined;

function provider() {
  if (lighthouseKey()) return "lighthouse-ipfs";
  if (pinataJwt()) return "pinata-ipfs";
  return null;
}

export async function GET() {
  const p = provider();
  return Response.json({ configured: Boolean(p), provider: p ?? "none" });
}

export async function POST(req: Request) {
  if (!provider()) return Response.json({ error: "storage-not-configured" }, { status: 501 });

  let payload: { package?: string; sha256?: string; ts?: number; signature?: string };
  try { payload = await req.json(); } catch { return Response.json({ error: "bad-json" }, { status: 400 }); }
  const { package: body, sha256, ts, signature } = payload;
  if (!body || !sha256 || !ts || !signature) return Response.json({ error: "missing-fields" }, { status: 400 });
  if (body.length > MAX_PACKAGE_BYTES) return Response.json({ error: "too-large" }, { status: 413 });
  if (Math.abs(Date.now() - ts) > 10 * 60_000) return Response.json({ error: "stale-signature" }, { status: 400 });
  if (body.includes("keyB64")) return Response.json({ error: "key-material-rejected" }, { status: 400 });

  const digest = createHash("sha256").update(body).digest("hex");
  if (digest !== sha256) return Response.json({ error: "hash-mismatch" }, { status: 400 });

  let pkg: { v?: number; contentHash?: string; doc?: { ciphertextB64?: string } };
  try { pkg = JSON.parse(body); } catch { return Response.json({ error: "bad-package" }, { status: 400 }); }
  if (pkg.v !== 3 || !pkg.contentHash || !pkg.doc?.ciphertextB64)
    return Response.json({ error: "bad-package" }, { status: 400 });

  let address: string;
  try {
    address = await recoverMessageAddress({
      message: `IDEA MARKETPLACE ciphertext upload\nsha256:${sha256}\nts:${ts}`,
      signature: signature as `0x${string}`,
    });
  } catch { return Response.json({ error: "bad-signature" }, { status: 401 }); }
  if (rateLimited(address.toLowerCase()))
    return Response.json({ error: "rate-limited" }, { status: 429 });

  // Lighthouse (primary): Kubo-compatible /api/v0/add, Bearer API key.
  const lhKey = lighthouseKey();
  if (lhKey) {
    const form = new FormData();
    form.append("file", new Blob([body], { type: "application/json" }), `idea-ciphertext-${pkg.contentHash}.json`);
    let res: Response;
    try {
      res = await fetch(
        "https://upload.lighthouse.storage/api/v0/add?cid-version=1&raw-leaves=true&pin=true",
        { method: "POST", headers: { Authorization: `Bearer ${lhKey}` }, body: form },
      );
    } catch { return Response.json({ error: "pin-failed", detail: "provider-unreachable" }, { status: 502 }); }
    if (!res.ok) return Response.json({ error: "pin-failed", status: res.status }, { status: 502 });
    const text = await res.text();
    let cid: string | undefined;
    try { cid = (JSON.parse(text.trim().split("\n").pop() ?? "{}") as { Hash?: string }).Hash; } catch { /* handled below */ }
    if (!cid) return Response.json({ error: "pin-failed" }, { status: 502 });
    return Response.json({ uri: `ipfs://${cid}`, cid, provider: "lighthouse-ipfs" });
  }

  // Pinata (fallback).
  const jwt = pinataJwt() as string;
  const apiBase = process.env.PINATA_API_URL ?? "https://api.pinata.cloud";
  const form = new FormData();
  form.append("file", new Blob([body], { type: "application/json" }), `idea-ciphertext-${pkg.contentHash}.json`);
  form.append("pinataMetadata", JSON.stringify({
    name: `idea-ciphertext-${pkg.contentHash}`,
    keyvalues: { app: "idea-marketplace", contentHash: pkg.contentHash, uploader: address },
  }));
  form.append("pinataOptions", JSON.stringify({ cidVersion: 1 }));

  let res: Response;
  try {
    res = await fetch(`${apiBase}/pinning/pinFileToIPFS`, {
      method: "POST",
      headers: { Authorization: `Bearer ${jwt}` },
      body: form,
    });
  } catch { return Response.json({ error: "pin-failed", detail: "provider-unreachable" }, { status: 502 }); }
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 200);
    return Response.json({ error: "pin-failed", status: res.status, detail }, { status: 502 });
  }
  const data = (await res.json()) as { IpfsHash?: string };
  if (!data.IpfsHash) return Response.json({ error: "pin-failed" }, { status: 502 });
  return Response.json({ uri: `ipfs://${data.IpfsHash}`, cid: data.IpfsHash, provider: "pinata-ipfs" });
}
