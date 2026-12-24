"use client";
// Auction V3 panel (23/12/2026): sealed bids with cUSDC collateral and
// cUSDC settlement against ConfidentialAuctionV3. The winning amount is
// never revealed on-chain; only winner index + reserve/paid-enough
// booleans. Every action is a real BSC testnet transaction.
import { useCallback, useEffect, useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { useLang } from "@/lib/i18n";
import {
  AUCTION_V3_ADDRESS, CUSDC_ADDRESS, USDC_MOCK_ADDRESS,
  auctionV3Abi, cusdcAbi, usdcMockAbi,
} from "@/lib/contracts";
import { useWalletWrite, walletErrorKey } from "@/lib/walletWrite";
import { encryptUint64For, encryptUint64PairFor, publicDecryptProof, publicDecryptProofMulti } from "@/lib/fhe";

const EVIDENCE_FINALIZE_TX = process.env.NEXT_PUBLIC_AUCTION_V3_EVIDENCE_TX ??
  "0x9fd6da6711cede196946002455f1c8f080fe5f1687bf1f736bbb1de966914192";
const STATE_NAMES = ["None", "Open", "ClosedPendingReveal", "AwaitingSettlement", "PendingSettlement",
  "Holdback", "Disputed", "Completed", "BelowReserve", "Cancelled"];
const fmt = (base: bigint) => (Number(base) / 1e6).toLocaleString(undefined, { maximumFractionDigits: 6 });
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

type AuctionView = {
  seller: string; reserve: bigint; collateral: bigint; endTime: bigint;
  state: number; winner: string; bidderCount: bigint;
  holdbackReleaseAt: bigint; disputeDeadline: bigint; paymentDeadline: bigint; closeRevealDeadline: bigint; settleDeadline: bigint;
};

export default function V3AuctionPanel() {
  const { t } = useLang();
  const { address } = useAccount();
  const publicClient = usePublicClient({ chainId: bscTestnet.id });
  const { write } = useWalletWrite();
  const [auctionId, setAuctionId] = useState<bigint | null>(null);
  const [auction, setAuction] = useState<AuctionView | null>(null);
  const [myBid, setMyBid] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [bidInput, setBidInput] = useState("");
  const [settleInput, setSettleInput] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [loadState, setLoadState] = useState<"loading"|"ready"|"empty"|"error">("loading");

  const refresh = useCallback(async () => {
    if (!publicClient) return;
    try {
      const next = await publicClient.readContract({
        address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "nextAuctionId", args: [],
      });
      if (next <= 1n) { setAuctionId(null); setAuction(null); setLoadState("empty"); return; }
      const id = next - 1n;
      const a = await publicClient.readContract({
        address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "getAuction", args: [id],
      });
      setAuctionId(id); setLoadState("ready");
      setAuction({
        seller: a[0], reserve: a[4], collateral: a[5], endTime: a[6],
        state: Number(a[8]), winner: a[9], bidderCount: a[10], settleDeadline: a[7],
        holdbackReleaseAt: 0n, disputeDeadline: 0n, paymentDeadline: 0n, closeRevealDeadline: 0n,
      });
      try {
        const d = await publicClient.readContract({ address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "deadlines", args: [id] });
        setAuction((prev)=>prev?{...prev,holdbackReleaseAt:d[0],disputeDeadline:d[1],paymentDeadline:d[2],closeRevealDeadline:d[3]}:prev);
      } catch { /* older deployed contract: dispute buttons stay hidden */ }
      if (address) {
        setMyBid(await publicClient.readContract({
          address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "hasBid", args: [id, address],
        }));
        setClaimed(await publicClient.readContract({
          address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "collateralClaimed", args: [id, address],
        }));
      } else { setMyBid(false); setClaimed(false); }
    } catch { setLoadState((s)=>s==="ready"?"ready":"error"); }
  }, [publicClient, address]);
  useEffect(() => { refresh(); }, [refresh]);

  async function waitReceipt(hash: `0x${string}`) {
    const deadline = Date.now() + 180_000;
    for (;;) {
      try {
        const r = await publicClient?.getTransactionReceipt({ hash });
        if (r) {
          if (r.status !== "success") throw new Error("reverted");
          return r;
        }
      } catch (e) {
        if (e instanceof Error && e.message === "reverted") throw e;
      }
      if (Date.now() > deadline) throw new Error("receipt timeout");
      await new Promise((r) => setTimeout(r, 2500));
    }
  }

  async function fundAndOperator(needBase = 0n) {
    if (!address || !publicClient) return;
    setBusy(t("auctionV3.stepShield"));
    const amount = needBase > 100_000_000n ? needBase : 100_000_000n;
    const bal = await publicClient.readContract({
      address: USDC_MOCK_ADDRESS, abi: usdcMockAbi, functionName: "balanceOf", args: [address],
    });
    if (bal < amount) {
      await waitReceipt(await write(
        { address: USDC_MOCK_ADDRESS, abi: usdcMockAbi, functionName: "mint", args: [address, amount] }, address));
    }
    const allowance = await publicClient.readContract({
      address: USDC_MOCK_ADDRESS, abi: usdcMockAbi, functionName: "allowance", args: [address, CUSDC_ADDRESS],
    });
    if (allowance < amount) {
      await waitReceipt(await write(
        { address: USDC_MOCK_ADDRESS, abi: usdcMockAbi, functionName: "approve", args: [CUSDC_ADDRESS, amount] }, address));
    }
    await waitReceipt(await write(
      { address: CUSDC_ADDRESS, abi: cusdcAbi, functionName: "wrap", args: [address, amount] }, address));
    const isOp = await publicClient.readContract({
      address: CUSDC_ADDRESS, abi: cusdcAbi, functionName: "isOperator", args: [address, AUCTION_V3_ADDRESS],
    }).catch(() => false);
    if (!isOp) {
      setBusy(t("auctionV3.stepOperator"));
      const until = Math.floor(Date.now() / 1000) + 7200;
      await waitReceipt(await write(
        { address: CUSDC_ADDRESS, abi: cusdcAbi, functionName: "setOperator", args: [AUCTION_V3_ADDRESS, until] }, address));
    }
  }

  function fail(e: unknown) {
    const key = walletErrorKey(e);
    setError(t("auctionV3.error", { msg: key ? t(key) : (e instanceof Error ? e.message.slice(0, 160) : "") }));
  }

  async function placeBid() {
    if (!address || !publicClient || !auction || auctionId === null) return;
    const bid = Math.round(Number(bidInput) * 1e6);
    if (!Number.isFinite(bid) || bid <= 0) return;
    setError(""); setDone("");
    try {
      await fundAndOperator(auction.collateral);
      setBusy(t("auctionV3.stepBid"));
      const enc = await encryptUint64PairFor(BigInt(bid), auction.collateral, AUCTION_V3_ADDRESS, address);
      await waitReceipt(await write({
        address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "placeBid",
        args: [auctionId, enc.encryptedValues[0], enc.encryptedValues[1], enc.inputProof],
      }, address));
      setDone(t("auctionV3.doneBid"));
      await refresh();
    } catch (e) { fail(e); } finally { setBusy(""); }
  }

  async function settle() {
    if (!address || !publicClient || auctionId === null) return;
    const pay = Math.round(Number(settleInput) * 1e6);
    if (!Number.isFinite(pay) || pay <= 0) return;
    setError(""); setDone("");
    try {
      await fundAndOperator(BigInt(pay));
      setBusy(t("auctionV3.stepSettle"));
      const enc = await encryptUint64For(BigInt(pay), AUCTION_V3_ADDRESS, address);
      await waitReceipt(await write({
        address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "settle",
        args: [auctionId, enc.encryptedValue, enc.inputProof],
      }, address));
      setBusy(t("auctionV3.stepFinalize"));
      const handles = await publicClient.readContract({
        address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "revealHandles", args: [auctionId],
      });
      const proof = await publicDecryptProof(handles[2], address);
      // Always finalize on-chain: short payment is refunded in full by the
      // contract and the winner may retry — never leave it stuck pending.
      await waitReceipt(await write({
        address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "finalizeSettlement",
        args: [auctionId, proof.abiEncodedCleartexts, proof.decryptionProof],
      }, address));
      setDone(proof.clearValue ? t("auctionV3.doneSettle") : "Paid below your winning bid — refunded in full on-chain. Top up and settle again before the deadline.");
      await refresh();
    } catch (e) { fail(e); } finally { setBusy(""); }
  }

  async function refund() {
    if (!address || auctionId === null) return;
    setError(""); setDone("");
    try {
      setBusy(t("auctionV3.stepFinalize"));
      await waitReceipt(await write({
        address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "refundCollateral", args: [auctionId],
      }, address));
      setDone(t("auctionV3.doneRefund"));
      await refresh();
    } catch (e) { fail(e); } finally { setBusy(""); }
  }

  async function simple(fn: "closeAuction"|"expireUnrevealedClose"|"cancelExpired"|"refundPaymentTimeout"|"disputeHoldback"|"releaseHoldback"|"claimDisputeTimeout", label: string) {
    if (!address || auctionId === null) return;
    setError(""); setDone("");
    try { setBusy(label);
      await waitReceipt(await write({ address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: fn, args: [auctionId] }, address));
      setDone(label + " ✓"); await refresh();
    } catch (e) { fail(e); } finally { setBusy(""); }
  }
  async function revealClose() {
    if (!address || !publicClient || auctionId === null) return;
    setError(""); setDone("");
    try { setBusy("Revealing winner/reserve…");
      const h = await publicClient.readContract({ address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "revealHandles", args: [auctionId] });
      const proof = await publicDecryptProofMulti([h[0], h[1]], address);
      await waitReceipt(await write({ address: AUCTION_V3_ADDRESS, abi: auctionV3Abi, functionName: "revealClose", args: [auctionId, proof.abiEncodedCleartexts, proof.decryptionProof] }, address));
      setDone("Winner revealed (amount stays sealed) ✓"); await refresh();
    } catch (e) { fail(e); } finally { setBusy(""); }
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const isOpen = auction !== null && auction.state === 1 && Number(auction.endTime) > nowSec;
  const isWinner = Boolean(address && auction && auction.winner.toLowerCase() === address.toLowerCase());
  const canSettle = auction !== null && auction.state === 3 && isWinner;
  const canRefund = auction !== null && myBid && !claimed && [5, 6, 7, 8, 9].includes(auction.state);

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("auctionV3.eyebrow")}</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">{t("auctionV3.title")}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#A5B1C2] sm:text-base">{t("auctionV3.body")}</p>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <a href={`https://testnet.bscscan.com/address/${AUCTION_V3_ADDRESS}`} target="_blank" rel="noreferrer"
          className="text-[#B7A6FF] underline-offset-4 transition hover:underline">
          {t("auctionV3.contract")}: {AUCTION_V3_ADDRESS.slice(0, 10)}…
        </a>
        {EVIDENCE_FINALIZE_TX && (
          <a href={`https://testnet.bscscan.com/tx/${EVIDENCE_FINALIZE_TX}`} target="_blank" rel="noreferrer"
            className="text-[#B7A6FF] underline-offset-4 transition hover:underline">{t("auctionV3.evidenceTx")}</a>
        )}
      </div>

      {auction === null || auctionId === null ? (
        <div className="mt-4 rounded-2xl border border-[#344158] bg-[#111827] px-4 py-3 text-sm text-[#A5B1C2]" role="status">
          <p>{loadState==="loading"?t("p0.loading"):loadState==="error"?t("p0.rpcError"):loadState==="empty"?t("p0.empty"):t("p0.completed")}</p>
          <p className="mt-2">{t("p0.completed")}</p>
          {loadState==="error" && <button type="button" onClick={()=>{setLoadState("loading");refresh();}} className="mt-3 h-11 rounded-2xl border border-[#46587A] px-5 font-semibold text-white">{t("p0.retry")}</button>}
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2 text-[13px] font-semibold text-slate-200">
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1">{t("auctionV3.latest", { id: auctionId.toString() })}</span>
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1">{t("auctionV3.reserve", { p: fmt(auction.reserve) })}</span>
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1">{t("auctionV3.collateral", { p: fmt(auction.collateral) })}</span>
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1">{t("auctionV3.bids", { n: auction.bidderCount.toString() })}</span>
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1">{t("auctionV3.state", { s: STATE_NAMES[auction.state] ?? auction.state })}</span>
          {auction.winner !== "0x0000000000000000000000000000000000000000" && (
            <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-1 text-emerald-200">
              {t("auctionV3.winner", { addr: short(auction.winner) })}
            </span>
          )}
        </div>
      )}

      {!address ? (
        <p className="mt-4 rounded-2xl border border-[#344158] bg-[#111827] px-4 py-3 text-sm leading-relaxed text-[#A5B1C2]">
          {t("auctionV3.connect")}
        </p>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {isOpen && !myBid && (
            <div className="rounded-2xl border border-[#344158] bg-[#111827] px-4 py-4">
              <label className="text-sm font-semibold text-white" htmlFor="auction-v3-bid">{t("auctionV3.bidLabel")}</label>
              <input id="auction-v3-bid" inputMode="decimal" value={bidInput}
                onChange={(e) => setBidInput(e.target.value)}
                className="mt-2 h-11 w-full rounded-2xl border border-[#344158] bg-[#0B1020] px-4 text-base text-white outline-none focus:border-[#7C5CFF]"
                placeholder="35" />
              <button type="button" disabled={Boolean(busy) || !bidInput} onClick={placeBid}
                className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-4 text-sm font-semibold text-white transition hover:from-[#8B6CFF] hover:to-[#22A8C9] disabled:opacity-50">
                {t("auctionV3.bidBtn")}
              </button>
            </div>
          )}
          {isOpen && myBid && (
            <p className="rounded-2xl border border-emerald-400/25 bg-emerald-400/[.06] px-4 py-4 text-sm font-semibold text-emerald-200">
              {t("auctionV3.alreadyBid")}
            </p>
          )}
          {canSettle && (
            <div className="rounded-2xl border border-[#344158] bg-[#111827] px-4 py-4">
              <label className="text-sm font-semibold text-white" htmlFor="auction-v3-settle">{t("auctionV3.settleLabel")}</label>
              <input id="auction-v3-settle" inputMode="decimal" value={settleInput}
                onChange={(e) => setSettleInput(e.target.value)}
                className="mt-2 h-11 w-full rounded-2xl border border-[#344158] bg-[#0B1020] px-4 text-base text-white outline-none focus:border-[#7C5CFF]"
                placeholder="35" />
              <button type="button" disabled={Boolean(busy) || !settleInput} onClick={settle}
                className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-r from-[#7C5CFF] to-[#6D5DF6] px-4 text-sm font-semibold text-white transition hover:from-[#8B6CFF] hover:to-[#22A8C9] disabled:opacity-50">
                {t("auctionV3.settleBtn")}
              </button>
            </div>
          )}
          {auction && auction.state===1 && Number(auction.endTime)<=nowSec && <button type="button" disabled={Boolean(busy)} onClick={()=>simple("closeAuction","Close auction")} className="h-11 rounded-2xl border border-[#46587A] px-5 text-sm font-semibold text-white disabled:opacity-50">Close auction</button>}
          {auction && auction.state===2 && <button type="button" disabled={Boolean(busy)} onClick={revealClose} className="h-11 rounded-2xl border border-[#46587A] px-5 text-sm font-semibold text-white disabled:opacity-50">Reveal winner (amount sealed)</button>}
          {auction && auction.state===2 && auction.closeRevealDeadline>0n && Number(auction.closeRevealDeadline)<nowSec && <button type="button" disabled={Boolean(busy)} onClick={()=>simple("expireUnrevealedClose","Expire unrevealed — refund collateral")} className="h-11 rounded-2xl border border-amber-400/50 px-5 text-sm font-semibold text-amber-200 disabled:opacity-50">Expire unrevealed · refund collateral</button>}
          {auction && (auction.state===3||auction.state===4) && Number(auction.settleDeadline)<nowSec && <button type="button" disabled={Boolean(busy)} onClick={()=>simple("cancelExpired","Cancel expired — slash winner collateral")} className="h-11 rounded-2xl border border-amber-400/50 px-5 text-sm font-semibold text-amber-200 disabled:opacity-50">Cancel expired · slash collateral</button>}
          {auction && auction.state===4 && auction.paymentDeadline>0n && Number(auction.paymentDeadline)<nowSec && <button type="button" disabled={Boolean(busy)} onClick={()=>simple("refundPaymentTimeout","Refund payment timeout")} className="h-11 rounded-2xl border border-[#46587A] px-5 text-sm font-semibold text-white disabled:opacity-50">Refund stuck payment</button>}
          {auction && auction.state===5 && isWinner && Number(auction.holdbackReleaseAt)>nowSec && <button type="button" disabled={Boolean(busy)} onClick={()=>simple("disputeHoldback","Dispute holdback")} className="h-11 rounded-2xl border border-rose-400/50 px-5 text-sm font-semibold text-rose-200 disabled:opacity-50">Dispute holdback</button>}
          {auction && auction.state===5 && auction.holdbackReleaseAt>0n && Number(auction.holdbackReleaseAt)<=nowSec && <button type="button" disabled={Boolean(busy)} onClick={()=>simple("releaseHoldback","Release holdback to seller")} className="h-11 rounded-2xl border border-[#46587A] px-5 text-sm font-semibold text-white disabled:opacity-50">Release holdback</button>}
          {auction && auction.state===6 && auction.disputeDeadline>0n && Number(auction.disputeDeadline)<nowSec && <button type="button" disabled={Boolean(busy)} onClick={()=>simple("claimDisputeTimeout","Claim dispute timeout")} className="h-11 rounded-2xl border border-[#46587A] px-5 text-sm font-semibold text-white disabled:opacity-50">Claim dispute timeout</button>}
          {canRefund && (
            <button type="button" disabled={Boolean(busy)} onClick={refund}
              className="inline-flex h-11 items-center justify-center self-start rounded-2xl border border-[#344158] px-6 text-sm font-semibold text-white transition hover:border-[#46587A] hover:bg-[#1A2338] disabled:opacity-50">
              {t("auctionV3.refundBtn")}
            </button>
          )}
        </div>
      )}

      {busy && <p role="status" className="mt-4 text-sm font-semibold text-[#B7A6FF]">{busy}</p>}
      {done && <p role="status" className="mt-4 text-sm font-semibold text-emerald-300">✓ {done}</p>}
      {error && <p role="alert" className="mt-4 text-sm font-semibold leading-relaxed text-rose-300">{error}</p>}
      <p className="mt-5 text-xs leading-relaxed text-[#7E8CA3]">{t("v3.limits")}</p>
    </div>
  );
}
