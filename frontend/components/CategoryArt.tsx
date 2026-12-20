"use client";
import { useId } from "react";
import { categoryName } from "@/lib/categories";
import { useLang } from "@/lib/i18n";

/**
 * Category identity: one restrained jewel-tone gradient per category
 * (from -> to), shared by the homepage tiles, Explore filters, Submit
 * picker and idea thumbnails so a category reads the same everywhere.
 * Saturation stays moderate against the navy surface — colour identifies,
 * it does not shout.
 */
const CATEGORY_PALETTES: [string, string][] = [
  ["#8B7CF6", "#22D3EE"], // AI & Emerging Technology — violet -> cyan
  ["#22D3EE", "#3B82F6"], // Blockchain & Web3 — cyan -> blue
  ["#F472B6", "#A78BFA"], // Gaming & Entertainment — pink -> violet
  ["#818CF8", "#38BDF8"], // Space & Deep Science — indigo -> sky
  ["#FB7185", "#FB923C"], // Healthcare & Biotechnology — rose -> orange
  ["#FBBF24", "#F97316"], // Industry & Manufacturing — amber -> orange
  ["#34D399", "#22D3EE"], // Agriculture & Ocean Economy — emerald -> cyan
  ["#FACC15", "#34D399"], // Finance & Banking — gold -> emerald
  ["#E879F9", "#8B7CF6"], // Creator Economy & Media — fuchsia -> violet
  ["#38BDF8", "#818CF8"], // Education & Knowledge — sky -> indigo
  ["#2DD4BF", "#38BDF8"], // Smart City & Infrastructure — teal -> sky
  ["#FB923C", "#FACC15"], // Consumer Products & Lifestyle — coral -> amber
  ["#A3E635", "#2DD4BF"], // Cybersecurity & Privacy — lime -> teal
  ["#FB923C", "#F43F5E"], // Aerospace & Defense — orange -> rose
  ["#E879F9", "#FBBF24"], // Crazy Ideas — fuchsia -> amber
];

function hexGlow(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

const CATEGORY_PATHS: string[] = [
  "M9 9h6v6H9zM5 5h14v14H5zM12 2v3M12 19v3M2 12h3M19 12h3", // AI cpu
  "M8 8h8v8H8zM4 4h4v4H4zM16 4h4v4h-4zM4 16h4v4H4zM16 16h4v4h-4z", // blockchain blocks
  "M7 8h10a5 5 0 0 1 5 5c0 2.8-2.2 5-5 5-1.4 0-2.6-.6-3.5-1.5h-3C9.6 17.4 8.4 18 7 18a5 5 0 0 1-5-5 5 5 0 0 1 5-5zM7 11v4M5 13h4M16.5 11.5h.01M18.5 14.5h.01", // gamepad
  "M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M20.5 9.5c1.2 1 1.2 2.6-.2 4.6C17.6 18 12.6 20.7 8.4 20.4c-2.4-.2-4-1.3-4.4-3C3.5 15 5.6 11.6 9.2 9M3.5 14.5C2.3 13.5 2.3 11.9 3.7 9.9 6.4 6 11.4 3.3 15.6 3.6c2.4.2 4 1.3 4.4 3 .5 2.4-1.6 5.8-5.2 8.4", // orbit
  "M12 20s-7-4.6-9.3-9A5.2 5.2 0 0 1 12 6.4 5.2 5.2 0 0 1 21.3 11C19 15.4 12 20 12 20zM4 12h4l2-3 3 6 2-3h5", // health
  "M3 21V10l6 4v-4l6 4V6h6v15zM3 21h18M8 17h.01M13 17h.01M18 17h.01", // factory
  "M2 16c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M2 20c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M12 3c3 3.5 3 7 0 10-3-3-3-6.5 0-10z", // ocean/agri
  "M3 9l9-6 9 6M4 9v10M9.5 9v10M14.5 9v10M20 9v10M2 21h20M2 9h20", // bank
  "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM10 9l5 3-5 3z", // creator play
  "M4 4a2 2 0 0 1 2-2h14v18H6a2 2 0 0 0-2 2zM4 20a2 2 0 0 1 2-2h14M9 7h6", // book
  "M4 21V8h7v13M11 21V3h9v18M2 21h20M7 12h.01M7 16h.01M15 8h.01M15 12h.01M15 16h.01", // city
  "M5 8h14l-1.2 12a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8zM8.5 10V6a3.5 3.5 0 0 1 7 0v4", // consumer bag
  "M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6zM9 12l2 2 4-4", // shield
  "M5 15c-1.5 1.2-2 5-2 5s3.8-.5 5-2M14 4c3-2 7-2 7-2s0 4-2 7l-8 8H6v-5zM14.5 9.5h.01", // rocket
  "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9z", // sparkles
];

export const CATEGORY_ART: { from: string; to: string; glow: string; path: string }[] =
  CATEGORY_PATHS.map((path, i) => {
    const [from, to] = CATEGORY_PALETTES[i % CATEGORY_PALETTES.length];
    return { from, to, glow: hexGlow(from, 0.35), path };
  });

export function categoryArt(index: number) {
  return CATEGORY_ART[index] ?? CATEGORY_ART[0];
}

export function CategoryIcon({ index, className = "h-6 w-6" }: { index: number; className?: string }) {
  const art = categoryArt(index);
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={`url(#cat-${gid})`} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <defs>
        <linearGradient id={`cat-${gid}`} x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={art.from} />
          <stop offset="100%" stopColor={art.to} />
        </linearGradient>
      </defs>
      <path d={art.path} />
    </svg>
  );
}

