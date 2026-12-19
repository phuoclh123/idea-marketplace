// Client-side document security (WebCrypto).
// - AES-256-GCM document encryption, random 96-bit IV.
// - Salted hash commitment: keccak256(salt || plaintext), 32-byte CSPRNG
//   salt, so low-entropy documents cannot be dictionary-attacked from the
//   on-chain commitment. Salt is revealed together with the document.
// - Buyer-specific key wrapping: ECDH P-256 -> HKDF -> AES-256-GCM wraps the
//   document key for one buyer; only the ciphertext blob goes on-chain
//   (IdeaRegistry.publishWrappedKey). Plaintext keys never leave the browser.
// - Recovery export: vault JSON wrapped with a passphrase (PBKDF2-SHA256
//   310k iterations -> AES-256-GCM) so creators can back up / move devices.
import { keccak256 } from "viem";

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(s: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(atob(s).length));
  const bin = atob(s);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function saltedCommitment(plaintext: string, salt: Uint8Array): `0x${string}` {
  const body = enc.encode(plaintext);
  const buf = new Uint8Array(salt.length + body.length);
  buf.set(salt); buf.set(body, salt.length);
  return keccak256(buf);
}

export async function encryptDocument(plaintext: string) {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plaintext));
  const rawKey = await crypto.subtle.exportKey("raw", key);
  return {
    ciphertextB64: b64(ciphertext),
    ivB64: b64(iv),
    keyB64: b64(rawKey),
    saltB64: b64(salt),
    contentHash: saltedCommitment(plaintext, salt),
  };
}

export function verifyCommitment(plaintext: string, saltB64: string, contentHash: string): boolean {
  return saltedCommitment(plaintext, unb64(saltB64)).toLowerCase() === contentHash.toLowerCase();
}

export async function decryptDocument(ciphertextB64: string, ivB64: string, keyB64: string) {
  const key = await crypto.subtle.importKey("raw", unb64(keyB64), "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(ivB64) }, key, unb64(ciphertextB64));
  return dec.decode(plain);
}

export function hookHash(hook: string) {
  return keccak256(enc.encode(hook));
}

// --- Buyer-specific key wrapping (ECDH P-256 + HKDF + AES-256-GCM) ---
export async function generateBuyerKeyPair() {
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey", "deriveBits"]);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  return { publicJwk, privateJwk };
}

async function deriveWrapKey(privateKey: CryptoKey, publicKey: CryptoKey): Promise<CryptoKey> {
  const bits = await crypto.subtle.deriveBits({ name: "ECDH", public: publicKey }, privateKey, 256);
  const hkdf = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey", "deriveBits"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: enc.encode("idea-marketplace-key-wrap-v1"), info: enc.encode("document-key") },
    hkdf, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}

export async function wrapKeyForBuyer(documentKeyB64: string, buyerPublicJwk: JsonWebKey): Promise<string> {
  const ephemeral = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey", "deriveBits"]);
  const buyerPublic = await crypto.subtle.importKey("jwk", buyerPublicJwk, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const wrapKey = await deriveWrapKey(ephemeral.privateKey, buyerPublic);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrapped = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, wrapKey, unb64(documentKeyB64));
  const ephemeralPublicJwk = await crypto.subtle.exportKey("jwk", ephemeral.publicKey);
  return b64(enc.encode(JSON.stringify({ v: 1, epk: ephemeralPublicJwk, iv: b64(iv), wrapped: b64(wrapped) })));
}

export async function unwrapKeyForBuyer(blobB64: string, buyerPrivateJwk: JsonWebKey): Promise<string> {
  const blob = JSON.parse(dec.decode(unb64(blobB64)));
  const buyerPrivate = await crypto.subtle.importKey("jwk", buyerPrivateJwk, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveKey", "deriveBits"]);
  const ephemeralPublic = await crypto.subtle.importKey("jwk", blob.epk, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const wrapKey = await deriveWrapKey(buyerPrivate, ephemeralPublic);
  const raw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(blob.iv) }, wrapKey, unb64(blob.wrapped));
  return b64(raw);
}

/** Wrap an arbitrary JSON payload (the per-level key bundle a buyer paid
 *  for: {doc?, l2?, l3?} base64 keys) to one buyer's ECDH public key.
 *  Only the returned ciphertext blob is published on-chain. */
export async function wrapPayloadForBuyer(payloadJson: string, buyerPublicJwk: JsonWebKey): Promise<string> {
  const ephemeral = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey", "deriveBits"]);
  const buyerPublic = await crypto.subtle.importKey("jwk", buyerPublicJwk, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const wrapKey = await deriveWrapKey(ephemeral.privateKey, buyerPublic);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrapped = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, wrapKey, enc.encode(payloadJson));
  const ephemeralPublicJwk = await crypto.subtle.exportKey("jwk", ephemeral.publicKey);
  return b64(enc.encode(JSON.stringify({ v: 2, epk: ephemeralPublicJwk, iv: b64(iv), wrapped: b64(wrapped) })));
}

export async function unwrapPayloadForBuyer(blobB64: string, buyerPrivateJwk: JsonWebKey): Promise<string> {
  const blob = JSON.parse(dec.decode(unb64(blobB64)));
  const buyerPrivate = await crypto.subtle.importKey("jwk", buyerPrivateJwk, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveKey", "deriveBits"]);
  const ephemeralPublic = await crypto.subtle.importKey("jwk", blob.epk, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const wrapKey = await deriveWrapKey(buyerPrivate, ephemeralPublic);
  const raw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(blob.iv) }, wrapKey, unb64(blob.wrapped));
  return dec.decode(raw);
}

// --- Recovery export/import (passphrase-wrapped vault backup) ---
async function passphraseKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey", "deriveBits"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 310_000 },
    material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}

export async function exportVaultBackup(vaultJson: string, passphrase: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await passphraseKey(passphrase, salt);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(vaultJson));
  return JSON.stringify({ v: 1, kdf: "PBKDF2-SHA256-310k", salt: b64(salt), iv: b64(iv), cipher: b64(cipher) });
}

export async function importVaultBackup(backupJson: string, passphrase: string): Promise<string> {
  const backup = JSON.parse(backupJson);
  const key = await passphraseKey(passphrase, unb64(backup.salt));
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(backup.iv) }, key, unb64(backup.cipher));
  return dec.decode(plain);
}
