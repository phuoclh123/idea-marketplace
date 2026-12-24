"use client";
import Link from "next/link";
import { useLang } from "@/lib/i18n";

/** Slim "Why there are customers" block under the hero (approved mock
 *  20/12/2026): idea owners who cannot execute, idea hunters who buy,
 *  pseudonymous reputation loop, one-line live proof strip. */
export default function WhyCustomers({
  ideas,
  auctions,
  statsError = false,
  onRetryStats,
}: {
  ideas?: number | null;
  auctions?: number | null;
  statsError?: boolean;
  onRetryStats?: () => void;
} = {}) {
  const { t } = useLang();
  const cols = [
    {
      num: "01", c: "#22D3EE", cb: "rgba(34,211,238,.4)", cbg: "rgba(34,211,238,.10)", glow: "rgba(34,211,238,.16)",
      title: "home.whyCustCol1Title", leadPre: "home.whyCustCol1LeadPre", leadBold: "home.whyCustCol1LeadBold", leadPost: "home.whyCustCol1LeadPost",
      metaPre: "home.whyCustCol1MetaPre", metaBold1: "home.whyCustCol1MetaBold1", metaMid: "home.whyCustCol1MetaMid", metaBold2: "home.whyCustCol1MetaBold2",
      cta: "home.whyCustCol1Cta", href: "/submit",
      icon: <><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-4 10.5c.8.7 1 1.5 1 2.5h6c0-1 .2-1.8 1-2.5A6 6 0 0 0 12 3z" /></>,
    },
    {
      num: "02", c: "#B7A6FF", cb: "rgba(124,92,255,.45)", cbg: "rgba(124,92,255,.12)", glow: "rgba(124,92,255,.20)",
      title: "home.whyCustCol2Title", leadPre: "home.whyCustCol2LeadPre", leadBold: "home.whyCustCol2LeadBold", leadPost: "home.whyCustCol2LeadPost",
      metaPre: "home.whyCustCol2MetaPre", metaBold1: "home.whyCustCol2MetaBold1", metaMid: "home.whyCustCol2MetaMid", metaBold2: "home.whyCustCol2MetaBold2",
      cta: "home.whyCustCol2Cta", href: "/hunter",
      icon: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></>,
    },
    {
      num: "03", c: "#EABF62", cb: "rgba(234,191,98,.4)", cbg: "rgba(234,191,98,.10)", glow: "rgba(234,191,98,.16)",
      title: "home.whyCustCol3Title", leadPre: "home.whyCustCol3LeadPre", leadBold: "home.whyCustCol3LeadBold", leadPost: "home.whyCustCol3LeadPost",
      metaPre: "", metaBold1: "", metaMid: "", metaBold2: "",
      cta: "home.whyCustCol3Cta", href: "/explore",
      icon: <><path d="M21 12a9 9 0 1 1-2.6-6.4" /><path d="M21 3v6h-6" /></>,
    },
  ] as const;
  return (
    <section aria-label={t("home.whyCustEyebrow")}>
      <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:gap-7">
        <div className="min-w-0 shrink-0">
          <p className="text-[12.5px] font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("home.whyCustEyebrow")}</p>
          <h2 className="mt-1 text-[22px] font-semibold tracking-tight text-white">{t("home.whyCustTitle")}</h2>
        </div>
        <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-[#A5B1C2] lg:pb-0.5">
          {t("home.whyCustSubPre")}<b className="font-semibold text-white">{t("home.whyCustSubBold")}</b>{t("home.whyCustSubPost")}
        </p>
      </div>
      <div className="mt-3.5 grid gap-3.5 md:grid-cols-3">
        {cols.map((col) => (
          <div key={col.num} className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#273247] bg-[#141B2B] px-[18px] pb-3.5 pt-4">
            <span aria-hidden className="absolute inset-x-0 top-0 h-[3px]" style={{ background: col.c }} />
            <span aria-hidden className="pointer-events-none absolute -right-[70px] -top-[70px] h-[150px] w-[150px] rounded-full" style={{ background: `radial-gradient(circle,${col.glow},transparent 65%)` }} />
            <span aria-hidden className="absolute right-4 top-3 text-2xl font-extrabold text-white/[.07]">{col.num}</span>
            <div className="relative z-[1] flex items-center gap-[11px]">
              <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-2xl border" style={{ borderColor: col.cb, background: col.cbg, color: col.c }}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{col.icon}</svg>
              </span>
              <h3 className="min-w-0 text-base font-semibold text-white">{t(col.title)}</h3>
            </div>
            <p className="relative z-[1] mt-2.5 text-[13px] leading-relaxed text-[#D6DEE9]">
              {t(col.leadPre)}<b className="font-semibold text-white">{t(col.leadBold)}</b>{t(col.leadPost)}
            </p>
            {col.num === "03" ? (
              <div className="relative z-[1] mt-2 flex flex-wrap items-center gap-1.5">
                {[t("home.whyCustLoop1"), t("home.whyCustLoop2"), t("home.whyCustLoop3")].map((s, i) => (
                  <span key={s} className="flex items-center gap-1.5">
                    <span className="rounded-full border border-[#344158] bg-[#0D1322] px-[9px] py-[3px] text-[12.5px] font-semibold text-[#D6DEE9]">{s}</span>
                    <i aria-hidden className="font-bold not-italic" style={{ color: col.c }}>{i < 2 ? "→" : "↺"}</i>
                  </span>
                ))}
              </div>
            ) : (
              <p className="relative z-[1] mt-2 text-[12.5px] leading-relaxed text-[#A5B1C2]">
                <span aria-hidden className="font-bold" style={{ color: col.c }}>●</span> {t(col.metaPre)}<b className="font-semibold text-white">{t(col.metaBold1)}</b>{t(col.metaMid)}<b className="font-semibold text-white">{t(col.metaBold2)}</b>
              </p>
            )}
            <Link href={col.href} className="relative z-[1] mt-auto inline-block pt-[11px] text-[12.5px] font-semibold underline-offset-4 transition hover:text-white hover:underline" style={{ color: col.c }}>
              {t(col.cta)}
            </Link>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-col gap-2 rounded-2xl border border-[#2C3A55] bg-[linear-gradient(90deg,rgba(124,92,255,.14),rgba(34,211,238,.06))] px-[18px] py-3 sm:flex-row sm:items-center sm:gap-3.5">
        <span className="shrink-0 text-[12.5px] font-bold uppercase tracking-[.16em] text-[#B7A6FF]">{t("home.whyCustProofLabel")}</span>
        <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-[#D6DEE9]">
          {t("home.whyCustProofPre")}<b className="font-semibold text-white">{t("home.whyCustProofBold1")}</b>{t("home.whyCustProofMid")}<b className="font-semibold text-white">{t("home.whyCustProofBold2")}</b>{t("home.whyCustProofPost")}
        </p>
        {(ideas !== undefined || auctions !== undefined) && (
          <div className="flex shrink-0 items-center gap-5">
            {([
              [ideas, "home.mergedStatIdeas"],
              [auctions, "home.mergedStatAuctions"],
            ] as const).map(([value, labelKey]) => (
              <div key={labelKey} className="text-center">
                <p className="text-xl font-bold leading-none text-white">{value === null || value === undefined ? "…" : value}</p>
                <p className="mt-1 whitespace-nowrap text-[12.5px] text-[#A5B1C2]">{t(labelKey)}</p>
                <p className="mt-0.5 whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-amber-300">{t("p0.seedLabel")}</p>
              </div>
            ))}
            {statsError && onRetryStats && (
              <button type="button" onClick={onRetryStats} className="whitespace-nowrap text-[12.5px] font-semibold text-[#B7A6FF] underline-offset-4 hover:underline">
                {t("home.statsRetry")}
              </button>
            )}
          </div>
        )}
        <Link href="/evidence" className="shrink-0 self-start whitespace-nowrap rounded-2xl border border-[#344158] bg-[rgba(13,19,34,.6)] px-3.5 py-2 text-[12.5px] font-semibold text-white transition duration-200 hover:border-[#46587A] hover:bg-[#1A2338] sm:self-auto">
          {t("home.whyCustProofCta")}
        </Link>
      </div>
    </section>
  );
}
