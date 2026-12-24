# IDEA MARKETPLACE — Security Transparency (V2.2)

> **Status 24/12/2026:** Current V3 = FHE-escrowed keys + ACL after cUSDC payment, seller offline. ECDH wrapped-key delivery described below is legacy V2. No independent audit/mainnet/real users yet.

This document describes what the current testnet MVP actually does, verified
against the code in this repository. It deliberately does not claim more.

## 1. Document encryption (AES-256-GCM)

- Implemented in `frontend/lib/crypto.ts` with WebCrypto.
- A fresh AES-GCM 256-bit key is generated per document
  (`crypto.subtle.generateKey`), with a random 12-byte IV
  (`crypto.getRandomValues`). Encryption is authenticated (GCM tag).
- The sealed document contains all 19 quality fields. Plaintext is never
  sent on-chain and never sent to a third-party AI service.

## 2. Key management + ciphertext storage (upgraded 19/12/2026)

- **Ciphertext package v3** (`frontend/lib/keystore.ts`): document + media
  ciphertext, IVs, salt, manifest — **no keys inside**. The upload API
  (`frontend/app/api/ciphertext/route.ts`) rejects any package containing
  key material, requires an EIP-191 wallet signature over the package
  SHA-256 + timestamp, rate-limits per wallet, and pins to **IPFS via
  Lighthouse** with a server-only `LIGHTHOUSE_API_KEY` (Pinata `PINATA_JWT` fallback).
  The on-chain `ciphertextURI` is then `ipfs://<CID>` and buyers fetch the
  package from public gateways on any machine. Without a provider key the
  package falls back to the seller's browser local vault
  (`local-vault://<contentHash>`), labelled honestly in the UI.
- **Keys** live in a separate seller keystore (localStorage namespace
  `idea-seller-keys-v1`, keyed by contentHash), never uploaded.
- **Wrapped-key delivery is live end-to-end in the frontend**: the buyer
  generates an ECDH P-256 keypair and sends the seller a key-request code;
  the seller checks the buyer's paid `accessLevel` on-chain, wraps **only
  the paid levels' keys** (ECDH + HKDF-SHA256 -> AES-256-GCM,
  `wrapPayloadForBuyer`), and publishes only the wrapped blob via
  `IdeaRegistry.publishWrappedKey`. The buyer reads `wrappedKeyOf` and
  unwraps locally. Level 1 receives no document key (the document key
  opens the full text, so it is Level 3 only; media L2/L3 keys follow
  their levels).
- **Recovery**: the whole keystore (seller keys + buyer keys + buyer ECDH
  keypair) exports as one passphrase-wrapped backup
  (PBKDF2-SHA256 310k -> AES-256-GCM) and imports on a new device.
- Honest limits: current V3 seller-offline FHE-escrowed key delivery; legacy V2 required seller-online wrapped-key delivery
  (automated threshold/KMS release is roadmap); losing device + backup
  still loses keys; a single Pinata account is a durability single point
  of failure until dual-pinning ships. We do not claim production custody.

## 3. Access control after payment

- `EscrowManager.unlockLevel` / `buyFull` record the buyer's access level in
  `IdeaRegistry.accessLevel(ideaId, buyer)` on-chain and split payment
  95% seller / 5% platform.
- Key delivery is gated on that record: the seller UI reads `accessLevel`
  before wrapping, and `publishWrappedKey` reverts unless the buyer holds
  access. The contract cannot force a seller to deliver; it makes delivery
  (and non-delivery) publicly auditable via `WrappedKeyPublished`.

## 4. Hash commitment and provenance

- `contentHash = keccak256(salt || plaintext document)` with a 32-byte
  CSPRNG salt (salt travels inside the ciphertext package and is revealed
  with the document key at Level 3); `hookHash = keccak256(hook)`.
- This proves a specific document existed at listing time, detects later
  modification, and prevents dictionary attacks on short documents. It does
  **not** prove legal ownership, copyright, or patentability.

## 5. What is public on-chain

- Creator wallet address, category, Level 1/2/full prices, timestamps,
  active/sold flags, access levels, auction seller, end time, collateral,
  reserve price (in USD cents), bidder count, bidder addresses and bid
  timing, settlement and refund transactions.
- Anyone can infer: who listed/bought/bid, when, how many bidders competed,
  and the reserve. Pseudonymity is not anonymity.

## 6. What Zama FHE protects

- Auction bid amounts are encrypted client-side as `euint64` (USD cents)
  via the Zama SDK; `ConfidentialAuction` compares bids homomorphically
  (`FHE.gt` + `FHE.select`) and only the winning bid/winner are
  public-decrypted at close. Losing bid amounts are never revealed.
- FHE does not encrypt documents, does not hide addresses/timing, and does
  not prevent screenshots or off-platform negotiation after access is sold.

## 7. Contract hardening status (v2, deployed)

- Hardening v2 is deployed (registry `0xfb96018b…`, escrow `0xcc46a1f4…`,
  auction `0x36f0fceb…`, Sourcify exact_match): `settleAuction` restricted
  to the auction contract, KMS decryption signatures verified on-chain,
  settled wei bound to the winning bid (`winningCents * weiPerCent`),
  7-day settle window with `cancelExpired` slashing winner collateral to
  the seller and refunding losers, pull-payment fallback.
