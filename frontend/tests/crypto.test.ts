import assert from "node:assert/strict";
import { test } from "node:test";
import {
  decryptDocument,
  encryptDocument,
  exportVaultBackup,
  generateBuyerKeyPair,
  hookHash,
  importVaultBackup,
  saltedCommitment,
  unwrapKeyForBuyer,
  unwrapPayloadForBuyer,
  verifyCommitment,
  wrapKeyForBuyer,
  wrapPayloadForBuyer,
} from "../lib/crypto";

const b64len = (s: string) => Buffer.from(s, "base64").length;
const SECRET = "Bí mật cấp 3 — công thức chưa công bố 🔐 42";

test("encrypt/decrypt round-trips unicode plaintext; key/IV/salt sizes are as documented", async () => {
  const enc = await encryptDocument(SECRET);
  assert.equal(await decryptDocument(enc.ciphertextB64, enc.ivB64, enc.keyB64), SECRET);
  assert.equal(b64len(enc.keyB64), 32); // AES-256
  assert.equal(b64len(enc.ivB64), 12); // 96-bit GCM IV
  assert.equal(b64len(enc.saltB64), 32);
  assert.match(enc.contentHash, /^0x[0-9a-f]{64}$/);
  // Ciphertext is not just base64 of the plaintext.
  assert.ok(!Buffer.from(enc.ciphertextB64, "base64").includes(Buffer.from(SECRET)));
});

test("each encryption uses fresh key/IV/salt, so ciphertexts and commitments differ", async () => {
  const a = await encryptDocument(SECRET);
  const b = await encryptDocument(SECRET);
  assert.notEqual(a.ciphertextB64, b.ciphertextB64);
  assert.notEqual(a.keyB64, b.keyB64);
  assert.notEqual(a.ivB64, b.ivB64);
  assert.notEqual(a.contentHash, b.contentHash); // different salt
});

test("verifyCommitment accepts the revealed plaintext+salt and rejects anything else", async () => {
  const enc = await encryptDocument(SECRET);
  assert.equal(verifyCommitment(SECRET, enc.saltB64, enc.contentHash), true);
  // Hash comparison is case-insensitive (hex casing from chain/explorers varies).
  assert.equal(verifyCommitment(SECRET, enc.saltB64, enc.contentHash.toUpperCase()), true);
  assert.equal(verifyCommitment(SECRET + "!", enc.saltB64, enc.contentHash), false);
  const other = await encryptDocument(SECRET);
  assert.equal(verifyCommitment(SECRET, other.saltB64, enc.contentHash), false);
});

test("saltedCommitment is deterministic per salt and salt-sensitive", () => {
  const salt = new Uint8Array(32).fill(7);
  assert.equal(saltedCommitment("doc", salt), saltedCommitment("doc", salt));
  assert.notEqual(saltedCommitment("doc", salt), saltedCommitment("doc", new Uint8Array(32).fill(8)));
  assert.notEqual(saltedCommitment("doc", salt), saltedCommitment("doc2", salt));
  // Empty salt degenerates to the plain keccak256 of the text (hookHash).
  assert.equal(saltedCommitment("doc", new Uint8Array(0)), hookHash("doc"));
});

test("hookHash matches the known keccak256 empty-string vector and separates hooks", () => {
  assert.equal(
    hookHash(""),
    "0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470",
  );
  assert.equal(hookHash("same hook"), hookHash("same hook"));
  assert.notEqual(hookHash("hook a"), hookHash("hook b"));
});

test("decrypt rejects tampered ciphertext and a wrong key (AES-GCM auth)", async () => {
  const enc = await encryptDocument(SECRET);
  const bytes = Buffer.from(enc.ciphertextB64, "base64");
  bytes[0] ^= 0xff;
  await assert.rejects(decryptDocument(bytes.toString("base64"), enc.ivB64, enc.keyB64));
  const other = await encryptDocument("other");
  await assert.rejects(decryptDocument(enc.ciphertextB64, enc.ivB64, other.keyB64));
  await assert.rejects(decryptDocument(enc.ciphertextB64, other.ivB64, enc.keyB64));
});

test("buyer key wrapping round-trips the document key; blob does not contain it", async () => {
  const buyer = await generateBuyerKeyPair();
  assert.equal(buyer.publicJwk.kty, "EC");
  assert.equal(buyer.publicJwk.crv, "P-256");
  assert.equal(buyer.publicJwk.d, undefined); // public JWK carries no private part
  const enc = await encryptDocument(SECRET);
  const blob = await wrapKeyForBuyer(enc.keyB64, buyer.publicJwk);
  assert.ok(!blob.includes(enc.keyB64));
  const unwrapped = await unwrapKeyForBuyer(blob, buyer.privateJwk);
  assert.equal(unwrapped, enc.keyB64);
  // And the unwrapped key actually opens the document.
  assert.equal(await decryptDocument(enc.ciphertextB64, enc.ivB64, unwrapped), SECRET);
});

test("a different buyer cannot unwrap the key or payload", async () => {
  const buyer = await generateBuyerKeyPair();
  const stranger = await generateBuyerKeyPair();
  const enc = await encryptDocument(SECRET);
  const keyBlob = await wrapKeyForBuyer(enc.keyB64, buyer.publicJwk);
  await assert.rejects(unwrapKeyForBuyer(keyBlob, stranger.privateJwk));
  const payloadBlob = await wrapPayloadForBuyer(JSON.stringify({ doc: enc.keyB64 }), buyer.publicJwk);
  await assert.rejects(unwrapPayloadForBuyer(payloadBlob, stranger.privateJwk));
});

test("payload wrapping round-trips the per-level key bundle JSON", async () => {
  const buyer = await generateBuyerKeyPair();
  const payload = JSON.stringify({ doc: "a2V5", l2: "bDJrZXk=", note: "mở khoá" });
  const blob = await wrapPayloadForBuyer(payload, buyer.publicJwk);
  assert.ok(!blob.includes("bDJrZXk="));
  assert.equal(await unwrapPayloadForBuyer(blob, buyer.privateJwk), payload);
});

test("vault backup export/import round-trips with the passphrase and hides the plaintext", async () => {
  const vault = JSON.stringify({ keys: { "1": SECRET } });
  const backup = await exportVaultBackup(vault, "correct horse battery staple");
  const parsed = JSON.parse(backup) as Record<string, unknown>;
  assert.equal(parsed.v, 1);
  assert.equal(parsed.kdf, "PBKDF2-SHA256-310k");
  assert.ok(!backup.includes(SECRET));
  assert.equal(await importVaultBackup(backup, "correct horse battery staple"), vault);
});

test("vault backup rejects a wrong passphrase and tampered cipher", async () => {
  const backup = await exportVaultBackup('{"keys":{}}', "right-passphrase");
  await assert.rejects(importVaultBackup(backup, "wrong-passphrase"));
  const parsed = JSON.parse(backup) as { cipher: string };
  const bytes = Buffer.from(parsed.cipher, "base64");
  bytes[0] ^= 0xff;
  const tampered = JSON.stringify({ ...parsed, cipher: bytes.toString("base64") });
  await assert.rejects(importVaultBackup(tampered, "right-passphrase"));
});
