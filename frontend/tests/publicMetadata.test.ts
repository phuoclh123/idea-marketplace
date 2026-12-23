import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PUBLIC_METADATA_CAPS,
  buildPublicMetadata,
  fetchPublicMetadata,
  parsePublicPointer,
  publicMetadataMessage,
  sha256Hex,
  storePublicMetadata,
  stripUriFragment,
  withPublicPointer,
  type PublicMetadata,
} from "../lib/publicMetadata";

const input = (over: Partial<Parameters<typeof buildPublicMetadata>[0]> = {}) => ({
  contentHash: "0xABCDEF",
  seller: "0xSellerAddress",
  categoryIndex: 3,
  category: "Finance & Banking",
  title: "  Sealed invention auction  ",
  hook: "Buyers bid without peeking",
  problem: "Inventors lose value when they reveal too early",
  targetUsers: "inventors, patent attorneys",
  businessModel: "subscription plus commission",
  keywordsRaw: "fhe, sealed auction\nlicensing",
  mvpTime: "8-12 weeks",
  commercialRights: " license ",
  ...over,
});

test("buildPublicMetadata normalises case/whitespace and stamps kind/version/time", () => {
  const meta = buildPublicMetadata(input());
  assert.equal(meta.v, 1);
  assert.equal(meta.kind, "idea-public-metadata");
  assert.equal(meta.contentHash, "0xabcdef");
  assert.equal(meta.seller, "0xselleraddress");
  assert.equal(meta.title, "Sealed invention auction");
  assert.equal(meta.commercialRights, "license");
  assert.deepEqual(meta.keywords, ["fhe", "sealed auction", "licensing"]);
  assert.ok(!Number.isNaN(Date.parse(meta.publishedAt)));
});

test("buildPublicMetadata caps every field at PUBLIC_METADATA_CAPS", () => {
  const long = "x".repeat(5000);
  const meta = buildPublicMetadata(
    input({ title: long, hook: long, problem: long, targetUsers: long, businessModel: long, mvpTime: long }),
  );
  assert.equal(meta.title.length, PUBLIC_METADATA_CAPS.title);
  assert.equal(meta.hook.length, PUBLIC_METADATA_CAPS.hook);
  assert.equal(meta.problem.length, PUBLIC_METADATA_CAPS.problem);
  assert.equal(meta.targetUsers.length, PUBLIC_METADATA_CAPS.targetUsers);
  assert.equal(meta.businessModel.length, PUBLIC_METADATA_CAPS.businessModel);
  assert.equal(meta.mvpTime.length, PUBLIC_METADATA_CAPS.mvpTime);
});

test("keywords are split on comma/newline, trimmed, deduped, capped in length and count", () => {
  const meta = buildPublicMetadata(
    input({ keywordsRaw: " fhe ,fhe,, sealed \n" + "k".repeat(80) + ", " + Array.from({ length: 20 }, (_, i) => `kw${i}`).join(",") }),
  );
  assert.equal(meta.keywords[0], "fhe");
  assert.equal(meta.keywords.filter((k) => k === "fhe").length, 1);
  assert.ok(meta.keywords.includes("sealed"));
  assert.ok(meta.keywords.every((k) => k.length <= PUBLIC_METADATA_CAPS.keyword && k.length > 0));
  assert.equal(meta.keywords.length, PUBLIC_METADATA_CAPS.keywords);
  assert.deepEqual(buildPublicMetadata(input({ keywordsRaw: " , \n " })).keywords, []);
});

