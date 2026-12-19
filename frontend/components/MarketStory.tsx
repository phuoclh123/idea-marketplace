"use client";
import { useLang } from "@/lib/i18n";

/** V2.4 story section: one-sentence positioning, connected flow
 *  Explore -> dossier -> sealed-bid auction -> escrow/unlock, first-buyer
 *  target segments (labelled, no invented traction) and seller trust.
 *  Secondary section only — hero/logo untouched. */
export default function MarketStory({ compact = false }: { compact?: boolean }) {
  const { t } = useLang();
  const flow = [
    ["story.flow1Title", "story.flow1Body"],
    ["story.flow2Title", "story.flow2Body"],
    ["story.flow3Title", "story.flow3Body"],
    ["story.flow4Title", "story.flow4Body"],
  ] as const;
  const buyers = [
    ["story.buyer1Title", "story.buyer1Body"],
    ["story.buyer2Title", "story.buyer2Body"],
    ["story.buyer3Title", "story.buyer3Body"],
  ] as const;
  const trust = ["story.trust1", "story.trust2", "story.trust3"] as const;
  return (
    <section className={compact ? "" : "mt-16"} aria-label={t("story.eyebrow")}>
      <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("story.eyebrow")}</p>
      <h2 className={`mt-1.5 font-semibold tracking-tight text-white ${compact ? "text-xl" : "text-2xl sm:text-3xl"}`}>
        {t("story.line")}
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#A5B1C2]">{t("story.sub")}</p>

      <h3 className="mt-8 text-sm font-semibold uppercase tracking-wider text-white">{t("story.flowTitle")}</h3>
      <ol className={`mt-3 grid gap-3 ${compact ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
        {flow.map(([title, body]) => (
          <li key={title} className="min-w-0 rounded-2xl border border-[#273247] bg-[#141B2B] p-5">
            <p className="font-semibold text-white">{t(title)}</p>
            <p className="mt-2 text-sm leading-relaxed text-[#A5B1C2]">{t(body)}</p>
          </li>
        ))}
      </ol>

      <h3 className="mt-8 text-sm font-semibold uppercase tracking-wider text-white">{t("story.buyersTitle")}</h3>
      <div className={`mt-3 grid gap-3 ${compact ? "" : "md:grid-cols-3"}`}>
        {buyers.map(([title, body]) => (
          <div key={title} className="min-w-0 rounded-2xl border border-[#273247] bg-[#141B2B] p-5">
            <p className="font-semibold text-white">{t(title)}</p>
            <p className="mt-2 text-sm leading-relaxed text-[#A5B1C2]">{t(body)}</p>
          </div>
        ))}
      </div>

      <h3 className="mt-8 text-sm font-semibold uppercase tracking-wider text-white">{t("story.trustTitle")}</h3>
      <ul className="mt-3 space-y-2 rounded-2xl border border-[#273247] bg-[#141B2B] p-5">
        {trust.map((k) => (
          <li key={k} className="flex gap-2 text-sm leading-relaxed text-[#A5B1C2]">
            <span aria-hidden className="mt-0.5 shrink-0 text-[#B7A6FF]">✓</span>
            <span className="min-w-0">{t(k)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
