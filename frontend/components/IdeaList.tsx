"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CategoryArt, { categoryArt } from "./CategoryArt";
import { DemoBadge, SellerAvatar, StatusBadge, shortAddr } from "./ui";
import type { Listing } from "@/lib/listing";
import { categoryName } from "@/lib/categories";
import { useLang } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";

export type ViewMode = "grid-large" | "grid-small" | "list";
export type ListSortColumn = "newest" | "quality" | "l1" | "l2" | "full";

function listedLabel(ts: number | undefined, lang: string, na: string) {
  if (!ts) return na;
  const diff = Date.now() / 1000 - ts;
  const locale = lang === "zh" ? "zh-CN" : lang;
  try {
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    if (diff < 3600) return rtf.format(-Math.max(1, Math.round(diff / 60)), "minute");
    if (diff < 86400) return rtf.format(-Math.round(diff / 3600), "hour");
    if (diff < 86400 * 30) return rtf.format(-Math.round(diff / 86400), "day");
    return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(ts * 1000));
  } catch {
    return new Date(ts * 1000).toLocaleDateString();
  }
}

export function ViewModeToggle({ value, onChange }: { value: ViewMode; onChange: (v: ViewMode) => void }) {
  const { t } = useLang();
  const opts: { key: ViewMode; label: string; icon: React.ReactNode }[] = [
    {
      key: "grid-large", label: t("explore.viewGridLarge"),
      icon: (<svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /><rect x="13" y="13" width="8" height="8" rx="1.5" /></svg>),
    },
    {
      key: "grid-small", label: t("explore.viewGridSmall"),
      icon: (<svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="5" height="5" rx="1" /><rect x="10" y="3" width="5" height="5" rx="1" /><rect x="17" y="3" width="4" height="5" rx="1" /><rect x="3" y="10" width="5" height="5" rx="1" /><rect x="10" y="10" width="5" height="5" rx="1" /><rect x="17" y="10" width="4" height="5" rx="1" /><rect x="3" y="17" width="5" height="4" rx="1" /><rect x="10" y="17" width="5" height="4" rx="1" /><rect x="17" y="17" width="4" height="4" rx="1" /></svg>),
    },
    {
      key: "list", label: t("explore.viewList"),
      icon: (<svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="4" cy="6" r="1" fill="currentColor" stroke="none" /><circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="4" cy="18" r="1" fill="currentColor" stroke="none" /></svg>),
    },
  ];
  return (
    <div className="flex shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-ink p-1" role="radiogroup" aria-label={t("explore.viewModeAria")}>
      {opts.map((o) => (
        <button key={o.key} role="radio" aria-checked={value === o.key} aria-label={o.label} title={o.label}
          onClick={() => onChange(o.key)}
          className={`flex h-8 w-9 items-center justify-center rounded-lg transition duration-200 ${value === o.key ? "bg-accent/25 text-white shadow-glow ring-1 ring-accent/60" : "text-slate-400 hover:bg-white/[.06] hover:text-white"}`}>
          {o.icon}
        </button>
      ))}
    </div>
  );
}