test("sha256Hex matches known SHA-256 vectors", async () => {
  assert.equal(await sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(await sha256Hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
});

test("publicMetadataMessage is the exact signed-message format", () => {
  assert.equal(
    publicMetadataMessage("deadbeef", 1234567890),
    "IDEA MARKETPLACE public metadata upload\nsha256:deadbeef\nts:1234567890",
  );
});

test("public pointer round-trips through the ciphertext URI fragment", () => {
  const uri = withPublicPointer("ipfs://bafyPackage", "ipfs://bafyMeta", "abc123");
  assert.equal(stripUriFragment(uri), "ipfs://bafyPackage");
  assert.deepEqual(parsePublicPointer(uri), { uri: "ipfs://bafyMeta", sha256: "abc123" });
  // Local-fallback URIs survive the encode/decode round-trip too.
  const local = withPublicPointer("ipfs://pkg", "local-public://abc123", "abc123");
  assert.deepEqual(parsePublicPointer(local), { uri: "local-public://abc123", sha256: "abc123" });
});

test("parsePublicPointer / stripUriFragment handle missing pointers", () => {
  assert.equal(parsePublicPointer(undefined), null);
  assert.equal(parsePublicPointer("ipfs://pkg"), null);
  assert.equal(parsePublicPointer("ipfs://pkg#other=1"), null);
  assert.deepEqual(parsePublicPointer("ipfs://pkg#public=ipfs%3A%2F%2Fm"), { uri: "ipfs://m", sha256: undefined });
  assert.equal(stripUriFragment("ipfs://pkg"), "ipfs://pkg");
});

// store/fetch touch window.localStorage + fetch; run those cases sequentially
// in one test so the global stubs cannot race each other.
test("storePublicMetadata (ipfs + local fallback) and fetchPublicMetadata verification", async () => {
  const store = new Map<string, string>();
  const g = globalThis as Record<string, unknown>;
  const savedWindow = g.window;
  const savedFetch = g.fetch;
  g.window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    },
  };
  const meta: PublicMetadata = buildPublicMetadata(input());
  try {
    // Happy path: signer is asked to sign the sha256 message, API pins to IPFS.
    let signedMessage = "";
    const posted: { current: { metadata: string; sha256: string; signature: string } | null } = { current: null };
    g.fetch = async (_url: string, init: { body: string }) => {
      posted.current = JSON.parse(init.body);
      return { ok: true, json: async () => ({ uri: "ipfs://bafyMeta" }) };
    };
    const pinned = await storePublicMetadata(meta, async (m) => {
      signedMessage = m;
      return "0xsig";
    });
    assert.equal(pinned.provider, "ipfs");
    assert.equal(pinned.uri, "ipfs://bafyMeta");
    assert.equal(pinned.sha256, await sha256Hex(JSON.stringify(meta)));
    assert.ok(signedMessage.startsWith(`IDEA MARKETPLACE public metadata upload\nsha256:${pinned.sha256}\nts:`));
    assert.equal(posted.current?.signature, "0xsig");
    assert.equal(posted.current?.sha256, pinned.sha256);

    // API failure / non-ipfs reply -> honest local fallback, readable back.
    g.fetch = async () => ({ ok: false, json: async () => ({}) });
    const local = await storePublicMetadata(meta, async () => "0xsig");
    assert.equal(local.provider, "local");
    assert.equal(local.uri, `local-public://${local.sha256}`);
    assert.deepEqual(await fetchPublicMetadata({ uri: local.uri, sha256: local.sha256 }), meta);

    // Signer throwing also falls back to local instead of losing the metadata.
    const unsigned = await storePublicMetadata(meta, async () => {
      throw new Error("user rejected");
    });
    assert.equal(unsigned.provider, "local");

    // Verification: sha mismatch, contentHash mismatch, bad shape, oversized,
    // unknown scheme and missing local entry all return null (never display).
    assert.equal(await fetchPublicMetadata({ uri: local.uri, sha256: "0".repeat(64) }), null);
    assert.equal(await fetchPublicMetadata({ uri: local.uri }, "0xdifferent"), null);
    assert.deepEqual(
      await fetchPublicMetadata({ uri: local.uri }, meta.contentHash.toUpperCase()),
      meta, // contentHash comparison is case-insensitive
    );
    store.set("local-public://bad", JSON.stringify({ v: 1, kind: "something-else" }));
    assert.equal(await fetchPublicMetadata({ uri: "local-public://bad" }), null);
    store.set("local-public://big", "x".repeat(32_001));
    assert.equal(await fetchPublicMetadata({ uri: "local-public://big" }), null);
    assert.equal(await fetchPublicMetadata({ uri: "https://example.com/meta.json" }), null);
    assert.equal(await fetchPublicMetadata({ uri: "local-public://missing" }), null);

    // IPFS fetch path: gateway returns the body, hash is verified.
    const body = JSON.stringify(meta);
    const sha = await sha256Hex(body);
    g.fetch = async () => ({ ok: true, text: async () => body });
    assert.deepEqual(await fetchPublicMetadata({ uri: "ipfs://bafyMeta", sha256: sha }), meta);
    assert.equal(await fetchPublicMetadata({ uri: "ipfs://bafyMeta", sha256: "f".repeat(64) }), null);
  } finally {
    g.window = savedWindow;
    g.fetch = savedFetch;
  }
});
