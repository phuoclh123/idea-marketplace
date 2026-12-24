# Relayer stuck diagnosis — 24 Dec 2026 (23:00 VN)

Symptom: `decryptPublicValues` → 503 `readiness_check_timed_out`
"Ciphertext not ready for decryption on the gateway chain" for every
escrow opened 24/12 (escrows 5, 6, 8), blocking finalizeUnlock.

## Verdict: Zama side, not our code, not BSC

Probe: `frontend/scripts/probe-cause.mjs`, run 24/12 ~23:00 VN.

| Check | Result | Meaning |
|---|---|---|
| BSC testnet RPC (2 endpoints) | block 150,371,430 advancing | BSC chain healthy |
| ACL `isAllowedForDecryption(handle)` on BSC, escrows 2/3/5/6/8 | all `true` | Contract called `makePubliclyDecryptable` correctly; host-chain state complete |
| Decrypt escrow 2 handle (created/finalized 23/12) | OK in 3.7s, clear=true | Relayer API + KMS up; old ciphertexts decrypt fine |
| Decrypt escrow 8 handle (created 24/12 22:41 VN) | 503 after 91s, 42 retries | New ciphertext never reached gateway chain 10901 |
| Fresh `sdk.encrypt` via relayer | OK in 22s | Input verification path healthy |
| SDK preset | official `bscTestnet`, relayer `https://relayer.testnet.zama.org`, gatewayChainId 10901 | Config correct; same config completed full E2E 23/12 |

Conclusion: Zama's coprocessor ingestion for the BSC testnet host chain
stopped propagating new ciphertexts to the gateway chain sometime on
24/12. Handles created 23/12 decrypt; handles created 24/12 do not,
even after 3+ hours. status.zama.org showed no new incident at check
time. Nothing in our contract/frontend can force propagation.

## Our-side gap found and fixed (UX resilience)

When the relayer stalls after `openUnlock`, the buyer was stuck:
escrow pending on-chain, re-buying reverts `PendingExists`, and the UI
had no resume/refund path. Fixed in `components/V3Panel.tsx` +
`lib/contracts.ts` + locales (4 languages):

- Panel reads `pendingEscrowOf` on load and shows the paid escrow
  waiting on the relayer, with deadline.
- "Continue finalizing" retries KMS reveal + `finalizeUnlock`.
- "Refund in full" calls `refundOnRevealTimeout` after the deadline.
- Buy button for the pending level is disabled while pending.
- `lib/fhe.ts` already retries 503 readiness with backoff (12 attempts).

QA: `tsc --noEmit` PASS, frontend tests 45/45 PASS. Not yet deployed
to Vercel (needs GitHub push approval).

## Recovery

When Zama propagation resumes: `node scripts/resume-judge-all.mjs`
completes the 3 judge deals + auction. Escrow funds are never lost:
past the reveal deadline they refund in full on-chain.
