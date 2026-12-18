// Client-side AES-256-GCM document encryption (WebCrypto).
// The document key never leaves the browser in plaintext in this MVP;
// ciphertext is what gets stored (URI on-chain), hash commitment is on-chain.
import { keccak256, toBytes } from "viem";

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return btoa(String.fromCharCode(...bytes));
}

export async function encryptDocument(plaintext: string) {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plaintext));
  const rawKey = await crypto.subtle.exportKey("raw", key);
  return {
    ciphertextB64: b64(ciphertext),
    ivB64: b64(iv),
    // MVP: key stays with creator; key-release to paid buyers is the
    // access-control layer (Phase 2 threshold/KMS wrapping).
    keyB64: b64(rawKey),
    contentHash: keccak256(toBytes(plaintext)),
  };
}

export async function decryptDocument(ciphertextB64: string, ivB64: string, keyB64: string) {
  const key = await crypto.subtle.importKey(
    "raw", Uint8Array.from(atob(keyB64), (c) => c.charCodeAt(0)), "AES-GCM", false, ["decrypt"],
  );
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: Uint8Array.from(atob(ivB64), (c) => c.charCodeAt(0)) },
    key,
    Uint8Array.from(atob(ciphertextB64), (c) => c.charCodeAt(0)),
  );
  return dec.decode(plain);
}

export function hookHash(hook: string) {
  return keccak256(toBytes(hook));
}
