"use client";
import { useEffect, useState } from "react";
import { scoreListing, SCORING_VERSION } from "@/lib/scoring";
import type { Listing } from "@/lib/listing";
import { useLang } from "@/lib/i18n";

function ListBlock({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  const { t } = useLang();
  return (
    <div className="min-w-0">
      <h3 className={`text-xs font-semibold uppercase tracking-[.16em] ${tone}`}>{title}</h3>
      {items.length ? (
        <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-fg2">
          {items.map((s) => (
            <li key={s} className="flex gap-2">
              <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
              <span className="min-w-0">{s}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13px] text-fg3">{t("detail.noneListed")}</p>
      )}
    </div>
  );
}

/** Transparent public-data score panel. Criterion names are localised;
 *  reason/strength strings come from lib/scoring (English, data-tied). */
type AiState =
  | { kind: "checking" }
  | { kind: "not-configured" }
  | { kind: "ready" }
  | { kind: "scoring" }
  | { kind: "waiting" }
  | { kind: "scored"; total: number; model: string; rubricVersion: string;
      criteria: { key: string; score: number; reason: string }[] };

export default function ScorePanel({ listing }: { listing: Listing }) {
  const { t } = useLang();
  const score = scoreListing(listing);
  const [ai, setAi] = useState<AiState>({ kind: "checking" });
  useEffect(() => {
    let cancelled = false;
    fetch("/api/score")
      .then((r) => r.json())
      .then((d) => { if (!cancelled) setAi(d?.configured ? { kind: "ready" } : { kind: "not-configured" }); })
      .catch(() => { if (!cancelled) setAi({ kind: "not-configured" }); });
    return () => { cancelled = true; };
  }, []);
  async function runAi() {
    if (!listing.publicMetadata) return;
    setAi({ kind: "scoring" });
    try {
      const res = await fetch("/api/score", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ metadata: listing.publicMetadata }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.status === "scored") {
        setAi({ kind: "scored", total: d.total, model: d.model, rubricVersion: d.rubricVersion, criteria: d.criteria ?? [] });
      } else if (d?.configured === false) setAi({ kind: "not-configured" });
      else setAi({ kind: "waiting" });
    } catch { setAi({ kind: "waiting" }); }
  }
  return (
    <section className="glass mt-6 rounded-2xl p-6 sm:p-7" aria-label={t("detail.scoreTitle")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-fg">{t("detail.scoreTitle")}</h2>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-fg2">
            {t("detail.scoreEstimate")}{" "}
            <span className="font-mono text-[12.5px] text-fg3">[{SCORING_VERSION}]</span>
          </p>
        </div>
        <div className="shrink-0 rounded-2xl border border-border bg-surface px-4 py-3 text-center">
          <p className="text-[12.5px] font-semibold uppercase tracking-widest text-fg3">
            {t("detail.scoreOverall")}
          </p>
          {score.overall !== null ? (
            <p className="text-3xl font-bold text-fg">
              {score.overall}
              <span className="text-sm font-semibold text-fg3">/100</span>
            </p>
          ) : (
            <p className="max-w-[180px] text-[13px] font-semibold leading-snug text-gold">
              {t("detail.scoreInsufficient")}
            </p>
          )}
          <p className="mt-0.5 text-[12.5px] font-medium text-fg3">
            {t("detail.scoreCoverage", { scored: score.coverage.scored, total: score.coverage.total })}
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {score.criteria.map((c) => (
          <div key={c.key} className="grid gap-1 sm:grid-cols-[190px_minmax(0,1fr)_44px] sm:items-center sm:gap-3">
            <p className="text-[13px] font-semibold text-fg">{t(`crit.${c.key}`)}</p>
            <div className="min-w-0">
              <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
                {c.score !== null && (
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-700"
                    style={{ width: `${c.score}%` }}
                  />
                )}
              </div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-fg3">{c.reason}</p>
            </div>
            <p className="font-mono text-sm font-semibold text-fg sm:text-right">
              {c.score !== null ? c.score : "—"}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-5 border-t border-border pt-5 sm:grid-cols-2">
        <ListBlock title={t("detail.strengths")} items={score.strengths} tone="text-mint" />
        <ListBlock title={t("detail.weaknesses")} items={score.weaknesses} tone="text-rose2" />
        <ListBlock title={t("detail.risks")} items={score.risks} tone="text-gold" />
        <ListBlock title={t("detail.missing")} items={score.missing} tone="text-fg3" />
      </div>
      <div className="mt-5 border-t border-border pt-5">
        <ListBlock title={t("detail.nextSteps")} items={score.nextSteps} tone="text-accent" />
      </div>

      {/* AI score: separate, opt-in public summary only, Groq Free path */}
      <div className="mt-5 border-t border-border pt-5">
        <h3 className="text-sm font-bold text-fg">{t("detail.aiScoreTitle")}</h3>
        {!listing.publicMetadata ? (
          <p className="mt-1.5 text-[13px] leading-relaxed text-fg2">{t("detail.aiNoMetadata")}</p>
        ) : ai.kind === "not-configured" || ai.kind === "checking" ? (
          <p className="mt-1.5 text-[13px] leading-relaxed text-fg2">{t("detail.aiNotConfigured")}</p>
        ) : ai.kind === "scored" ? (
          <div className="mt-2">
            <p className="text-2xl font-bold text-fg">
              {ai.total}<span className="text-sm font-semibold text-fg3">/100</span>
              <span className="ml-2 align-middle font-mono text-[12.5px] font-medium text-fg3">
                {t("detail.aiTotal")} · {ai.model} · [{ai.rubricVersion}]
              </span>
            </p>
            <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-fg2">
              {ai.criteria.map((c) => (
                <li key={c.key} className="flex gap-2">
                  <span className="shrink-0 font-mono font-semibold text-fg">{c.score}/20</span>
                  <span className="min-w-0"><span className="font-semibold capitalize text-fg">{c.key}</span> — {c.reason}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button type="button" onClick={runAi} disabled={ai.kind === "scoring"}
              className="btn-ghost px-4 py-2 text-sm disabled:opacity-60">
              {ai.kind === "scoring" ? t("detail.aiScoring") : t("detail.aiButton")}
            </button>
            {ai.kind === "waiting" && (
              <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-gold">{t("detail.aiWaiting")}</p>
            )}
          </div>
        )}
        <p className="mt-2 text-[12.5px] leading-relaxed text-fg3">{t("detail.aiLimit")}</p>
      </div>
    </section>
  );
}