/**
 * Editorial diagonal thumbnail for a sealed idea (sample 4, chosen
 * 2026-12-20): navy field, a diagonal wash of the category gradient on
 * the right, a large faint idea number top-left, the category name
 * bottom-left and a large frameless gradient icon offset right.
 * No orbit rings / grid — they read as visual noise at card size.
 * `compact` (list rows, gallery thumbs) drops the number and name so
 * nothing clips at small sizes; `showCategory=false` is for surfaces
 * that already overlay their own category/sealed pills (detail, submit
 * preview). `variant` adds a small abstract motif for the gallery.
 */
export default function CategoryArt({
  index, seed = 0, variant = 0, className = "", label, compact = false, showCategory = true, large = false, small = false, isDemo = false, centered = false,
}: { index: number; seed?: number; variant?: number; className?: string; label?: string; compact?: boolean; showCategory?: boolean; large?: boolean; small?: boolean; isDemo?: boolean; centered?: boolean }) {
  const { lang, t } = useLang();
  const art = categoryArt(index);
  const name = categoryName(index, lang);

  // Small grid (sample B, chosen 2026-12-20): two equal 50/50 columns —
  // left category name + #id · sealed + DEMO stacked and vertically
  // centred, right icon centred in its half, hairline divider between.
  // The large-grid editorial layout (faint number, bottom-left name)
  // unbalanced the 112px frame, so it is not reused here.
  if (small) {
    return (
      <div className={`relative overflow-hidden bg-[#0E1626] ${className}`} role="img" aria-label={label ?? name ?? t("art.ariaFallback")}>
        <div
          className="absolute inset-0 transition duration-300 group-hover:brightness-125"
          style={{ background: `linear-gradient(115deg, transparent 56%, ${hexGlow(art.from, 0.3)} 56.2%, ${hexGlow(art.to, 0.2)})` }}
        />
        <div className="absolute inset-0 grid grid-cols-2">
          <div className="flex min-w-0 flex-col justify-center gap-2 px-[18px]">
            {name && <span className="line-clamp-2 text-[15px] font-extrabold leading-[1.3] text-slate-100">{name}</span>}
            <span className="whitespace-nowrap font-mono text-[11px] tracking-[.03em] text-[#7E8CA3]">
              #{seed} · <span className="uppercase">{t("card.sealed")}</span>
            </span>
            {isDemo && (
              <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-gold/45 bg-gold/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[.08em] text-gold">
                <span className="h-[5px] w-[5px] rounded-full bg-gold" /> {t("ui.demo")}
              </span>
            )}
          </div>
          <div className="relative flex items-center justify-center">
            <span aria-hidden className="absolute bottom-[18px] left-0 top-[18px] w-px bg-gradient-to-b from-transparent via-[#344158] to-transparent" />
            <div
              className="transition duration-300 group-hover:scale-105"
              style={{ filter: `drop-shadow(0 8px 18px ${hexGlow(art.from, 0.6)})` }}
            >
              <CategoryIcon index={index} className="h-[52px] w-[52px]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#0E1626] ${className}`} role="img" aria-label={label ?? name ?? t("art.ariaFallback")}>
      {/* diagonal category wash, editorial split at 56% (42% in the
          small list thumb so the wash covers the tile evenly) */}
      <div
        className="absolute inset-0 transition duration-300 group-hover:brightness-125"
        style={{ background: `linear-gradient(115deg, transparent ${centered ? 42 : 56}%, ${hexGlow(art.from, 0.3)} ${centered ? 42.2 : 56.2}%, ${hexGlow(art.to, 0.2)})` }}
      />
      {!compact && seed > 0 && (
        <span aria-hidden className={`absolute left-3.5 top-0 select-none font-extrabold leading-none tracking-tighter text-white/[.055] ${large ? "text-[7.5rem]" : "text-[4.75rem]"}`}>
          {String(seed).padStart(2, "0")}
        </span>
      )}
      {variant === 1 && (
        <span aria-hidden className={`absolute flex flex-col gap-1.5 ${compact ? "bottom-3 left-3" : "bottom-16 left-6"}`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className="block h-[7px] rounded-full border border-[#344158] bg-white/[.04]" style={{ width: 44 - i * 9 }} />
          ))}
        </span>
      )}
      {variant === 2 && (
        <span aria-hidden className={`absolute grid grid-cols-6 gap-[3px] ${compact ? "bottom-3 left-3" : "bottom-16 left-6"}`}>
          {Array.from({ length: 18 }).map((_, i) => (
            <span
              key={i}
              className="block h-[7px] w-[7px] rounded-[2px]"
              style={{ background: (seed + i) % 3 === 0 ? hexGlow(art.from, 0.55) : "rgba(113,128,150,.28)" }}
            />
          ))}
        </span>
      )}
      {!compact && showCategory && name && (
        <span className="absolute bottom-5 left-5 max-w-[44%] text-[17px] font-extrabold leading-[1.3] text-slate-100">
          {name}
        </span>
      )}
      <div
        className={`absolute top-1/2 -translate-y-1/2 transition duration-300 group-hover:scale-105 ${centered ? "left-1/2 -translate-x-1/2" : compact ? "right-3" : large ? "right-14" : "right-7"}`}
        style={{ filter: `drop-shadow(0 10px 22px ${hexGlow(art.from, 0.65)})` }}
      >
        <CategoryIcon index={index} className={centered ? "h-[26px] w-[26px]" : compact ? "h-9 w-9" : large ? "h-32 w-32" : "h-20 w-20"} />
      </div>
    </div>
  );
}
