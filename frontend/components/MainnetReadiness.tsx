"use client";
import { useLang } from "@/lib/i18n";

/** Mainnet readiness (V2.7): measured gas from the auction #100 evidence run
 *  projected to BSC mainnet scenarios + roadmap. Numbers are receipts, not
 *  estimates; USD = gas × gasPrice × $451/BNB (20 Dec 2026). */
const ROWS: { key: string; gas: number; note: string; bold?: boolean }[] = [
  { key: "mainnet.rowList", gas: 243294, note: "mainnet.noteNone" },
  { key: "mainnet.rowCreate", gas: 281286, note: "mainnet.noteNone" },
  { key: "mainnet.rowBid", gas: 489542, note: "mainnet.noteBid" },
  { key: "mainnet.rowClose", gas: 138719, note: "mainnet.noteClose" },
  { key: "mainnet.rowSettle", gas: 472205, note: "mainnet.noteSettle" },
  { key: "mainnet.rowRefund", gas: 32922, note: "mainnet.noteNone" },
  { key: "mainnet.rowTotal", gas: 2717984, note: "mainnet.noteNone", bold: true },
];
const usd = (gas: number, gwei: number) => `$${(gas * gwei * 451 / 1e9).toFixed(gas * gwei * 451 / 1e9 < 0.1 ? 3 : 2)}`;

export default function MainnetReadiness() {
  const { t } = useLang();
  return (
    <div>
      <h2 className="text-base font-extrabold text-white">{t("mainnet.title")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">{t("mainnet.sub")}</p>
      <div className="mt-4 sm:overflow-x-auto">
        <table className="w-full text-left text-sm sm:min-w-[640px]">
          <thead>
            <tr className="border-b border-[#273247] text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3 font-semibold">{t("mainnet.colStep")}</th>
              <th className="py-2 pr-3 font-semibold">{t("mainnet.colGas")}</th>
              <th className="py-2 pr-3 font-semibold">0.05 gwei</th>
              <th className="py-2 pr-3 font-semibold">1 gwei</th>
              <th className="py-2 pr-3 font-semibold">3 gwei</th>
              <th className="py-2 font-semibold">{t("mainnet.colNote")}</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.key} className={`border-b border-[#1B2435] ${r.bold ? "font-bold text-white" : "text-slate-300"}`}>
                <td className="py-2 pr-3">{t(r.key)}</td>
                <td className="py-2 pr-3 font-mono text-[13px]">{r.gas.toLocaleString("en-US")}</td>
                <td className="py-2 pr-3 font-mono text-[13px]">{usd(r.gas, 0.05)}</td>
                <td className="py-2 pr-3 font-mono text-[13px]">{usd(r.gas, 1)}</td>
                <td className="py-2 pr-3 font-mono text-[13px]">{usd(r.gas, 3)}</td>
                <td className="py-2 text-[13px] text-slate-400">{t(r.note)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-slate-400">{t("mainnet.hcu")}</p>
      <h3 className="mt-5 text-sm font-extrabold text-white">{t("mainnet.roadTitle")}</h3>
      <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-slate-400">
        {["mainnet.r1", "mainnet.r2", "mainnet.r3", "mainnet.r4", "mainnet.r5", "mainnet.r6"].map((k) => (
          <li key={k}>{t(k)}</li>
        ))}
      </ul>
    </div>
  );
}
