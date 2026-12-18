"use client";
import { use, useMemo } from "react";
import Link from "next/link";
import { useListings } from "@/components/useListings";
import IdeaCard from "@/components/IdeaCard";
import { EmptyState, ErrorState, SellerAvatar, SkeletonCard, shortAddr } from "@/components/ui";
import { CONTRACTS_DEPLOYED } from "@/lib/contracts";
import { useLang } from "@/lib/i18n";

export default function SellerProfile({ params }: { params: Promise<{ address: string }> }) {
  const { lang, t } = useLang();
  const locale = lang === "zh" ? "zh-CN" : lang === "fr" ? "fr-FR" : lang === "vi" ? "vi-VN" : "en-US";
  const { address } = use(params);
  const valid = /^0x[0-9a-fA-F]{40}$/.test(address);
  // Read the registry (same cap pattern as Explore, wider for seller history).
  const { listings, loading, rpcError, refetch } = useListings(200);

  const mine = useMemo(
    () =>
      valid
        ? listings
            .filter((l) => l.sellerAddress?.toLowerCase() === address.toLowerCase())
            .sort((a, b) => (b.createdAt ?? b.id) - (a.createdAt ?? a.id))
        : [],
    [listings, address, valid],
  );
  const sold = mine.filter((l) => l.status === "sold").length;
  const active = mine.filter((l) => l.status === "active").length;
  const sellThrough = mine.length ? Math.round((sold / mine.length) * 100) : null;
  const firstListed = mine.reduce<number | null>(
    (min, l) => (l.createdAt && (min === null || l.createdAt < min) ? l.createdAt : min),
    null,
  );
  const hasDemo = mine.some((l) => l.isDemo);

  if (!valid)
    return (
      <EmptyState
        title={t("seller.invalidTitle")}
        body={t("seller.invalidBody")}
        action={<Link href="/explore" className="btn-primary px-5 py-2.5 text-sm">{t("seller.backExplore")}</Link>}
      />
    );
  if (!CONTRACTS_DEPLOYED)
    return (
      <EmptyState
        title={t("seller.notDeployedTitle")}
        body={t("seller.notDeployedBody")}
        action={<Link href="/explore" className="btn-primary px-5 py-2.5 text-sm">{t("seller.backExplore")}</Link>}
      />
    );

  const stats: [string, string][] = [
    [loading ? "…" : String(mine.length), t("seller.listings")],
    [loading ? "…" : String(sold), t("seller.sold")],
    [loading ? "…" : String(active), t("seller.active")],
    [loading || sellThrough === null ? "—" : `${sellThrough}%`, t("seller.reputation")],
  ];

  return (
    <div>
      <section className="relative overflow-hidden rounded-[1.8rem] border border-white/10 bg-gradient-to-br from-panel2/80 via-ink2 to-[#160f33] px-5 py-8 shadow-card sm:px-8">
        <div className="grid-pattern absolute inset-0" />
        <div className="absolute -right-20 -top-28 h-72 w-72 rounded-full bg-violet2/25 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <SellerAvatar label={address} size={72} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[.22em] text-accent">{t("seller.eyebrow")}</p>
            <h1 className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">{t("seller.title")}</h1>
            <p className="mt-1.5 break-all font-mono text-sm text-slate-300">
              {shortAddr(address)}{" "}
              <span className="hidden text-slate-500 sm:inline">· {address}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-slate-400">
              {firstListed && (
                <span>
                  {t("seller.firstListed")}:{" "}
                  <b className="text-slate-200">
                    {new Date(firstListed * 1000).toLocaleDateString(locale)}
                  </b>
                </span>
              )}
              <a
                href={`https://testnet.bscscan.com/address/${address}`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-accent transition hover:text-white hover:underline"
              >
                {t("seller.viewBscscan")}
              </a>
            </div>
          </div>
        </div>
        <dl className="relative mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map(([v, k]) => (
            <div key={k} className="glass rounded-2xl px-4 py-3.5">
              <dd className="text-2xl font-extrabold text-white">{v}</dd>
              <dt className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">{k}</dt>
            </div>
          ))}
        </dl>
        <p className="relative mt-4 max-w-3xl text-[13px] leading-relaxed text-slate-400">
          {t("seller.reputationNote")} {t("seller.noReviews")}
          {hasDemo && <> {t("seller.demoNote")}</>}
        </p>
      </section>

      <section className="mt-10 min-w-0" aria-label={t("seller.ideasTitle")}>
        <h2 className="text-2xl font-extrabold text-white">{t("seller.ideasTitle")}</h2>
        <div className="mt-5">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label={t("seller.loading")}>
              {Array.from({ length: 3 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : rpcError ? (
            <ErrorState
              title={t("seller.errorTitle")}
              body={t("seller.errorBody")}
              action={
                <button onClick={() => refetch()} className="btn-primary px-5 py-2.5 text-sm">
                  {t("seller.retry")}
                </button>
              }
            />
          ) : mine.length === 0 ? (
            <EmptyState
              title={t("seller.noIdeasTitle")}
              body={t("seller.noIdeasBody")}
              action={<Link href="/explore" className="btn-primary px-5 py-2.5 text-sm">{t("seller.backExplore")}</Link>}
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {mine.map((l) => (
                <IdeaCard key={l.id} listing={l} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
