// Opt-in public Level-1 metadata pin -> IPFS (Pinata configured on
// production; Lighthouse supported as second provider), server-side only.
//
// This is PLAINTEXT the seller explicitly chose to publish for scoring
// (title/hook/problem/target/business model/keywords). Sealed content is
// never accepted here: any "keyB64"/ciphertext field is rejected, schema and
// length caps are enforced, and upload requires a wallet signature over the
// metadata SHA-256 + timestamp (rate-limited per wallet). Without a provider
// key the route returns 501 and the client falls back to a labelled local
// copy. Provider keys stay server-only.
import { createHash } from "node:crypto";
import { recoverMessageAddress } from "viem";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_METADATA_BYTES = 16_000;
const hits = new Map<string, number[]>();

function rateLimited(address: string): boolean {
  const now = Date.now();
  const list = (hits.get(address) ?? []).filter((t) => now - t < 3_600_000);
  list.push(now);
  hits.set(address, list);
  return list.length > 20;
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

const CAPS: Record<string, number> = {
  title: 200, hook: 500, problem: 2000, targetUsers: 1000,
  businessModel: 1000, mvpTime: 80, category: 80, commercialRights: 40,
};

export async function POST(req: Request) {
  if (!provider()) return Response.json({ error: "storage-not-configured" }, { status: 501 });

  let payload: { metadata?: string; sha256?: string; ts?: number; signature?: string };
  try { payload = await req.json(); } catch { return Response.json({ error: "bad-json" }, { status: 400 }); }
  const { metadata: body, sha256, ts, signature } = payload;
  if (!body || !sha256 || !ts || !signature) return Response.json({ error: "missing-fields" }, { status: 400 });
  if (body.length > MAX_METADATA_BYTES) return Response.json({ error: "too-large" }, { status: 413 });
  if (Math.abs(Date.now() - ts) > 10 * 60_000) return Response.json({ error: "stale-signature" }, { status: 400 });
  if (body.includes("keyB64") || body.includes("ciphertextB64"))
    return Response.json({ error: "sealed-material-rejected" }, { status: 400 });

  const digest = createHash("sha256").update(body).digest("hex");
  if (digest !== sha256) return Response.json({ error: "hash-mismatch" }, { status: 400 });

  let meta: Record<string, unknown>;
  try { meta = JSON.parse(body) as Record<string, unknown>; }
  catch { return Response.json({ error: "bad-metadata" }, { status: 400 }); }
  if (meta.v !== 1 || meta.kind !== "idea-public-metadata" ||
      typeof meta.contentHash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(meta.contentHash) ||
      typeof meta.seller !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(meta.seller) ||
      !Array.isArray(meta.keywords) || meta.keywords.length > 12 ||
      meta.keywords.some((k) => typeof k !== "string" || k.length > 40))
    return Response.json({ error: "bad-metadata" }, { status: 400 });
  for (const [field, cap] of Object.entries(CAPS)) {
    const v = meta[field];
    if (typeof v !== "string" || v.length > cap)
      return Response.json({ error: "bad-metadata", field }, { status: 400 });
  }
  if (!meta.hook || !meta.problem || !meta.targetUsers || !meta.businessModel)
    return Response.json({ error: "bad-metadata", field: "core" }, { status: 400 });

  let address: string;
  try {
    address = await recoverMessageAddress({
      message: `IDEA MARKETPLACE public metadata upload\nsha256:${sha256}\nts:${ts}`,
      signature: signature as `0x${string}`,
    });
  } catch { return Response.json({ error: "bad-signature" }, { status: 401 }); }
  if (address.toLowerCase() !== String(meta.seller).toLowerCase())
    return Response.json({ error: "seller-mismatch" }, { status: 403 });
  if (rateLimited(address.toLowerCase()))
    return Response.json({ error: "rate-limited" }, { status: 429 });

  const name = `idea-public-metadata-${meta.contentHash}`;
  const lhKey = lighthouseKey();
  if (lhKey) {
    const form = new FormData();
    form.append("file", new Blob([body], { type: "application/json" }), `${name}.json`);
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
    try { cid = (JSON.parse(text.trim().split("\n").pop() ?? "{}") as { Hash?: string }).Hash; } catch { /* below */ }
    if (!cid) return Response.json({ error: "pin-failed" }, { status: 502 });
    return Response.json({ uri: `ipfs://${cid}`, cid, provider: "lighthouse-ipfs" });
  }

  const jwt = pinataJwt() as string;
  const apiBase = process.env.PINATA_API_URL ?? "https://api.pinata.cloud";
  const form = new FormData();
  form.append("file", new Blob([body], { type: "application/json" }), `${name}.json`);
  form.append("pinataMetadata", JSON.stringify({
    name,
    keyvalues: { app: "idea-marketplace", kind: "public-metadata", contentHash: String(meta.contentHash), uploader: address },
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
