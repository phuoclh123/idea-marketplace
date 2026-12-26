"use client";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { EVIDENCE } from "@/lib/evidence";
import { Reveal } from "@/components/Motion";
import V3Panel from "@/components/V3Panel";
import V3AuctionPanel from "@/components/V3AuctionPanel";

/** Judge tour (V2.5): 60 seconds, no wallet. Four steps over the real
 *  evidence run (idea #87, auction #100): problem, three sealed bids,
 *  escrow settlement, try it. Losing amounts are never shown. */
export default function Judge() {
  const { t } = useLang();
  const tx = EVIDENCE.txs;
  const bids = [
    { name: "Alice", hash: tx.bidder1, winner: false },
    { name: "Charlie", hash: tx.bidder3, winner: false },
    { name: "Bob", hash: tx.bidder2, winner: true },
  ];
  const card = "rounded-2xl border border-[#273247] bg-[#141B2B] p-6 sm:p-8";
  const eyebrow = "text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]";
  return (
    <div className="mx-auto w-full max-w-[1100px] min-w-0">
      <Reveal className="relative overflow-hidden rounded-2xl border border-[#273247] bg-[#111827] px-5 py-9 sm:px-8">
        <div className="grid-pattern absolute inset-0" aria-hidden />
        <div className="relative">
          <p className={eyebrow}>{t("judge.eyebrow")}</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">{t("judge.title")}</h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#A5B1C2] sm:text-base">{t("judge.sub")}</p>
        </div>
      </Reveal>

      <nav className="mt-6 flex flex-wrap gap-3" aria-label="replay"><Link href="/replay" className="inline-flex h-11 items-center rounded-2xl bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-5 text-sm font-semibold text-white">{t("replay.cta")} →</Link></nav>
      <nav className="mt-6 flex flex-wrap gap-3" aria-label={t("p0.judgeQuick")}>
        <a href="https://testnet.bscscan.com/tx/0x7e052eb39bc566994e28227be9fb5f4f661606416b764b9af36e530be1044398" target="_blank" rel="noreferrer" className="inline-flex h-11 items-center rounded-2xl bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-5 text-sm font-semibold text-white">1 · V3 finalize tx</a>
        <Link href="/evidence" className="inline-flex h-11 items-center rounded-2xl border border-[#344158] px-5 text-sm font-semibold text-white">2 · All V3 transactions</Link>
        <Link href="/trust" className="inline-flex h-11 items-center rounded-2xl border border-[#344158] px-5 text-sm font-semibold text-white">3 · Trust, gas &amp; limits</Link>
        <Link href="/explore" className="inline-flex h-11 items-center rounded-2xl border border-emerald-400/40 px-5 text-sm font-semibold text-emerald-200">Try it →</Link>
      </nav>
      <section className="mt-6 rounded-2xl border border-emerald-400/25 bg-emerald-400/[.06] p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-white">{t("p0.tryTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#A5B1C2]">{t("p0.tryBody")}</p>
        <p className="mt-2 text-sm leading-relaxed text-[#A5B1C2]">{t("p0.classReal")}</p>
      </section>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Reveal className={card}><V3AuctionPanel /></Reveal>
        <Reveal className={card}><V3Panel /></Reveal>
      </div>
      <h2 className="mt-10 text-2xl font-semibold tracking-tight text-white">{t("p0.history")}</h2>
      <div className="mt-4 space-y-6">
        <Reveal className={card}>
          <p className={eyebrow}>{t("judge.s1Time")}</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">{t("judge.s1Title")}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#A5B1C2] sm:text-base">{t("judge.s1Body")}</p>
          <div className="mt-6 grid items-center gap-3 text-center text-sm font-medium text-white sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <div className="rounded-2xl border border-[#344158] bg-[#111827] px-4 py-4">{t("judge.seller")}</div>
            <span aria-hidden className="text-[#7E8CA3]">→</span>
            <div className="rounded-2xl border border-[#6D5BF0]/50 bg-[#1A2338] px-4 py-4">{t("judge.market")}</div>
            <span aria-hidden className="text-[#7E8CA3]">→</span>
            <div className="rounded-2xl border border-[#344158] bg-[#111827] px-4 py-4">{t("judge.buyer")}</div>
          </div>
        </Reveal>

        <Reveal className={card}>
          <p className={eyebrow}>{t("judge.s2Time")}</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">{t("judge.s2Title")}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#A5B1C2] sm:text-base">
            {t("judge.s2Body", { idea: EVIDENCE.ideaId, auction: EVIDENCE.auctionId })}
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {bids.map((b) => (
              <div key={b.name} className={`rounded-2xl border px-4 py-5 ${b.winner ? "border-emerald-400/40 bg-emerald-400/[.06]" : "border-[#344158] bg-[#111827]"}`}>
                <p className="text-sm font-semibold text-white">{b.name}</p>
                <p className="mt-2 font-mono text-xl text-[#7E8CA3]">
                  {"••••••"}
                </p>
                <p className="mt-1 text-xs text-[#A5B1C2]">{b.winner ? t("judge.winner") : t("judge.sealed")}</p>
                <a href={`https://testnet.bscscan.com/tx/${b.hash}`} target="_blank" rel="noreferrer"
                  className="mt-3 inline-block text-xs text-[#B7A6FF] underline-offset-4 transition hover:underline">
                  {t("judge.viewTx")}
                </a>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal className={card}>
          <p className={eyebrow}>{t("judge.s3Time")}</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">{t("judge.s3Title")}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#A5B1C2] sm:text-base">{t("judge.s3Body")}</p>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <a href={`https://testnet.bscscan.com/tx/${tx.settle}`} target="_blank" rel="noreferrer" className="text-[#B7A6FF] underline-offset-4 transition hover:underline">{t("judge.settleTx")}</a>
            <a href={`https://testnet.bscscan.com/tx/${tx.refund_bidder1}`} target="_blank" rel="noreferrer" className="text-[#B7A6FF] underline-offset-4 transition hover:underline">{t("judge.refundTx")}</a>
          </div>
        </Reveal>

        <Reveal className={card}>
          <p className={eyebrow}>{t("judge.s4Time")}</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">{t("judge.s4Title")}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#A5B1C2] sm:text-base">{t("judge.s4Body")}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/evidence" className="inline-flex h-11 items-center justify-center rounded-2xl bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-6 text-sm font-semibold text-white transition duration-200 hover:from-[#8B6CFF] hover:to-[#22A8C9]">{t("judge.ctaEvidence")}</Link>
            <Link href="/explore" className="inline-flex h-11 items-center justify-center rounded-2xl border border-[#344158] px-6 text-sm font-semibold text-white transition duration-200 hover:border-[#46587A] hover:bg-[#1A2338]">{t("judge.ctaTry")}</Link>
            <Link href="/auctions" className="inline-flex h-11 items-center justify-center rounded-2xl border border-[#344158] px-6 text-sm font-semibold text-white transition duration-200 hover:border-[#46587A] hover:bg-[#1A2338]">{t("judge.ctaAuctions")}</Link>
          </div>
          <p className="mt-5 rounded-2xl border border-[#344158] bg-[#111827] px-4 py-3 text-xs leading-relaxed text-[#A5B1C2]"><b className="text-white">{t("cusdc.scopeTitle")}:</b> {t("cusdc.scopeBody")}</p>
          <p className="mt-5 text-xs leading-relaxed text-[#7E8CA3]">
            {t("judge.note", { idea: EVIDENCE.ideaId, auction: EVIDENCE.auctionId })}
          </p>
        </Reveal>
        <p className="text-sm text-[#A5B1C2]"><Link href="/trust" className="text-[#B7A6FF] hover:underline">Gas table, privacy architecture and mainnet readiness → Trust</Link></p>
      </div>
    </div>
  );
}
