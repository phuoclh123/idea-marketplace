// Pure shortfall planning (T3), unit-tested without browser deps.
export type FundingPlan = {
  shortfall: bigint;
  mint: bigint;
  approve: bigint;
  wrap: bigint;
  operator: boolean;
  steps: string[];
};

export function planFunding(args: {
  need: bigint;
  cusdcBalance: bigint;
  usdcBalance: bigint;
  allowance: bigint;
  isOperator: boolean;
}): FundingPlan {
  const shortfall = args.need > args.cusdcBalance ? args.need - args.cusdcBalance : 0n;
  const mint = shortfall > args.usdcBalance ? shortfall - args.usdcBalance : 0n;
  const approve = args.allowance < shortfall ? shortfall : 0n;
  const steps: string[] = [];
  if (mint > 0n) steps.push("fund.stepMint");
  if (approve > 0n) steps.push("fund.stepApprove");
  if (shortfall > 0n) steps.push("fund.stepWrap");
  if (!args.isOperator) steps.push("fund.stepOperator");
  return { shortfall, mint, approve, wrap: shortfall, operator: !args.isOperator, steps };
}

