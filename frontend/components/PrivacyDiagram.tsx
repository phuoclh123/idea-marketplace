"use client";
import { useLang } from "@/lib/i18n";

/** Who-sees-what diagram (V2.3): four data classes with their real
 *  protection and reveal moment. Used on Home (below the existing privacy
 *  cards) and Trust. Pure presentation — no data fetching. */
const ROWS = [
  ["PUBLIC", "privacy.rowPublicData", "privacy.rowPublicWho", "privacy.rowPublicWhen", "#A5B1C2"],
  ["AES-256-GCM", "privacy.rowDocData", "privacy.rowDocWho", "privacy.rowDocWhen", "#22D3EE"],
  ["ZAMA FHE", "privacy.rowBidData", "privacy.rowBidWho", "privacy.rowBidWhen", "#B7A6FF"],
  ["ECDH", "privacy.rowKeyData", "privacy.rowKeyWho", "privacy.rowKeyWhen", "#34D399"],
] as const;

export default function PrivacyDiagram({ compact = false, hideHeading = false }: { compact?: boolean; hideHeading?: boolean }) {
  const { t } = useLang();
  return (
    <div className={compact ? "" : "mt-6"}>
      {!hideHeading && (
        <>
          <h3 className="text-lg font-semibold text-white">{t("privacy.archTitle")}</h3>
          <p className="mt-1 max-w-3xl text-sm text-[#A5B1C2]">{t("privacy.archSub")}</p>
        </>
      )}
      <div className={`${hideHeading ? "mt-0" : "mt-4"} overflow-x-auto rounded-2xl border border-[#273247]`}>
        <table className="w-full min-w-[640px] border-collapse bg-[#141B2B] text-left text-sm">
          <thead>
            <tr className="border-b border-[#273247] text-[11px] font-semibold uppercase tracking-wider text-[#7E8CA3]">
              <th className="px-4 py-3">{t("privacy.colMethod")}</th>
              <th className="px-4 py-3">{t("privacy.colData")}</th>
              <th className="px-4 py-3">{t("privacy.colWho")}</th>
              <th className="px-4 py-3">{t("privacy.colWhen")}</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([method, data, who, when, tone]) => (
              <tr key={data} className="border-b border-[#1E293B] last:border-0 align-top">
                <td className="px-4 py-3.5"><span className="inline-block whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[11px] font-bold" style={{ color: tone, borderColor: tone + "66", background: tone + "14" }}>{method}</span></td>
                <td className="px-4 py-3.5 text-[#D6DEE9]">{t(data)}</td>
                <td className="px-4 py-3.5 font-medium text-white">{t(who)}</td>
                <td className="px-4 py-3.5 text-[#A5B1C2]">{t(when)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
