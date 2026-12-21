// AI score over opt-in public Level-1 metadata only — Groq Free tier path,
// prepared 21/12/2026, 0 USD by construction:
//
// - No GROQ_API_KEY on the server -> GET/POST report `configured:false` and
//   the UI keeps the deterministic heuristic score, labelled "not AI".
//   Nothing is claimed before a key exists.
// - With a key (server-only env, set by the owner on Vercel, never in chat),
//   one Groq chat completion scores the PUBLIC summary against a fixed
//   rubric (problem/market/differentiation/feasibility/commercial, 20 each).
//   Sealed Level 2/3 content is never accepted or sent. The server validates
//   the JSON, clamps each criterion to 0-20 and computes the total itself.
// - Free-tier quota exhaustion (429) returns `status:"waiting"` — the listing
//   keeps its heuristic score and waits; this route never falls back to a
//   paid provider and cannot create a bill on a free (no-card) Groq account.
// - Results are cached in-memory by input hash; per-IP rate limit protects
//   the shared daily quota. Cache is ephemeral (serverless) — a cold start
//   may re-score, still bounded by the rate limit and Groq quota.
import { createHash } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AI_RUBRIC_VERSION = "groq-public-l1-v1";
const DEFAULT_MODEL = "openai/gpt-oss-20b";
const PROVIDER_TIMEOUT_MS = 20_000;

const groqKey = () => process.env.GROQ_API_KEY?.trim() || undefined;
const groqModel = () => process.env.GROQ_MODEL?.trim() || DEFAULT_MODEL;

type AiScore = {
  status: "scored";
  rubricVersion: string;
  model: string;
  inputHash: string;
  scoredAt: string;
  total: number;
  criteria: { key: string; score: number; reason: string }[];
};
const cache = new Map<string, AiScore>();
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 10; // 10 AI scores/hour/IP — quota is shared
}

export async function GET() {
  const configured = Boolean(groqKey());
  return Response.json({
    configured,
    provider: configured ? "groq-free" : "none",
    rubricVersion: AI_RUBRIC_VERSION,
    model: configured ? groqModel() : null,
  });
}

const CRITERIA = ["problem", "market", "differentiation", "feasibility", "commercial"] as const;
const CAPS: Record<string, number> = {
  title: 200, hook: 500, problem: 2000, targetUsers: 1000,
  businessModel: 1000, mvpTime: 80, category: 80,
};

export async function POST(req: Request) {
  if (!groqKey())
    return Response.json({ configured: false, status: "not-configured", provider: "none" }, { status: 501 });

  let payload: { metadata?: Record<string, unknown> };
  try { payload = await req.json(); } catch { return Response.json({ error: "bad-json" }, { status: 400 }); }
  const meta = payload.metadata;
  if (!meta || meta.kind !== "idea-public-metadata" || meta.v !== 1)
    return Response.json({ error: "bad-metadata" }, { status: 400 });
  const raw = JSON.stringify(meta);
  if (raw.length > 16_000 || raw.includes("keyB64") || raw.includes("ciphertextB64"))
    return Response.json({ error: "bad-metadata" }, { status: 400 });
  for (const [field, cap] of Object.entries(CAPS)) {
    const v = meta[field];
    if (v !== undefined && (typeof v !== "string" || v.length > cap))
      return Response.json({ error: "bad-metadata", field }, { status: 400 });
  }
  if (!meta.hook || !meta.problem || !meta.targetUsers || !meta.businessModel)
    return Response.json({ error: "insufficient-public-data" }, { status: 422 });

  // Only the public summary fields ever leave this server.
  const summary = {
    category: meta.category, title: meta.title, hook: meta.hook,
    problem: meta.problem, targetUsers: meta.targetUsers,
    businessModel: meta.businessModel,
    keywords: Array.isArray(meta.keywords) ? meta.keywords.slice(0, 12) : [],
    mvpTime: meta.mvpTime, commercialRights: meta.commercialRights,
  };
  const inputHash = createHash("sha256")
    .update(`${AI_RUBRIC_VERSION}\n${JSON.stringify(summary)}`).digest("hex");
  const cached = cache.get(inputHash);
  if (cached) return Response.json({ configured: true, cached: true, ...cached });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip))
    return Response.json({ configured: true, status: "waiting", reason: "rate-limited" }, { status: 429 });

  let res: Response;
  try {
    res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      headers: { Authorization: `Bearer ${groqKey()}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: groqModel(),
        temperature: 0,
        reasoning_effort: "low",
        max_tokens: 600,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You score a PUBLIC Level-1 idea summary for a marketplace. You never see sealed content. " +
              "Score five criteria, each an integer 0-20: problem, market, differentiation, feasibility, commercial. " +
              "Be strict: vague or generic text scores low. Reply with JSON only: " +
              '{"criteria":[{"key":"problem","score":0,"reason":"short"},{"key":"market","score":0,"reason":"short"},' +
              '{"key":"differentiation","score":0,"reason":"short"},{"key":"feasibility","score":0,"reason":"short"},' +
              '{"key":"commercial","score":0,"reason":"short"}]}',
          },
          { role: "user", content: JSON.stringify(summary) },
        ],
      }),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return Response.json(
      { configured: true, status: "waiting", reason: timedOut ? "provider-timeout" : "provider-unreachable" },
      { status: timedOut ? 504 : 502 },
    );
  }
  if (res.status === 429)
    return Response.json({ configured: true, status: "waiting", reason: "free-quota-exhausted" }, { status: 429 });
  if (!res.ok)
    return Response.json({ configured: true, status: "waiting", reason: `provider-${res.status}` }, { status: 502 });

  let parsed: { criteria?: { key?: string; score?: number; reason?: string }[] };
  try {
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
  } catch {
    return Response.json({ configured: true, status: "waiting", reason: "bad-provider-json" }, { status: 502 });
  }
  const byKey = new Map((parsed.criteria ?? []).map((c) => [c.key, c]));
  const criteria = CRITERIA.map((key) => {
    const c = byKey.get(key);
    const score = Math.max(0, Math.min(20, Math.round(Number(c?.score) || 0)));
    return { key, score, reason: String(c?.reason ?? "").slice(0, 240) };
  });
  const result: AiScore = {
    status: "scored",
    rubricVersion: AI_RUBRIC_VERSION,
    model: groqModel(),
    inputHash,
    scoredAt: new Date().toISOString(),
    total: criteria.reduce((s, c) => s + c.score, 0),
    criteria,
  };
  cache.set(inputHash, result);
  return Response.json({ configured: true, cached: false, ...result });
}
