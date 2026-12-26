"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useLang } from "@/lib/i18n";
import { REPLAY as ev, REPLAY_STEPS, short, visibleBid, type ReplayView } from "@/lib/replay";

const VIEWS: ReplayView[] = ["outsider", "seller", "winner", "loser"];
const txUrl = (h: string) => `https://testnet.bscscan.com/tx/${h}`;

export default function Replay() {
  const { t } = useLang();
  const [step, setStep] = useState(0);
  const [view, setView] = useState<ReplayView>("outsider");
  const [playing, setPlaying] = useState(false);
  const total = REPLAY_STEPS.length;
  const cur = REPLAY_STEPS[step];

  const next = useCallback(() => setStep((s) => Math.min(s + 1, total - 1)), [total]);
  const prev = useCallback(() => setStep((s) => Math.max(s - 1, 0)), []);

  useEffect(() => {
    if (!playing) return;
    if (step >= total - 1) { setPlaying(false); return; }
    const id = setTimeout(next, 3500);
    return () => clearTimeout(id);
  }, [playing, step, total, next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
      if (e.key === " ") { e.preventDefault(); setPlaying((p) => !p); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  const row = "flex flex-wrap items-baseline justify-between gap-2 border-b border-[#273247] py-2.5 text-sm";
  const label = "text-[#A5B1C2]";
  const val = "font-medium text-white";
  const btn = "inline-flex h-11 items-center justify-center rounded-2xl border border-[#344158] px-5 text-sm font-semibold text-white transition hover:border-[#46587A] disabled:opacity-40";

  return (
    <div className="mx-auto w-full max-w-[860px] min-w-0 px-1">
      <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("replay.eyebrow")}</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{t("replay.title")}</h1>
      <p className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/[.07] px-4 py-3 text-sm text-amber-100">{t("replay.banner")}</p>

      <div className="mt-6 flex flex-wrap items-center gap-2" role="tablist" aria-label={t("replay.view")}>
        <span className="mr-1 text-sm text-[#A5B1C2]">{t("replay.view")}:</span>
        {VIEWS.map((v) => (
          <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
            className={`h-11 rounded-2xl px-4 text-sm font-semibold transition ${view === v ? "bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] text-white" : "border border-[#344158] text-white hover:border-[#46587A]"}`}>
            {t(`replay.${v}`)}
          </button>
        ))}
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#1A2338]" aria-hidden>
        <div className="h-full rounded-full bg-gradient-to-r from-[#7C5CFF] to-[#22A8C9] transition-all" style={{ width: `${((step + 1) / total) * 100}%` }} />
      </div>
      <p className="mt-2 text-xs text-[#7E8CA3]">{t("replay.stepOf", { n: step + 1, total })}</p>

      <section className="mt-4 rounded-2xl border border-[#273247] bg-[#141B2B] p-5 sm:p-8" aria-live="polite">
        <h2 className="text-2xl font-semibold text-white">{t(cur.titleKey)}</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#A5B1C2] sm:text-base">{t(cur.bodyKey)}</p>
        <p className="mt-3 text-xs text-[#7E8CA3]">{t("replay.actor")}: <span className="text-white">{t(cur.actorKey)}</span></p>

        <div className="mt-5">
          {step >= 0 && <>
            <div className={row}><span className={label}>{t("replay.reserve")}</span><span className={val}>{ev.reserveCusdc} cUSDC</span></div>
            <div className={row}><span className={label}>{t("replay.collateral")}</span><span className={val}>{ev.collateralCusdc} cUSDC</span></div>
            <div className={row}><span className={label}>{t("replay.seller")}</span><span className={`${val} font-mono text-xs sm:text-sm`}>{short(ev.seller)}</span></div>
          </>}
          {step >= 1 && ev.bidders.map((b, i) => {
            const v = visibleBid(view, i);
            return (
              <div key={b} className={row}>
                <span className={label}>{t("replay.bid")} {i + 1} · <span className="font-mono text-xs">{short(b)}</span></span>
                {v ? <span className={val}>{v} cUSDC <span className="block text-xs font-normal text-[#7E8CA3]">{t("replay.teamLabel")}</span></span>
                   : <span className="text-[#7E8CA3]" title={t("replay.sealed")}>🔒 ••••••</span>}
              </div>
            );
          })}
          {step >= 3 && <>
            <div className={row}><span className={label}>{t("replay.winnerIndex")}</span><span className={val}>#{ev.winnerIndex} · {short(ev.winner)}</span></div>
            <div className={row}><span className={label}>{t("replay.meetsReserve")}</span><span className={val}>{ev.meetsReserve ? t("replay.yes") : "—"}</span></div>
          </>}
          {step >= 4 && (
            <div className={row}><span className={label}>{t("replay.paidEnough")}</span><span className={val}>{ev.paidEnough ? t("replay.yes") : "—"}</span></div>
          )}
          {step >= 5 && (
            <div className={row}><span className={label}>{t("replay.keyAccess")}</span>
              <span className={val}>{view === "loser" || view === "outsider" ? t("replay.keyBlocked") : t("replay.keyGranted")}</span></div>
          )}
          {step >= 6 && view === "winner" && (
            <div className={row}><span className={label}>{t("replay.file")}</span><span className={`${val} font-mono text-xs sm:text-sm`}>{ev.winnerFileName} · sha256 {ev.winnerFileSha256.slice(0, 12)}…</span></div>
          )}
          {step >= 7 && (
            <div className={row}><span className={label}>{t("replay.refund")}</span><span className={val}>{ev.collateralCusdc} cUSDC × 3</span></div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {cur.txs.map((k) => (
            <a key={k} href={txUrl((ev.txs as Record<string, string>)[k])} target="_blank" rel="noreferrer"
              className="inline-flex h-11 items-center rounded-2xl border border-[#344158] px-4 text-xs font-semibold text-[#B7A6FF] transition hover:border-[#46587A]">
              {k} · {t("replay.tx")} ↗
            </a>
          ))}
        </div>

        <details className="mt-5 rounded-2xl border border-[#273247] bg-[#111827] px-4 py-3 text-xs text-[#A5B1C2]">
          <summary className="cursor-pointer text-sm font-semibold text-white">{t("replay.tech")}</summary>
          <div className="mt-3 space-y-1.5 break-all font-mono">
            <p>contract: {ev.auctionV3}</p>
            <p>auctionId: {ev.auctionId} · chainId: {ev.chainId} · date: {ev.date}</p>
            <p>ciphertextURI: {ev.ciphertextURI}</p>
            <p>contentHash: {ev.contentHash}</p>
            <p>ACL: FHE.allow(bid, bidder) only; seller has no bid ACL; winner index + meetsReserve + paidEnough are publicly decryptable booleans/index; winning amount never publicly decryptable.</p>
          </div>
        </details>
      </section>

      <div className="mt-5 flex flex-wrap gap-2">
        <button className={btn} onClick={prev} disabled={step === 0}>{t("replay.prev")}</button>
        <button className={btn} onClick={() => { if (step >= total - 1) setStep(0); setPlaying((p) => !p); }}>
          {playing ? t("replay.pause") : t("replay.play")}
        </button>
        <button className={btn} onClick={next} disabled={step >= total - 1}>{t("replay.next")}</button>
        <button className={btn} onClick={() => { setStep(0); setPlaying(false); }}>{t("replay.restart")}</button>
      </div>

      <Link href="/auctions" className="mt-8 inline-flex h-11 items-center justify-center rounded-2xl bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-6 text-sm font-semibold text-white">
        {t("replay.tryReal")} →
      </Link>
    </div>
  );
}
