import assert from "node:assert/strict";
import { test } from "node:test";
import { REPLAY_STEPS, validateReplayEvidence, visibleBid } from "../lib/replay";

test("replay evidence fields and tx formats are valid", () => {
  assert.deepEqual(validateReplayEvidence(), []);
  assert.equal(REPLAY_STEPS.length, 8);
});

test("bid ACL perspectives: only own bid visible, seller/outsider none", () => {
  assert.equal(visibleBid("outsider", 0), null);
  assert.equal(visibleBid("seller", 1), null);
  assert.equal(visibleBid("winner", 1), "35");
  assert.equal(visibleBid("winner", 0), null);
  assert.equal(visibleBid("loser", 0), "20");
  assert.equal(visibleBid("loser", 1), null);
});
