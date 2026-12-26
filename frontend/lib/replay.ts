// No-wallet replay data: single source = copy of
// docs/v3-auction-t6t7-evidence.json (team-run BSC testnet, 25/12/2026).
// No tx hash, address or amount is hand-typed here.
import ev from "./replayEvidence.json";

export type ReplayView = "outsider" | "seller" | "winner" | "loser";

export const REPLAY = ev;
export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** Bid value visible to a perspective, per contract ACL:
 *  FHE.allow(bid, bidder) — only the bidder who placed it.
 *  Seller gets NO bid ACL; outsiders get none. Values come from the
 *  evidence file's team-disclosed amounts. */
export function visibleBid(view: ReplayView, bidderIdx: number): string | null {
  if (view === "winner" && bidderIdx === ev.winnerIndex) return ev.bidsCusdcDisclosedByTeam[bidderIdx];
  if (view === "loser" && bidderIdx === 0) return ev.bidsCusdcDisclosedByTeam[0];
  return null;
}

export const REPLAY_STEPS = [
  { titleKey: "replay.s1t", bodyKey: "replay.s1b", actorKey: "replay.aSeller", txs: ["createAuction"] },
  { titleKey: "replay.s2t", bodyKey: "replay.s2b", actorKey: "replay.aBidders", txs: ["placeBid1", "placeBid2", "placeBid3"] },
  { titleKey: "replay.s3t", bodyKey: "replay.s3b", actorKey: "replay.aAnyone", txs: ["closeAuction"] },
  { titleKey: "replay.s4t", bodyKey: "replay.s4b", actorKey: "replay.aContract", txs: ["revealClose"] },
  { titleKey: "replay.s5t", bodyKey: "replay.s5b", actorKey: "replay.aWinner", txs: ["settle"] },
  { titleKey: "replay.s6t", bodyKey: "replay.s6b", actorKey: "replay.aContract", txs: ["finalizeSettlement"] },
  { titleKey: "replay.s7t", bodyKey: "replay.s7b", actorKey: "replay.aWinner", txs: [] as string[] },
  { titleKey: "replay.s8t", bodyKey: "replay.s8b", actorKey: "replay.aBidders", txs: ["refundCollateral1", "refundCollateral2", "refundCollateral3"] },
] as const;

export function validateReplayEvidence(e: typeof ev = ev): string[] {
  const errs: string[] = [];
  const addr = /^0x[0-9a-fA-F]{40}$/, hash = /^0x[0-9a-fA-F]{64}$/;
  if (!addr.test(e.auctionV3)) errs.push("auctionV3");
  if (!addr.test(e.seller) || !addr.test(e.winner)) errs.push("seller/winner");
  if (e.bidders.length !== 3 || e.bidders.some((b) => !addr.test(b))) errs.push("bidders");
  for (const s of REPLAY_STEPS) for (const k of s.txs) {
    const h = (e.txs as Record<string, string>)[k];
    if (!h || !hash.test(h)) errs.push(`tx:${k}`);
  }
  if (e.bidsCusdcDisclosedByTeam.length !== 3) errs.push("bids");
  if (e.winningAmountRevealedOnChain !== false) errs.push("winningAmountRevealedOnChain");
  return errs;
}