- Remaining before mainnet value: external audit, threshold/KMS key
  release, dual-pin ciphertext durability, dispute court.

## 8. Wallets and login

- Social login (Privy embedded wallet): key shares are split between the
  user's device and Privy; it is not full self-custody. Large balances
  should be withdrawn to a self-custodied wallet. Email/social identity is
  not shown to other users; only a pseudonymous label and shortened address.
- External wallets (MetaMask) remain fully self-custodied.

## Hardening v2 (19/12/2026)

- **KMS-verified settlement**: `ConfidentialAuction.settle` now requires the
  Zama KMS public-decryption proof and verifies it on-chain via
  `FHE.checkSignatures(handles, abiEncodedCleartexts, decryptionProof)`.
  Revealed winner/amount cannot be forged by the caller.
- **Payment bound to winning bid**: `msg.value == winningCents * weiPerCent`
  enforced on-chain (testnet conversion 1 cent = 1e10 wei; mainnet plan is
  confidential stablecoin settlement).
- **No stuck collateral**: winner must settle within `settleWindow` (7 days)
  after close. Afterwards anyone can `cancelExpired` with the same KMS proof:
  losers refund in full, winner collateral is slashed to the seller.
- **Escrow caller restriction**: `EscrowManager.settleAuction` only accepts
  calls from the wired ConfidentialAuction contract (one-time wiring).
- **Salted commitments**: content hash is `keccak256(salt || plaintext)` with
  a 32-byte CSPRNG salt, preventing dictionary attacks on low-entropy docs.
- **Buyer-specific key wrapping**: document key wrapped per buyer with
  ECDH P-256 + HKDF + AES-256-GCM; only the ciphertext blob is published
  on-chain (`publishWrappedKey`, creator-only, paid-access buyers only).
- **Recovery**: passphrase-wrapped vault backup export/import
  (PBKDF2-SHA256 310k -> AES-256-GCM) in `frontend/lib/crypto.ts`.
- **Pull-payment fallback**: if a seller/platform push transfer is rejected,
  funds are credited to `pendingWithdrawals` instead of reverting settlement.

### Remaining limits (honest)
- Creator must still publish the wrapped key after payment; a creator who
  disappears before publishing blocks document delivery (threshold/KMS
  key-release remains roadmap, not implemented).
- Ciphertext package v3 (no keys inside) uploads to IPFS via Pinata,
  configured on production since 21/12/2026; the seller's local vault is
  only a labelled fallback if the provider is unreachable. A single pinning
  account is a durability single point of failure until dual-pinning ships.
- Settlement currency on testnet is tBNB at a fixed weiPerCent conversion,
  not a market FX rate; stablecoin settlement is roadmap.
- No automated dispute court; hash commitment proves existence/integrity,
  not legal IP ownership.

## Sealed media attachments (concept images & work files)

- Sellers may attach 1–5 concept images and up to 3 work-in-progress files
  (PDF/DOCX/XLSX/PPTX/TXT/MD/CSV/JSON/ZIP, max 1 MB each; images max 8 MB
  input, downscaled client-side to ≤1600px WebP/JPEG). Total sealed media is
  capped at ~3.2 MB in this MVP.
- Image #1 is sealed in a **Level 2 bundle**; images #2–5 and all files are
  sealed in a separate **Level 3 bundle**. Each bundle is its own
  AES-256-GCM ciphertext with its own key (`frontend/lib/attachments.ts`),
  so Level 2 access never exposes Level 3 media keys.
- Only the attachment **counts** (manifest) are stored in plaintext in the
  local vault; names, sizes and contents exist only inside the ciphertext.
- Storage, stated plainly: the v3 ciphertext package (document + sealed
  media bundles, no keys inside) is pinned to IPFS via Pinata (configured
  on production since 21/12/2026), so a buyer on another machine fetches
  the bundles by CID; the seller's browser local vault is only a labelled
  fallback if the provider is unreachable. On v3 listings the document,
  Level-2 media and Level-3 media keys are FHE-escrowed at listing and
  ACL-granted by the contract at finalize, so the seller never comes
  online to deliver keys (legacy v2 listings still use wrapped-key
  delivery). Remaining limits: the ~3.2 MB sealed-media cap and a single
  pinning account as a durability single point of failure until
  dual-pinning ships.
- Proven end-to-end on BSC testnet 23/12/2026 (team-run): V3 listing #3
  with 5 real PNG images + PDF/TXT/CSV files pinned to IPFS
  (`ipfs://bafkreigsm3qc3bghqjfbbsogi2uqmeacowsrpixmduex7g6yjlrp2viupi`);
  buyer bought Level 2 (5 cUSDC) and opened image #1 only with Level 3
  ACL-blocked, then Level 3 (25 cUSDC) and opened all 7 remaining items,
  sha256 of every decrypted attachment matching the original —
  `docs/v3-attachments-evidence.json`, rerun
  `frontend/scripts/e2e-v3-attachments.mjs`.
