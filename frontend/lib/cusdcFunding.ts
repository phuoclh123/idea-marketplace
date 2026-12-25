// T3: fund only the cUSDC shortfall. The encrypted cUSDC balance is
// user-decrypted first; mint/approve/wrap happen only for the missing
// amount, and are skipped entirely when the balance already covers the
// need. Re-running after a cancelled signature re-reads balances, so
// completed steps are never repeated.
import { CUSDC_ADDRESS, USDC_MOCK_ADDRESS, cusdcAbi, usdcMockAbi } from "./contracts";
import { userDecryptHandles } from "./fhe";

export { planFunding, type FundingPlan } from "./cusdcPlan";
import { planFunding, type FundingPlan } from "./cusdcPlan";

export type SignStep = { key: string; status: "pending" | "running" | "done" | "skipped" };

type ReadClient = {
  readContract: (args: never) => Promise<never>;
};

/** Read + user-decrypt the caller's confidential cUSDC balance. */
export async function readCusdcBalance(
  publicClient: ReadClient,
  address: `0x${string}`,
): Promise<bigint> {
  const handle = (await publicClient.readContract({
    address: CUSDC_ADDRESS, abi: cusdcAbi, functionName: "confidentialBalanceOf", args: [address],
  } as never)) as unknown as `0x${string}`;
  if (!handle || /^0x0+$/.test(handle)) return 0n;
  const [balance] = await userDecryptHandles([handle], CUSDC_ADDRESS, address);
  return balance;
}

export async function fundCusdcShortfall(args: {
  publicClient: ReadClient;
  address: `0x${string}`;
  operator: `0x${string}`;
  need: bigint;
  write: (req: never, address: `0x${string}`) => Promise<`0x${string}`>;
  waitReceipt: (hash: `0x${string}`) => Promise<unknown>;
  onSteps: (steps: SignStep[]) => void;
  extraSteps?: string[];
}): Promise<FundingPlan> {
  const { publicClient, address, operator, need, write, waitReceipt, onSteps } = args;
  const cusdcBalance = await readCusdcBalance(publicClient, address);
  const [usdcBalance, allowance, isOperator] = await Promise.all([
    publicClient.readContract({ address: USDC_MOCK_ADDRESS, abi: usdcMockAbi, functionName: "balanceOf", args: [address] } as never) as Promise<bigint>,
    publicClient.readContract({ address: USDC_MOCK_ADDRESS, abi: usdcMockAbi, functionName: "allowance", args: [address, CUSDC_ADDRESS] } as never) as Promise<bigint>,
    (publicClient.readContract({ address: CUSDC_ADDRESS, abi: cusdcAbi, functionName: "isOperator", args: [address, operator] } as never) as Promise<boolean>).catch(() => false),
  ]);
  const plan = planFunding({ need, cusdcBalance, usdcBalance, allowance, isOperator });
  const steps: SignStep[] = [...plan.steps, ...(args.extraSteps ?? [])]
    .map((key) => ({ key, status: "pending" as const }));
  onSteps(steps);
  const run = async (key: string, fn: () => Promise<unknown>) => {
    const i = steps.findIndex((s) => s.key === key);
    if (i >= 0) { steps[i] = { key, status: "running" }; onSteps([...steps]); }
    await fn();
    if (i >= 0) { steps[i] = { key, status: "done" }; onSteps([...steps]); }
  };
  if (plan.mint > 0n) await run("fund.stepMint", async () =>
    waitReceipt(await write({ address: USDC_MOCK_ADDRESS, abi: usdcMockAbi, functionName: "mint", args: [address, plan.mint] } as never, address)));
  if (plan.approve > 0n) await run("fund.stepApprove", async () =>
    waitReceipt(await write({ address: USDC_MOCK_ADDRESS, abi: usdcMockAbi, functionName: "approve", args: [CUSDC_ADDRESS, plan.approve] } as never, address)));
  if (plan.wrap > 0n) await run("fund.stepWrap", async () =>
    waitReceipt(await write({ address: CUSDC_ADDRESS, abi: cusdcAbi, functionName: "wrap", args: [address, plan.wrap] } as never, address)));
  if (plan.operator) await run("fund.stepOperator", async () => {
    const until = Math.floor(Date.now() / 1000) + 7200;
    await waitReceipt(await write({ address: CUSDC_ADDRESS, abi: cusdcAbi, functionName: "setOperator", args: [operator, until] } as never, address));
  });
  return plan;
}

/** Mark a caller-owned step (e.g. the bid itself) running/done. */
export function markStep(steps: SignStep[], key: string, status: SignStep["status"]): SignStep[] {
  return steps.map((s) => (s.key === key ? { ...s, status } : s));
}
