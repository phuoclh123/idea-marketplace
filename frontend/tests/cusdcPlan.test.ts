import assert from "node:assert/strict";
import { test } from "node:test";
import { planFunding } from "../lib/cusdcPlan";

test("T3: balance covers need -> no mint/approve/wrap, operator only if missing", () => {
  const p = planFunding({ need: 5_000_000n, cusdcBalance: 9_000_000n, usdcBalance: 0n, allowance: 0n, isOperator: true });
  assert.deepEqual([p.shortfall, p.mint, p.approve, p.wrap], [0n, 0n, 0n, 0n]);
  assert.deepEqual(p.steps, []);
  const q = planFunding({ need: 5_000_000n, cusdcBalance: 9_000_000n, usdcBalance: 0n, allowance: 0n, isOperator: false });
  assert.deepEqual(q.steps, ["fund.stepOperator"]);
});

test("T3: only the shortfall is minted/wrapped, never a flat 100", () => {
  const p = planFunding({ need: 5_000_000n, cusdcBalance: 3_000_000n, usdcBalance: 1_000_000n, allowance: 0n, isOperator: true });
  assert.equal(p.shortfall, 2_000_000n);
  assert.equal(p.mint, 1_000_000n); // 2 shortfall - 1 already held
  assert.equal(p.approve, 2_000_000n);
  assert.equal(p.wrap, 2_000_000n);
  assert.deepEqual(p.steps, ["fund.stepMint", "fund.stepApprove", "fund.stepWrap"]);
});

test("T3: existing USDC + allowance skip mint and approve", () => {
  const p = planFunding({ need: 5_000_000n, cusdcBalance: 0n, usdcBalance: 50_000_000n, allowance: 50_000_000n, isOperator: true });
  assert.deepEqual([p.mint, p.approve, p.wrap], [0n, 0n, 5_000_000n]);
  assert.deepEqual(p.steps, ["fund.stepWrap"]);
});
