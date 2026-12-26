"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CategoryArt, { categoryArt } from "./CategoryArt";
import { DemoBadge, SellerAvatar, StatusBadge, shortAddr } from "./ui";
import { formatListingPrice, listingHref, type Listing } from "@/lib/listing";
import { categoryName } from "@/lib/categories";
import { useLang } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";

export type ViewMode = "grid-large" | "grid-small" | "list";
export type ListSortColumn = "newest" | "score" | "l1" | "l2" | "full";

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
    <div className="flex shrink-0 items-center gap-1 rounded-2xl border border-[#273247] bg-[#141B2B] p-1" role="radiogroup" aria-label={t("explore.viewModeAria")}>
      {opts.map((o) => (
        <button key={o.key} role="radio" aria-checked={value === o.key} aria-label={o.label} title={o.label}
          onClick={() => onChange(o.key)}
          className={`flex h-11 w-11 items-center justify-center rounded-2xl transition duration-200 ${value === o.key ? "bg-[#7C5CFF] text-white" : "text-[#A5B1C2] hover:bg-[#1A2338] hover:text-white"}`}>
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
    if (col === "score") return sort === "score" ? " ↓" : "";
    if (level !== col) return "";
    return sort === "price-asc" ? " ↑" : sort === "price-desc" ? " ↓" : "";
  };
  const thBtn = (col: ListSortColumn, label: string, align = "text-right") => (
    <button onClick={() => onSortColumn(col)}
      className={`whitespace-nowrap font-bold uppercase tracking-wider transition hover:text-white ${align} ${arrow(col) ? "text-[#B7A6FF]" : ""}`}
      aria-label={`${t("explore.sortBy")}: ${label}`}>
      {label}<span aria-hidden>{arrow(col) || " ↕"}</span>
    </button>
  );

  return (
    <div className="max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#273247] bg-[#141B2B]">
      <div className="grid gap-2.5 p-3 sm:hidden">
        {listings.map((l) => (
          <Link key={`m-${l.version ?? "v2"}-${l.id}`} href={listingHref(l)} className="block rounded-2xl border border-[#273247] bg-[#111827] p-4">
            <span className="flex items-center justify-between gap-3">
              <span className="font-mono text-sm font-bold text-white">{l.version === "v3" ? `#V3-${l.id}` : `#${l.id}`}</span>
              <span className="text-[13px] font-semibold text-[#B8AEFF]">{l.publicScore !== null ? `${l.publicScore}/100` : "—"}</span>
            </span>
            <span className="mt-1.5 block text-sm leading-relaxed text-[#D6DEE9]">{l.hook}</span>
            <span className="mt-2 block text-[13px] text-[#A5B1C2]">{categoryName(l.categoryIndex, lang)}</span>
          </Link>
        ))}
      </div>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#273247] text-[12.5px] text-[#7E8CA3]">
              <th scope="col" className="px-4 py-3 text-left">{thBtn("newest", t("explore.colIdea"), "text-left")}</th>
              <th scope="col" className="hidden px-2 py-3 text-left font-bold uppercase tracking-wider 2xl:table-cell">{t("explore.colCategory")}</th>
              <th scope="col" className="px-2 py-3 text-right">{thBtn("score", t("explore.colScore"))}</th>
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
              return (
                <tr key={`${l.version ?? "v2"}-${l.id}`} onClick={() => router.push(l.version === "v3" ? `/idea/${l.id}?v=3` : `/idea/${l.id}`)}
                  className="group cursor-pointer border-b border-[#273247]/60 transition last:border-0 hover:bg-[#1A2338]"
                  aria-label={t("card.viewAria", { id: l.id })}>
                  <td className="max-w-[235px] px-4 py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border"
                        style={{ borderColor: categoryArt(l.categoryIndex).glow }}
                      >
                        <CategoryArt index={l.categoryIndex} seed={l.id} compact centered className="h-full w-full" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <Link href={l.version === "v3" ? `/idea/${l.id}?v=3` : `/idea/${l.id}`} onClick={(e) => e.stopPropagation()}
                            className="shrink-0 font-mono text-[13px] font-semibold text-white group-hover:text-[#B7A6FF]">
                            {l.version === "v3" ? `#V3-${l.id}` : `#${l.id}`}
                          </Link>
                          {l.isDemo && <DemoBadge />}{l.version === "v3" && <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300">V3 cUSDC</span>}
                        </span>
                        <span className="mt-0.5 block truncate text-[13px] leading-snug text-[#A5B1C2]" title={l.hook}>{l.hook}</span>
                        <span className="mt-0.5 block truncate text-[12.5px] font-medium uppercase tracking-wider text-[#7E8CA3] 2xl:hidden">
                          {categoryName(l.categoryIndex, lang)}
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="hidden max-w-[170px] px-2 py-2.5 2xl:table-cell">
                    <span className="block truncate text-[13px] font-medium text-[#A5B1C2]" title={categoryName(l.categoryIndex, lang)}>
                      {categoryName(l.categoryIndex, lang)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-right">
                    {l.publicScore !== null ? (
                      <span className="font-mono font-semibold text-white">
                        {l.publicScore}<span className="text-[12.5px] font-normal text-[#7E8CA3]">/100</span>
                      </span>
                    ) : (
                      <span className="text-xs text-[#7E8CA3]">{t("explore.publicScoreNA")}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-right font-mono text-[13px] font-medium text-white">{formatListingPrice(l, l.price.l1, fmt)}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-right font-mono text-[13px] font-medium text-white">{formatListingPrice(l, l.price.l2, fmt)}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-right">
                    <span className="inline-block rounded-full border border-[#344158] bg-[#1A2338] px-2.5 py-1 font-mono text-[13px] font-semibold text-white">{formatListingPrice(l, l.price.full, fmt)}</span>
                  </td>
                  <td className="hidden max-w-[180px] px-2 py-2.5 2xl:table-cell">
                    <span className="flex min-w-0 items-center gap-2">
                      <SellerAvatar label={l.sellerAddress ?? l.sellerLabel} size={26} />
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate text-[13px] font-medium text-white">{l.sellerLabel}</span>
                        {l.sellerAddress && <span className="block truncate font-mono text-[12.5px] text-[#7E8CA3]">{shortAddr(l.sellerAddress)}</span>}
                      </span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5"><StatusBadge status={l.status} /></td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right text-[13px] text-[#A5B1C2]">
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
