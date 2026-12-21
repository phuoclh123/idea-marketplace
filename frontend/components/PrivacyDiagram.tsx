"use client";
import { useLang } from "@/lib/i18n";

/** Who-sees-what diagram (V2.3): four data classes with their real
 *  protection and reveal moment. Used on Home (below the existing privacy
 *  cards) and Trust. Pure presentation — no data fetching. */
const ROWS = [
  ["PUBLIC", "privacy.rowPublicData", "privacy.rowPublicWho", "privacy.rowPublicWhen", "#A5B1C2"],
  ["AES-256-GCM", "privacy.rowDocData", "privacy.rowDocWho", "privacy.rowDocWhen", "#B8AEFF"],
  ["ZAMA FHE", "privacy.rowBidData", "privacy.rowBidWho", "privacy.rowBidWhen", "#B7A6FF"],
  ["ECDH", "privacy.rowKeyData", "privacy.rowKeyWho", "privacy.rowKeyWhen", "#2DD4A7"],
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
      <div className={`${hideHeading ? "mt-0" : "mt-4"} grid gap-2.5 sm:hidden`}>
        {ROWS.map(([method, data, who, when, tone]) => (
          <div key={`m-${data}`} className="rounded-2xl border border-[#273247] bg-[#141B2B] p-4">
            <span className="inline-block rounded-full border px-2.5 py-1 font-mono text-[12.5px] font-bold" style={{ color: tone, borderColor: tone + "66", background: tone + "14" }}>{method}</span>
            <p className="mt-2.5 text-sm leading-relaxed text-[#D6DEE9]">{t(data)}</p>
            <p className="mt-1.5 text-sm font-semibold text-white">{t(who)}</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-[#A5B1C2]">{t(when)}</p>
          </div>
        ))}
      </div>
      <div className={`${hideHeading ? "mt-0" : "mt-4"} hidden overflow-x-auto rounded-2xl border border-[#273247] sm:block`}>
        <table className="w-full min-w-[640px] border-collapse bg-[#141B2B] text-left text-sm">
          <thead>
            <tr className="border-b border-[#273247] text-[12.5px] font-semibold uppercase tracking-wider text-[#7E8CA3]">
              <th className="px-4 py-3">{t("privacy.colMethod")}</th>
              <th className="px-4 py-3">{t("privacy.colData")}</th>
              <th className="px-4 py-3">{t("privacy.colWho")}</th>
              <th className="px-4 py-3">{t("privacy.colWhen")}</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([method, data, who, when, tone]) => (
              <tr key={data} className="border-b border-[#1E293B] last:border-0 align-top">
                <td className="px-4 py-3.5"><span className="inline-block whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[12.5px] font-bold" style={{ color: tone, borderColor: tone + "66", background: tone + "14" }}>{method}</span></td>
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
