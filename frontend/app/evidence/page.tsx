"use client";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { EVIDENCE } from "@/lib/evidence";
import MarketStory from "@/components/MarketStory";
import V3Panel from "@/components/V3Panel";
import V3AuctionPanel from "@/components/V3AuctionPanel";
import { Reveal } from "@/components/Motion";

/** FHE demo evidence (V2.3): one seller, three sealed bids, winner reveal,
 *  escrow settle and collateral refunds — every step a real BSC testnet tx. */
export default function Evidence() {
  const { t } = useLang();
  const tx = EVIDENCE.txs;
  const steps: { label: string; hash: string; tone?: string }[] = [
    { label: t("evidence.stepList"), hash: tx.listIdea },
    { label: t("evidence.stepCreate"), hash: tx.createAuction },
    { label: t("evidence.stepBid", { n: 1 }), hash: tx.bidder1 },
    { label: t("evidence.stepBid", { n: 2 }), hash: tx.bidder3 },
    { label: t("evidence.stepBid", { n: 3 }), hash: tx.bidder2 },
    { label: t("evidence.stepClose"), hash: tx.close, tone: "text-[#B7A6FF]" },
    { label: t("evidence.stepSettle"), hash: tx.settle, tone: "text-emerald-300" },
    { label: `${t("evidence.stepRefund")} · 1`, hash: tx.refund_bidder1 },
    { label: `${t("evidence.stepRefund")} · 2`, hash: tx.refund_bidder3 },
    { label: `${t("evidence.stepRefund")} · 3`, hash: tx.refund_bidder2 },
  ].filter((s) => s.hash);
  const v3Steps = [
    {label:"Deploy ConfidentialAuctionV3 (T1/T2 fixes)",hash:"0x79a29d642229590e775c6d6ebf12eb82b2372be51d181d9107a8ecc626c5d510"},
    {label:"Create auction #1",hash:"0xccb28726a46374d0e2392936228d46722d0e089a3feefee805dc5cf1a16e8fe6"},
    {label:"Sealed bid 1 + collateral",hash:"0x7036e60e03cfdc323ae0931e50ba38d695e8fb2fae77f1fc640ececa1d612dc4"},
    {label:"Sealed bid 2 + collateral (winner)",hash:"0x2d4915fddc2d34f45786abaf14ffe2de4dad276fd229d1d83c8af0b7aed02d10"},
    {label:"Sealed bid 3 + collateral",hash:"0x86187720813a2b6938ea96da251b1fb07d9722d8217b484249c289c1d259ac9f"},
    {label:"Close auction",hash:"0x5a5c4b95009dfed5e9fc98c0cd090b06b0a6f18021f06af2b5d1e0955ceca691"},
    {label:"Reveal winner/reserve booleans only",hash:"0xb8a894091b70ce01157da5f516586a29bb474d7a6c10075344728a95f22372d8"},
    {label:"Winner settles encrypted cUSDC",hash:"0x56de59fd6974ad403f4465839080d64e7d412434177bc5ea59efde24a400558d"},
    {label:"Finalize: paid-enough, 95/5 + holdback, L3 keys",hash:"0x7e052eb39bc566994e28227be9fb5f4f661606416b764b9af36e530be1044398"},
    {label:"Refund collateral 1",hash:"0x53278674f7fe625f0640589c795735f7fce8ae0fcf72879bdb90db5455ea064f"},
    {label:"Refund collateral 2",hash:"0xf863fc9037c64a6c582f7ba2e7d1bd7a22102a040ddfc91bd73d3626d1a3b4ee"},
    {label:"Refund collateral 3",hash:"0x0cd5808d11ff820556756d568ba0e4704ed853336dcfff7a6e47ab6a1167254f"},
  ];
  return (
    <div className="mx-auto w-full max-w-[1280px] min-w-0">
      <Reveal className="relative overflow-hidden rounded-2xl border border-[#273247] bg-[#111827] px-5 py-9 sm:px-8">
        <div className="grid-pattern absolute inset-0" aria-hidden />
        <div className="relative">
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("evidence.eyebrow")}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{t("evidence.title")}</h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#A5B1C2] sm:text-base">{t("evidence.sub")}</p>
          <p className="mt-3 font-mono text-xs text-[#7E8CA3]">
            {t("evidence.ideaAuction", { idea: EVIDENCE.ideaId, auction: EVIDENCE.auctionId })}
          </p>
        </div>
      </Reveal>

      <section className="mt-6 rounded-2xl border border-emerald-400/25 bg-emerald-400/[.06] p-5 sm:p-6" aria-label={t("p0.classTitle")}>
        <h2 className="text-lg font-semibold text-white">{t("p0.classTitle")}</h2>
        <ul className="mt-3 grid gap-3 text-sm leading-relaxed text-[#A5B1C2] md:grid-cols-3">
          <li><b className="text-emerald-200">V3</b> · {t("p0.classV3")}</li>
          <li><b className="text-white">V2</b> · {t("p0.classV2")}</li>
          <li><b className="text-white">0</b> · {t("p0.classReal")}</li>
        </ul>
      </section>

      <h2 className="mt-8 text-2xl font-semibold tracking-tight text-white">{t("p0.v3First")}</h2>
      <div className="mt-4 grid items-start gap-6 lg:grid-cols-2">
        <Reveal className="rounded-2xl border border-[#6D5BF0]/40 bg-[#141B2B] p-6 sm:p-8"><V3AuctionPanel /></Reveal>
        <Reveal delay={60} className="rounded-2xl border border-[#6D5BF0]/40 bg-[#141B2B] p-6 sm:p-8"><V3Panel /></Reveal>
      </div>

      <section className="mt-6 rounded-2xl border border-[#273247] bg-[#141B2B] p-6 sm:p-8">
        <h2 className="text-xl font-semibold text-white">{t("p0.v3TxTitle")}</h2>
        <p className="mt-2 text-sm text-[#A5B1C2]">{t("p0.completed")}</p>
        <ol className="mt-4 space-y-3">
          {v3Steps.map((s,i)=>(<li key={s.hash} className="flex gap-3 text-sm"><span className="font-semibold text-[#B7A6FF]">{i+1}.</span><span className="min-w-0"><b className="text-white">{s.label}</b>{" "}<a className="break-all font-mono text-[12.5px] text-[#7E8CA3] hover:text-[#B7A6FF] hover:underline" href={`https://testnet.bscscan.com/tx/${s.hash}`} target="_blank" rel="noreferrer">{s.hash}</a></span></li>))}
        </ol>
      </section>
      <h2 className="mt-10 text-2xl font-semibold tracking-tight text-white">{t("p0.history")}</h2>
      <div className="mt-4 grid items-start gap-6 lg:grid-cols-[1.15fr_.85fr]">
        <Reveal className="rounded-2xl border border-[#273247] bg-[#141B2B] p-6 sm:p-8">
          <ol className="relative space-y-6 before:absolute before:bottom-2 before:left-[21px] before:top-2 before:w-px before:bg-[#273247]">
            {steps.map((s, i) => (
              <li key={s.hash} className="reveal-step relative flex gap-4 pl-1" style={{ "--reveal-delay": `${i * 70}ms` } as React.CSSProperties}>
                <span className="z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#7C5CFF] text-base font-semibold text-white">{i + 1}</span>
                <div className="min-w-0 pt-1">
                  <h2 className={`text-lg font-semibold text-white ${s.tone ?? ""}`}>{s.label}</h2>
                  <a href={`https://testnet.bscscan.com/tx/${s.hash}`} target="_blank" rel="noreferrer"
                    className="mt-1 block break-all font-mono text-[12.5px] text-[#7E8CA3] underline-offset-4 transition hover:text-[#B7A6FF] hover:underline">
                    {s.hash} · {t("evidence.viewTx")}
                  </a>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-8 rounded-2xl border border-emerald-400/25 bg-emerald-400/[.06] p-4">
            <p className="font-semibold text-emerald-200">{t("evidence.winner")}</p>
            <p className="mt-1 text-sm leading-relaxed text-[#A5B1C2]">{t("evidence.losers")}</p>
          </div>
        </Reveal>

        <div className="space-y-6">
          <Reveal delay={90} className="rounded-2xl border border-[#273247] bg-[#141B2B] p-6 sm:p-8">
            <h2 className="text-xl font-semibold tracking-tight text-white">{t("evidence.financeTitle")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#A5B1C2]">{t("evidence.financeBody")}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/auctions" className="inline-flex h-11 items-center justify-center rounded-2xl bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-6 text-sm font-semibold text-white transition duration-200 hover:from-[#8B6CFF] hover:to-[#22A8C9]">{t("evidence.ctaAuctions")}</Link>
              <Link href="/track-record" className="inline-flex h-11 items-center justify-center rounded-2xl border border-[#344158] px-6 text-sm font-semibold text-white transition duration-200 hover:border-[#46587A] hover:bg-[#1A2338]">{t("track.title")}</Link>
              <Link href="/trust" className="inline-flex h-11 items-center justify-center rounded-2xl border border-[#344158] px-6 text-sm font-semibold text-white transition duration-200 hover:border-[#46587A] hover:bg-[#1A2338]">{t("evidence.ctaTrust")}</Link>
            </div>
          </Reveal>
          <Reveal as="div" delay={160} className="rounded-2xl border border-[#273247] bg-[#141B2B] p-6 sm:p-8"><MarketStory compact /></Reveal>
          <Reveal delay={230} className="rounded-2xl border border-dashed border-[#344158] bg-[#141B2B] p-6 sm:p-8">
            <h2 className="text-xl font-semibold tracking-tight text-white">{t("evidence.limitsTitle")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#A5B1C2]">{t("evidence.limitsBody")}</p>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
