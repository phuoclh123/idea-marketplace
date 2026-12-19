# IDEA MARKETPLACE — Security Transparency (V2.2)

This document describes what the current testnet MVP actually does, verified
against the code in this repository. It deliberately does not claim more.

## 1. Document encryption (AES-256-GCM)

- Implemented in `frontend/lib/crypto.ts` with WebCrypto.
- A fresh AES-GCM 256-bit key is generated per document
  (`crypto.subtle.generateKey`), with a random 12-byte IV
  (`crypto.getRandomValues`). Encryption is authenticated (GCM tag).
- The sealed document contains all 19 quality fields. Plaintext is never
  sent on-chain and never sent to a third-party AI service.

## 2. Key management — current MVP limits (read this)

- The raw document key is exported and stored **in the creator's browser
  local vault** together with the ciphertext reference
  (`local-vault://<contentHash>` URI is what goes on-chain).
- There is **no server-side KMS, no threshold key release, and no key
  wrapping** in the current MVP. Key wrapping (encrypting the document key
  to each authorized buyer's public key) and threshold/KMS release are
  roadmap items, clearly labelled as such in the UI Trust page.
- Consequence: if the creator clears browser storage or loses the device,
  the document key is **unrecoverable** and the sealed document cannot be
  decrypted by anyone, including the platform. There is no recovery path in
  the MVP. Production must move ciphertext to durable storage (IPFS/object
  storage) and keys to wrapped/threshold custody before real funds.

## 3. Access control after payment

- `EscrowManager.unlockLevel` / `buyFull` record the buyer's access level in
  `IdeaRegistry.accessLevel(ideaId, buyer)` on-chain and split payment
  95% seller / 5% platform.
- The on-chain record proves payment and access level. In the MVP the
  actual key handover to the buyer is not automated end-to-end (see §2);
  the access record is the authorization source a production key-release
  service would check before unwrapping a key.

## 4. Hash commitment and provenance

- `contentHash = keccak256(plaintext document)` and
  `hookHash = keccak256(hook)` are stored on-chain at listing time.
- This proves a specific document existed at listing time and detects later
  modification. It does **not** prove legal ownership, copyright, or
  patentability. No salt is used yet: a short/guessable document could in
  principle be brute-force matched against its hash. Salted commitments are
  on the roadmap.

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

## 7. Known contract hardening items (not yet redeployed)

- `settleAuction` caller is not restricted; collateral can stay locked if
  the winner never settles; the settled wei amount is not cryptographically
  bound to the decrypted winning bid; KMS decryption signatures are not yet
  verified on-chain. These are documented in `docs/AUDIT_V2.md` and must be
  fixed before mainnet value.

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
- Ciphertext storage is still a local-vault reference in the MVP; production
  needs IPFS/object storage with availability guarantees.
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
- Storage limit, stated plainly: ciphertext bundles live in the seller's
  browser local vault (`local-vault://…`), same MVP custody as the document
  (§2). A buyer on another browser cannot fetch the bundles yet; production
  requires durable ciphertext storage (IPFS/object storage) plus wrapped-key
  delivery checked against the on-chain access record before real funds.
