"use client";
// T3: before sending, show every signature the flow will need and mark
// the running/done ones, so a cancelled signature can be resumed without
// repeating completed steps (balances are re-read on retry).
import { useLang } from "@/lib/i18n";
import type { SignStep } from "@/lib/cusdcFunding";

export default function SignSteps({ steps }: { steps: SignStep[] }) {
  const { t } = useLang();
  if (!steps.length) return null;
  return (
    <div className="mt-4 rounded-2xl border border-[#344158] bg-[#111827] px-4 py-3" role="status">
      <p className="text-sm font-semibold text-white">{t("fund.stepsTitle")}</p>
      <ol className="mt-2 space-y-1.5 text-sm">
        {steps.map((s, i) => (
          <li key={`${s.key}-${i}`} className={
            s.status === "done" ? "text-emerald-300" :
            s.status === "running" ? "font-semibold text-[#B7A6FF]" : "text-[#A5B1C2]"}>
            {s.status === "done" ? "✓ " : s.status === "running" ? "… " : `${i + 1}. `}
            {t(s.key)}
          </li>
        ))}
      </ol>
    </div>
  );
}