export default function IdeaList({
  listings, sort, level, onSortColumn,
}: {
  listings: Listing[];
  sort: string;
  level: "l1" | "l2" | "full";
  onSortColumn: (col: ListSortColumn) => void;
}) {
  const { lang, t } = useLang();
  const { fmt } = useCurrency();
  const router = useRouter();

  const arrow = (col: ListSortColumn) => {
    if (col === "newest") return sort === "newest" ? " ↓" : "";
    if (col === "quality") return sort === "quality" ? " ↓" : "";
    if (level !== col) return "";
    return sort === "price-asc" ? " ↑" : sort === "price-desc" ? " ↓" : "";
  };
  const thBtn = (col: ListSortColumn, label: string, align = "text-right") => (
    <button onClick={() => onSortColumn(col)}
      className={`whitespace-nowrap font-bold uppercase tracking-wider transition hover:text-white ${align} ${arrow(col) ? "text-accent" : ""}`}
      aria-label={`${t("explore.sortBy")}: ${label}`}>
      {label}<span aria-hidden>{arrow(col) || " ↕"}</span>
    </button>
  );

  return (
    <div className="glass max-w-full min-w-0 overflow-hidden rounded-3xl shadow-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-white/10 text-[11px] text-slate-400">
              <th scope="col" className="px-4 py-3 text-left">{thBtn("newest", t("explore.colIdea"), "text-left")}</th>
              <th scope="col" className="hidden px-2 py-3 text-left font-bold uppercase tracking-wider 2xl:table-cell">{t("explore.colCategory")}</th>
              <th scope="col" className="px-2 py-3 text-right">{thBtn("quality", t("explore.colQuality"))}</th>
              <th scope="col" className="px-2 py-3 text-right">{thBtn("l1", t("explore.colL1"))}</th>
              <th scope="col" className="px-2 py-3 text-right">{thBtn("l2", t("explore.colL2"))}</th>
              <th scope="col" className="px-2 py-3 text-right">{thBtn("full", t("explore.colReserve"))}</th>
              <th scope="col" className="hidden px-2 py-3 text-left font-bold uppercase tracking-wider 2xl:table-cell">{t("explore.colSeller")}</th>
              <th scope="col" className="px-2 py-3 text-left font-bold uppercase tracking-wider">{t("explore.colStatus")}</th>
              <th scope="col" className="px-4 py-3 text-right">{thBtn("newest", t("explore.colListed"))}</th>
            </tr>
          </thead>
          <tbody>
            {listings.map((l) => {
              const art = categoryArt(l.categoryIndex);
              return (
                <tr key={l.id} onClick={() => router.push(`/idea/${l.id}`)}
                  className="group cursor-pointer border-b border-white/[.06] transition last:border-0 hover:bg-white/[.04]"
                  aria-label={t("card.viewAria", { id: l.id })}>
                  <td className="max-w-[235px] px-4 py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/10">
                        <CategoryArt index={l.categoryIndex} seed={l.id} className="h-full w-full" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <Link href={`/idea/${l.id}`} onClick={(e) => e.stopPropagation()}
                            className="shrink-0 font-mono text-[13px] font-extrabold text-white group-hover:text-accent">
                            #{l.id}
                          </Link>
                          {l.isDemo && <DemoBadge />}
                        </span>
                        <span className="mt-0.5 block truncate text-[13px] leading-snug text-slate-300" title={l.hook}>{l.hook}</span>
                        <span className="mt-0.5 block truncate text-[11px] font-semibold uppercase tracking-wider 2xl:hidden" style={{ color: art.to }}>
                          {categoryName(l.categoryIndex, lang)}
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="hidden max-w-[170px] px-2 py-2.5 2xl:table-cell">
                    <span className="block truncate text-[13px] font-semibold" style={{ color: art.to }} title={categoryName(l.categoryIndex, lang)}>
                      {categoryName(l.categoryIndex, lang)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-right">
                    {l.quality !== null ? (
                      <span className="font-mono font-extrabold" style={{ color: l.quality >= 85 ? "#2ee6a8" : l.quality >= 70 ? "#f5c451" : "#ff6b9d" }}>
                        {l.quality}<span className="text-[11px] font-semibold text-slate-500">/100</span>
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">{t("explore.qualityNA")}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-right font-mono text-[13px] font-bold text-slate-100">{fmt(l.price.l1)}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-right font-mono text-[13px] font-bold text-slate-100">{fmt(l.price.l2)}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-right">
                    <span className="inline-block rounded-full border border-white/15 bg-white/[.05] px-2.5 py-1 font-mono text-[13px] font-extrabold text-white">{fmt(l.price.full)}</span>
                  </td>
                  <td className="hidden max-w-[180px] px-2 py-2.5 2xl:table-cell">
                    <span className="flex min-w-0 items-center gap-2">
                      <SellerAvatar label={l.sellerAddress ?? l.sellerLabel} size={26} />
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate text-[13px] font-semibold text-slate-100">{l.sellerLabel}</span>
                        {l.sellerAddress && <span className="block truncate font-mono text-[11px] text-slate-500">{shortAddr(l.sellerAddress)}</span>}
                      </span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5"><StatusBadge status={l.status} /></td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right text-[13px] text-slate-400">
                    {listedLabel(l.createdAt, lang, t("explore.listedNA"))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
