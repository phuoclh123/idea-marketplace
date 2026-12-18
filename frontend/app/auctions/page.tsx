"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount, useReadContract, useWriteContract } from "wagmi";
import { formatEther } from "viem";
import { AUCTION_ADDRESS, CONTRACTS_DEPLOYED, auctionAbi } from "@/lib/contracts";
import { encryptBidCents } from "@/lib/fhe";
import { EmptyState, ErrorState, shortAddr } from "@/components/ui";
import { useLang } from "@/lib/i18n";

const trimNum = (v: string) => (v.includes(".") ? v.replace(/0+$/, "").replace(/\.$/, "") : v);

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

type TFn = (key: string, vars?: Record<string, string | number>) => string;
type Status = { key: string; vars?: Record<string, string | number> } | { raw: string } | null;

function countdown(ms: number, t: TFn) {
  if (ms <= 0) return t("auctions.countdownEnded");
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (d > 0) return t("auctions.countdownDhm", { d, h, m });
  if (h > 0) return t("auctions.countdownHms", { h, m, s: sec });
  return t("auctions.countdownMs", { m, s: sec });
}

export default function Auctions() {
  const { lang, t } = useLang();
  const locale = lang === "zh" ? "zh-CN" : lang === "fr" ? "fr-FR" : lang === "vi" ? "vi-VN" : "en-US";
  const { address, isConnected } = useAccount();
  const { writeContractAsync, isPending } = useWriteContract();
  const [auctionId, setAuctionId] = useState("1");
  const [bidUsd, setBidUsd] = useState("2000");
  const [status, setStatus] = useState<Status>(null);
  const [phase, setPhase] = useState<0 | 1 | 2 | 3>(0); // idle, encrypting, submitting, done

  const idValid = /^\d+$/.test(auctionId) && BigInt(auctionId || "0") > 0n;
  const { data: nextAuctionId } = useReadContract({
    address: AUCTION_ADDRESS, abi: auctionAbi, functionName: "nextAuctionId",
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const totalAuctions = nextAuctionId !== undefined ? Number(nextAuctionId) - 1 : null;
  const { data: auction, isLoading, isError, refetch } = useReadContract({
    address: AUCTION_ADDRESS, abi: auctionAbi, functionName: "getAuction",
    args: [idValid ? BigInt(auctionId) : 0n],
    query: { enabled: CONTRACTS_DEPLOYED && idValid },
  });
  const exists = auction && auction.seller !== "0x0000000000000000000000000000000000000000";
  const endMs = exists ? Number(auction.endTime) * 1000 : 0;
  const now = useNow(Boolean(exists && !auction?.closed && !auction?.settled));
  const ended = exists && endMs <= now;
  const live = Boolean(exists && !auction?.closed && !ended);
  const stateLabel = !exists ? null
    : auction.settled ? t("auctions.stateSettled") : auction.closed ? t("auctions.stateClosed") : ended ? t("auctions.stateEndedAwaiting") : t("auctions.stateLive");

  async function placeBid() {
    try {
      if (!CONTRACTS_DEPLOYED) { setStatus({ key: "auctions.statusNotDeployed" }); return; }
      if (!isConnected || !address) { setStatus({ key: "auctions.statusConnect" }); return; }
      if (!idValid || !exists) { setStatus({ key: "auctions.statusInvalidId" }); return; }
      if (auction.closed || ended) { setStatus({ key: "auctions.statusEnded" }); return; }
      const usd = Number(bidUsd);
      if (!Number.isFinite(usd) || usd <= 0) { setStatus({ key: "auctions.statusAmount" }); return; }
      setPhase(1);
      setStatus({ key: "auctions.statusEncrypting" });
      const cents = BigInt(Math.round(usd * 100));
      const { encryptedBid, inputProof } = await encryptBidCents(cents, AUCTION_ADDRESS!, address);
      setPhase(2);
      setStatus({ key: "auctions.statusSubmitting" });
      const hash = await writeContractAsync({
        address: AUCTION_ADDRESS!, abi: auctionAbi, functionName: "placeBid",
        args: [BigInt(auctionId), encryptedBid, inputProof],
        value: auction.collateral, // exact on-chain collateral, never hardcoded
      });
      setPhase(3);
      setStatus({ key: "auctions.statusPlaced", vars: { hash } });
    } catch (e) {
      setPhase(0);
      setStatus(e instanceof Error ? { raw: e.message } : { key: "auctions.statusFailed" });
    }
  }

  const bidNum = Number(bidUsd);
  const reserveUsd = exists ? Number(auction.reserveCents) / 100 : null;

  return (
    <div>
      {/* header */}
      <section className="relative overflow-hidden rounded-[1.8rem] border border-white/10 bg-gradient-to-br from-[#1c1140] via-ink2 to-panel2/80 px-5 py-9 shadow-card sm:px-8">
        <div className="grid-pattern absolute inset-0" />
        <div className="absolute -left-20 -top-28 h-72 w-72 rounded-full bg-violet2/30 blur-3xl" />
        <div className="absolute -bottom-32 right-0 h-72 w-72 rounded-full bg-rose2/20 blur-3xl" />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1.15fr_.85fr]">
          <div>
            <span className="chip chip-on font-bold uppercase tracking-widest">
              <span className="anim-pulse-ring h-2 w-2 rounded-full bg-mint" /> Zama FHE · BSC Testnet
            </span>
            <h1 className="mt-4 text-3xl font-extrabold text-white sm:text-5xl">{t("auctions.title")}</h1>
            <p className="mt-3 max-w-2xl leading-relaxed text-slate-300">{t("auctions.subtitle")}</p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs">
              <span className="chip">{totalAuctions === null ? t("auctions.chipOnchainNone") : t(totalAuctions === 1 ? "auctions.chipOnchainOne" : "auctions.chipOnchainMany", { count: totalAuctions })}</span>
              <span className="chip">{t("auctions.bidType")}</span>
              <span className="chip">{t("auctions.losingNever")}</span>
            </div>
          </div>
          {/* sealed bid visual */}
          <div className="relative mx-auto hidden w-full max-w-sm lg:block" aria-hidden>
            <div className="glass-strong relative overflow-hidden rounded-3xl p-5 shadow-lift">
              <div className="dots-pattern absolute right-0 top-0 h-24 w-36 opacity-40 [mask-image:radial-gradient(closest-side,black,transparent)]" />
              <p className="relative text-[11px] font-bold uppercase tracking-[.2em] text-slate-400">{t("auctions.competingBids")}</p>
              <div className="relative mt-4 space-y-2.5 font-mono text-sm">
                {[[t("auctions.bidderA"), "▓▓▓▓▓▓"], [t("auctions.bidderB"), "▓▓▓▓▓▓▓▓"], [t("auctions.you"), "▓▓▓▓▓"]].map(([who, mask], i) => (
                  <div key={who} className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${i === 2 ? "border-accent/60 bg-accent/15 text-white" : "border-white/[.08] bg-ink/50 text-slate-300"}`}>
                    <span className="font-sans text-[13px] font-semibold">{who}</span>
                    <span className="tracking-widest text-violet-300">{mask}</span>
                    <span className="rounded-full bg-white/[.07] px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-wider text-slate-400">FHE</span>
                  </div>
                ))}
              </div>
              <p className="relative mt-4 text-center text-xs text-slate-400">{t("auctions.fheNote")}</p>
            </div>
          </div>
        </div>
      </section>

      {!CONTRACTS_DEPLOYED ? (
        <div className="mt-6">
          <EmptyState title={t("auctions.notDeployedTitle")} body={t("auctions.notDeployedBody")} />
        </div>
      ) : (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_400px]">
          {/* ------- auction room ------- */}
          <section className="glass rounded-[1.8rem] p-5 shadow-card sm:p-7" aria-label={t("auctions.roomAria")}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-white">{t("auctions.roomTitle")}</h2>
                <p className="mt-1 text-sm text-slate-400">{t("auctions.roomSub")}</p>
              </div>
              {totalAuctions !== null && totalAuctions > 0 && (
                <div className="flex flex-wrap gap-1.5" aria-label={t("auctions.quickSelectAria")}>
                  {Array.from({ length: Math.min(totalAuctions, 12) }, (_, i) => i + 1).map((n) => (
                    <button key={n} onClick={() => setAuctionId(String(n))}
                      className={`chip font-mono ${auctionId === String(n) ? "chip-on" : ""}`}>#{n}</button>
                  ))}
                </div>
              )}
            </div>

            <label className="mt-5 block text-sm font-semibold text-slate-200">{t("auctions.auctionId")}
              <input value={auctionId} onChange={(e) => setAuctionId(e.target.value)} inputMode="numeric"
                className="input mt-1.5 font-mono" placeholder={t("auctions.auctionIdPlaceholder")} />
            </label>
            {!idValid && auctionId !== "" && <p className="mt-2 text-sm text-amber-300">{t("auctions.positiveWhole")}</p>}

            <div className="mt-5">
              {idValid && isLoading ? (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label={t("auctions.loadingAria")}>
                  {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}
                </div>
              ) : idValid && isError ? (
                <ErrorState title={t("auctions.readErrorTitle")} body={t("auctions.readErrorBody")}
                  action={<button onClick={() => refetch()} className="btn-primary px-5 py-2.5 text-sm">{t("auctions.retry")}</button>} />
              ) : idValid && !exists ? (
                <EmptyState title={t("auctions.noAuctionTitle", { id: auctionId })}
                  body={totalAuctions ? t(totalAuctions === 1 ? "auctions.onlyOne" : "auctions.onlyMany", { count: totalAuctions }) : t("auctions.noneCreated")} />
              ) : exists ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold uppercase tracking-widest ${live ? "border-mint/50 bg-mint/10 text-mint" : auction.settled ? "border-violet2/50 bg-violet2/15 text-violet-300" : "border-white/15 bg-white/5 text-slate-300"}`}>
                      {live && <span className="anim-pulse-ring h-2 w-2 rounded-full bg-mint" />}{stateLabel}
                    </span>
                    <Link href={`/idea/${auction.ideaId.toString()}`} className="chip">{t("auctions.ideaLink", { id: auction.ideaId.toString() })}</Link>
                    <span className="chip font-mono">{t("auctions.seller", { addr: shortAddr(auction.seller) })}</span>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
                    {([
                      [t("auctions.statSealedBids"), auction.bidderCount.toString(), t("auctions.statSealedBidsSub")],
                      [t("auctions.statReserve"), `$${(reserveUsd ?? 0).toLocaleString(locale)}`, t("auctions.statReserveSub")],
                      [t("auctions.statCollateral"), `${trimNum(formatEther(auction.collateral))} tBNB`, t("auctions.statCollateralSub")],
                      [live ? t("auctions.statTimeRemaining") : t("auctions.statEnded"), live ? countdown(endMs - now, t) : new Date(endMs).toLocaleString(locale), live ? t("auctions.statEnds", { date: new Date(endMs).toLocaleString(locale) }) : t("auctions.statBiddingClosed")],
                    ] as const).map(([k, v, sub]) => (
                      <div key={k} className="rounded-2xl border border-white/[.08] bg-ink/50 px-4 py-3.5 transition duration-300 hover:border-accent/40">
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{k}</dt>
                        <dd className="mt-1 break-words text-xl font-extrabold text-white">{v}</dd>
                        <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p>
                      </div>
                    ))}
                  </dl>

                  {/* lifecycle timeline */}
                  <ol className="relative mt-7 grid gap-5 sm:grid-cols-4 sm:gap-3" aria-label={t("auctions.lifecycleAria")}>
                    <span className="absolute left-0 right-0 top-[13px] hidden h-px bg-gradient-to-r from-mint via-accent to-violet2 opacity-40 sm:block" aria-hidden />
                    {([
                      [t("auctions.lifeSealed"), true],
                      [t("auctions.lifeCloses"), Boolean(auction.closed || ended)],
                      [t("auctions.lifeDecrypted"), Boolean(auction.closed)],
                      [t("auctions.lifeEscrow"), Boolean(auction.settled)],
                    ] as const).map(([label, done]) => (
                      <li key={label} className="relative flex items-center gap-2.5 sm:flex-col sm:items-start">
                        <span className={`z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-extrabold ${done ? "border-mint/60 bg-mint/15 text-mint" : "border-white/15 bg-ink text-slate-500"}`}>{done ? "✓" : "·"}</span>
                        <span className={`text-[13px] font-bold ${done ? "text-white" : "text-slate-400"}`}>{label}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-5 break-all font-mono text-[11px] text-slate-600">
                    ConfidentialAuction {AUCTION_ADDRESS}
                  </p>
                </>
              ) : (
                <EmptyState title={t("auctions.enterIdTitle")} body={t("auctions.enterIdBody")} />
              )}
            </div>
          </section>

          {/* ------- bid panel ------- */}
          <section className="glass-strong rounded-[1.8rem] p-5 shadow-glow sm:p-6 lg:sticky lg:top-32" aria-label={t("auctions.bidPanelAria")}>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-gold" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
              {t("auctions.yourBid")}
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">{t("auctions.yourBidSub")}</p>

            <label className="mt-5 block text-sm font-semibold text-slate-200">{t("auctions.bidAmount")}
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-500">$</span>
                <input value={bidUsd} onChange={(e) => setBidUsd(e.target.value)} inputMode="decimal"
                  className="input !pl-8 text-lg font-extrabold" aria-label={t("auctions.bidAmountAria")} />
              </div>
            </label>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {[500, 1000, 2000, 5000, 10000].map((v) => (
                <button key={v} onClick={() => setBidUsd(String(v))}
                  className={`chip font-mono ${bidNum === v ? "chip-on" : ""}`}>${v.toLocaleString(locale)}</button>
              ))}
            </div>
            {reserveUsd !== null && Number.isFinite(bidNum) && bidNum > 0 && (
              <p className={`mt-3 rounded-xl border px-3.5 py-2.5 text-[13px] ${bidNum >= reserveUsd ? "border-mint/30 bg-mint/[.07] text-mint" : "border-amber-300/30 bg-amber-400/[.07] text-amber-200"}`}>
                {bidNum >= reserveUsd
                  ? t("auctions.reserveOk", { amount: reserveUsd.toLocaleString(locale) })
                  : t("auctions.reserveBelow", { amount: reserveUsd.toLocaleString(locale) })}
              </p>
            )}

            <dl className="mt-4 space-y-2 rounded-2xl border border-white/[.08] bg-ink/50 px-4 py-3.5 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("auctions.summaryYouBid")}</dt><dd className="font-mono font-bold text-white">{Number.isFinite(bidNum) && bidNum > 0 ? `$${bidNum.toLocaleString(locale)}` : "—"} → ▓▓▓▓</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("auctions.summaryCollateral")}</dt><dd className="font-mono font-bold text-white">{exists ? `${trimNum(formatEther(auction.collateral))} tBNB` : "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("auctions.summaryIfLose")}</dt><dd className="font-semibold text-mint">{t("auctions.ifLoseValue")}</dd></div>
            </dl>

            {/* phase steps */}
            <ol className="mt-4 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" aria-label={t("auctions.progressAria")}>
              {[t("auctions.phaseEncrypt"), t("auctions.phaseConfirm"), t("auctions.phaseSealed")].map((label, i) => (
                <li key={label} className="flex flex-1 items-center gap-1.5">
                  <span className={`flex-1 rounded-full px-2 py-1.5 text-center transition duration-300 ${phase > i ? "bg-gradient-to-r from-accent to-violet2 text-white" : "bg-white/[.05] text-slate-500"}`}>{label}</span>
                </li>
              ))}
            </ol>

            <button onClick={placeBid} disabled={isPending || phase === 1 || !live}
              className="btn-primary mt-5 w-full px-6 py-3.5">
              {phase === 1 ? t("auctions.btnEncrypting") : isPending || phase === 2 ? t("auctions.btnPlacing") : !exists ? t("auctions.btnSelectLive") : !live ? t("auctions.btnClosed") : t("auctions.btnPlace")}
            </button>
            <p className="mt-3 text-center text-xs text-slate-500">
              {isConnected ? t("auctions.biddingAs", { addr: shortAddr(address) }) : t("auctions.connectToBid")}
            </p>
            {status && <p className="mt-3 break-all rounded-xl border border-white/10 bg-ink/60 px-3.5 py-2.5 text-[13px] text-slate-200" role="status">{"raw" in status ? status.raw : t(status.key, status.vars)}</p>}
          </section>
        </div>
      )}

      {/* how privacy works */}
      <section className="mt-10 grid gap-4 md:grid-cols-3">
        {([
          [t("auctions.how1Title"), t("auctions.how1Body"), "#6d7cff"],
          [t("auctions.how2Title"), t("auctions.how2Body"), "#9b5cff"],
          [t("auctions.how3Title"), t("auctions.how3Body"), "#2ee6a8"],
        ] as const).map(([title, b, c]) => (
          <div key={title} className="glass card-hover rounded-3xl p-5">
            <span className="inline-flex h-2.5 w-10 rounded-full" style={{ background: `linear-gradient(90deg, ${c}, transparent)` }} />
            <h3 className="mt-3 font-extrabold text-white">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{b}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
