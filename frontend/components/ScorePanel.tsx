"use client";
import { scoreListing } from "@/lib/scoring";
import type { Listing } from "@/lib/listing";
import { useLang } from "@/lib/i18n";

function ListBlock({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  const { t } = useLang();
  return (
    <div className="min-w-0">
      <h3 className={`text-xs font-bold uppercase tracking-[.16em] ${tone}`}>{title}</h3>
      {items.length ? (
        <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-slate-300">
          {items.map((s) => (
            <li key={s} className="flex gap-2">
              <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
              <span className="min-w-0">{s}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13px] text-slate-500">{t("detail.noneListed")}</p>
      )}
    </div>
  );
}

/** Transparent public-data score panel. Criterion names are localised;
 *  reason/strength strings come from lib/scoring (English, data-tied). */
export default function ScorePanel({ listing }: { listing: Listing }) {
  const { t } = useLang();
  const score = scoreListing(listing);
  return (
    <section className="glass mt-6 rounded-[1.8rem] p-6 sm:p-7" aria-label={t("detail.scoreTitle")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold text-white">{t("detail.scoreTitle")}</h2>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-slate-400">
            {t("detail.scoreEstimate")}
          </p>
        </div>
        <div className="shrink-0 rounded-2xl border border-white/[.09] bg-ink/50 px-4 py-3 text-center">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
            {t("detail.scoreOverall")}
          </p>
          {score.overall !== null ? (
            <p className="text-3xl font-extrabold text-white">
              {score.overall}
              <span className="text-sm font-bold text-slate-500">/100</span>
            </p>
          ) : (
            <p className="max-w-[180px] text-[13px] font-bold leading-snug text-amber-300">
              {t("detail.scoreInsufficient")}
            </p>
          )}
          <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
            {t("detail.scoreCoverage", { scored: score.coverage.scored, total: score.coverage.total })}
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {score.criteria.map((c) => (
          <div key={c.key} className="grid gap-1 sm:grid-cols-[190px_minmax(0,1fr)_44px] sm:items-center sm:gap-3">
            <p className="text-[13px] font-bold text-slate-200">{t(`crit.${c.key}`)}</p>
            <div className="min-w-0">
              <div className="h-2 overflow-hidden rounded-full bg-white/[.07]">
                {c.score !== null && (
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-accent via-violet2 to-mint transition-all duration-700"
                    style={{ width: `${c.score}%` }}
                  />
                )}
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-slate-500">{c.reason}</p>
            </div>
            <p className="font-mono text-sm font-extrabold text-white sm:text-right">
              {c.score !== null ? c.score : "—"}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-5 border-t border-white/[.07] pt-5 sm:grid-cols-2">
        <ListBlock title={t("detail.strengths")} items={score.strengths} tone="text-mint" />
        <ListBlock title={t("detail.weaknesses")} items={score.weaknesses} tone="text-rose2" />
        <ListBlock title={t("detail.risks")} items={score.risks} tone="text-gold" />
        <ListBlock title={t("detail.missing")} items={score.missing} tone="text-slate-400" />
      </div>
      <div className="mt-5 border-t border-white/[.07] pt-5">
        <ListBlock title={t("detail.nextSteps")} items={score.nextSteps} tone="text-accent" />
      </div>
    </section>
  );
}
