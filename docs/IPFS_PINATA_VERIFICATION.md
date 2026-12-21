# IPFS Pinata verification — 21/12/2026

- Live `GET /api/ciphertext` → `{"configured":true,"provider":"pinata-ipfs"}`
- Wallet-signed dummy ciphertext package v3 (no key material) uploaded via
  `POST /api/ciphertext` → HTTP 200:
  - CID: `bafkreidixa4cvbfn6s2azbcggghxllw6gp5kdniooxg6orhwinahhy666m`
  - URI: `ipfs://bafkreidixa4cvbfn6s2azbcggghxllw6gp5kdniooxg6orhwinahhy666m`
  - Package SHA-256: `68b8382a84adf4b40c8446318f75aede33faa1b50e75cde744f6434073e3def3`
- Retrieval via `https://gateway.pinata.cloud/ipfs/<CID>` returned the exact
  package; SHA-256 matched. (ipfs.io/dweb.link were blocked from the test VM
  proxy, so only the Pinata gateway retrieval is claimed here.)
- Root cause of the first 500s: the pasted `PINATA_JWT` carried surrounding
  whitespace, breaking the Authorization header. The route now trims provider
  keys and returns a sanitized 502 detail instead of an unhandled 500.
