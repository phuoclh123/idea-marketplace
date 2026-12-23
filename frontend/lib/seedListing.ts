/** Seed/scale listings were created only to prove registry scale. Their
 * test:// or demo:// URI has no ciphertext package or seller keys, so they
 * must never be sold or presented as awaiting key delivery. */
export function isSeedListing(uri: string | undefined | null): boolean {
  return Boolean(uri && /^(test|demo):\/\//i.test(uri.trim()));
}
