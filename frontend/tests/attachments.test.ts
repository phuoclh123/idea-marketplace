import assert from "node:assert/strict";
import { test } from "node:test";
import { levelOfImage, parseVault, splitAttachments, storedBytes, totalStored, type Attachment } from "../lib/attachments";
import { decryptDocument, encryptDocument } from "../lib/crypto";

const att = (id: string, kind: "image" | "file", name: string): Attachment => ({
  id, kind, name, mime: kind === "image" ? "image/png" : "text/plain",
  size: 4, dataB64: Buffer.from(id.padEnd(4, ".")).toString("base64"),
});

test("split: image #1 -> L2, images #2-5 + files -> L3, manifest counts", () => {
  const images = [1, 2, 3, 4, 5].map((i) => att(`i${i}`, "image", `img${i}.png`));
  const files = [1, 2, 3].map((i) => att(`f${i}`, "file", `doc${i}.txt`));
  const s = splitAttachments(images, files);
  assert.deepEqual(s.l2.map((a) => a.id), ["i1"]);
  assert.deepEqual(s.l3.map((a) => a.id), ["i2", "i3", "i4", "i5", "f1", "f2", "f3"]);
  assert.deepEqual(s.manifest, { images: 5, files: 3 });
  assert.equal(levelOfImage(0), 2); assert.equal(levelOfImage(1), 3);
});

test("split: empty and files-only listings seal nothing at L2", () => {
  assert.deepEqual(splitAttachments([], []), { l2: [], l3: [], manifest: { images: 0, files: 0 } });
  const s = splitAttachments([], [att("f1", "file", "a.pdf")]);
  assert.equal(s.l2.length, 0); assert.equal(s.l3.length, 1);
});

test("sealed bundles round-trip and L2 key cannot open L3 bundle", async () => {
  const images = [att("i1", "image", "a.png"), att("i2", "image", "b.png")];
  const s = splitAttachments(images, [att("f1", "file", "c.txt")]);
  const l2 = await encryptDocument(JSON.stringify(s.l2));
  const l3 = await encryptDocument(JSON.stringify(s.l3));
  assert.deepEqual(JSON.parse(await decryptDocument(l2.ciphertextB64, l2.ivB64, l2.keyB64)).map((a: Attachment) => a.id), ["i1"]);
  assert.deepEqual(JSON.parse(await decryptDocument(l3.ciphertextB64, l3.ivB64, l3.keyB64)).map((a: Attachment) => a.id), ["i2", "f1"]);
  await assert.rejects(decryptDocument(l3.ciphertextB64, l3.ivB64, l2.keyB64));
});

test("storedBytes/totalStored and legacy vault parsing", () => {
  const a = att("i1", "image", "a.png");
  assert.equal(storedBytes(a), 4);
  assert.equal(totalStored([a, a]), 8);
  assert.equal(parseVault(null), null);
  assert.equal(parseVault("not json"), null);
  assert.equal(parseVault(JSON.stringify({ v: 3 })) , null);
  assert.ok(parseVault(JSON.stringify({ v: 2, doc: {}, media: { manifest: { images: 1, files: 0 }, l2: null, l3: null } })));
});
