// QA: ciphertext package v3 + wrapped-key delivery + recovery, simulating
// a buyer on ANOTHER machine (no seller localStorage): package is fetched
// from storage, keys arrive only via the ECDH wrapped blob.
// Run: npx sucrase-node scripts/test-key-delivery.ts [apiBase]
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { privateKeyToAccount } from "viem/accounts";
import {
  decryptDocument, encryptDocument, exportVaultBackup, generateBuyerKeyPair,
  importVaultBackup, unwrapPayloadForBuyer, verifyCommitment, wrapPayloadForBuyer,
} from "../lib/crypto";

const apiBase = process.argv[2] ?? "http://127.0.0.1:3100";
let pass = 0, fail = 0;
const check = (name: string, ok: boolean) => { console.log(`${ok ? "PASS" : "FAIL"} ${name}`); ok ? pass++ : fail++; };

async function main() {
  // Seller encrypts document + media bundles (separate keys per level).
  const doc = await encryptDocument("title:\nSecret idea\n\nsolution:\nCore mechanism X");
  const l2 = await encryptDocument(JSON.stringify([{ id: "a", kind: "image", name: "concept.webp", mime: "image/webp", size: 3, dataB64: "QUJD" }]));
  const l3 = await encryptDocument(JSON.stringify([{ id: "b", kind: "file", name: "wip.pdf", mime: "application/pdf", size: 3, dataB64: "REVG" }]));
  const pkg = {
    v: 3, contentHash: doc.contentHash, manifest: { images: 1, files: 1 },
    doc: { ciphertextB64: doc.ciphertextB64, ivB64: doc.ivB64, saltB64: doc.saltB64 },
    media: {
      l2: { ciphertextB64: l2.ciphertextB64, ivB64: l2.ivB64 },
      l3: { ciphertextB64: l3.ciphertextB64, ivB64: l3.ivB64 },
    },
  };
  const body = JSON.stringify(pkg);
  check("package contains no key material", !body.includes("keyB64") && !body.includes(doc.keyB64));

  // Signed upload through the real API route (mock Pinata behind it in QA).
  const wallet = JSON.parse(readFileSync(`${process.env.HOME}/workspace/testnet-airdrop/wallets/idea-marketplace-deployer.json`, "utf8"));
  const account = privateKeyToAccount(wallet.privateKey);
  const sha = createHash("sha256").update(body).digest("hex");
  const ts = Date.now();
  const signature = await account.signMessage({ message: `IDEA MARKETPLACE ciphertext upload\nsha256:${sha}\nts:${ts}` });
  const up = await fetch(`${apiBase}/api/ciphertext`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ package: body, sha256: sha, ts, signature }),
  });
  const upData = await up.json() as { uri?: string; error?: string };
  check(`signed upload accepted (${up.status} ${upData.uri ?? upData.error})`, up.ok && Boolean(upData.uri?.startsWith("ipfs://")));

  // Unsigned / key-bearing uploads are rejected.
  const bad = await fetch(`${apiBase}/api/ciphertext`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ package: JSON.stringify({ ...pkg, doc: { ...pkg.doc, keyB64: doc.keyB64 } }), sha256: sha, ts, signature }),
  });
  check("key-bearing package rejected", bad.status === 400);

  // Buyer on another machine: fetch package from storage only.
  const cid = upData.uri!.slice("ipfs://".length);
  const fetched = await (await fetch(`${process.env.MOCK_GATEWAY}/ipfs/${cid}`)).json() as typeof pkg;
  check("package fetched from storage by CID", fetched.contentHash === pkg.contentHash);

  // Seller wraps ONLY paid levels. Buyer paid Level 2: gets l2, not l3/doc.
  const buyer = await generateBuyerKeyPair();
  const blobL2 = await wrapPayloadForBuyer(JSON.stringify({ l2: l2.keyB64 }), buyer.publicJwk);
  check("wrapped blob fits on-chain 1024-byte cap", Buffer.byteLength(blobL2) <= 1024);
  const keysL2 = JSON.parse(await unwrapPayloadForBuyer(blobL2, buyer.privateJwk));
  const mediaL2 = JSON.parse(await decryptDocument(fetched.media.l2.ciphertextB64, fetched.media.l2.ivB64, keysL2.l2));
  check("buyer L2 opens L2 media on other machine", mediaL2[0].name === "concept.webp");
  let l3Opened = true;
  try { await decryptDocument(fetched.media.l3.ciphertextB64, fetched.media.l3.ivB64, keysL2.l2); } catch { l3Opened = false; }
  check("L2 key cannot open L3 bundle", !l3Opened);

  // Wrong buyer cannot unwrap.
  const stranger = await generateBuyerKeyPair();
  let strangerOpened = true;
  try { await unwrapPayloadForBuyer(blobL2, stranger.privateJwk); } catch { strangerOpened = false; }
  check("wrong buyer cannot unwrap", !strangerOpened);

  // Full buyer: doc key + salt verifies commitment.
  const blobFull = await wrapPayloadForBuyer(
    JSON.stringify({ doc: doc.keyB64, l2: l2.keyB64, l3: l3.keyB64, saltB64: doc.saltB64 }), buyer.publicJwk);
  const keysFull = JSON.parse(await unwrapPayloadForBuyer(blobFull, buyer.privateJwk));
  const plain = await decryptDocument(fetched.doc.ciphertextB64, fetched.doc.ivB64, keysFull.doc);
  check("full buyer decrypts document", plain.includes("Core mechanism X"));
  check("salted commitment verifies", verifyCommitment(plain, keysFull.saltB64, fetched.contentHash));

  // Recovery backup round-trip + wrong passphrase fails.
  const backup = await exportVaultBackup(JSON.stringify({ sellerKeys: { [doc.contentHash]: { doc: doc.keyB64 } } }), "correct horse battery");
  const restored = JSON.parse(await importVaultBackup(backup, "correct horse battery"));
  check("recovery backup round-trips", restored.sellerKeys[doc.contentHash].doc === doc.keyB64);
  let wrongPass = true;
  try { await importVaultBackup(backup, "wrong passphrase"); } catch { wrongPass = false; }
  check("wrong passphrase rejected", !wrongPass);

  console.log(`\n${pass} pass, ${fail} fail`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
