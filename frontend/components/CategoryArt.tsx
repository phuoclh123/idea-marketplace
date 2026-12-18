"use client";
import { categoryName } from "@/lib/categories";
import { useLang } from "@/lib/i18n";

/** Per-category visual identity: gradient pair + a simple stroke icon (24×24). */
export const CATEGORY_ART: { from: string; to: string; glow: string; path: string }[] = [
  { from: "#6d7cff", to: "#22d3ee", glow: "rgba(109,124,255,.55)", path: "M9 9h6v6H9zM5 5h14v14H5zM12 2v3M12 19v3M2 12h3M19 12h3" }, // AI cpu
  { from: "#f5c451", to: "#f97316", glow: "rgba(245,196,81,.5)", path: "M8 8h8v8H8zM4 4h4v4H4zM16 4h4v4h-4zM4 16h4v4H4zM16 16h4v4h-4z" }, // blockchain blocks
  { from: "#9b5cff", to: "#ff6b9d", glow: "rgba(155,92,255,.55)", path: "M7 8h10a5 5 0 0 1 5 5c0 2.8-2.2 5-5 5-1.4 0-2.6-.6-3.5-1.5h-3C9.6 17.4 8.4 18 7 18a5 5 0 0 1-5-5 5 5 0 0 1 5-5zM7 11v4M5 13h4M16.5 11.5h.01M18.5 14.5h.01" }, // gamepad
  { from: "#38bdf8", to: "#818cf8", glow: "rgba(56,189,248,.5)", path: "M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M20.5 9.5c1.2 1 1.2 2.6-.2 4.6C17.6 18 12.6 20.7 8.4 20.4c-2.4-.2-4-1.3-4.4-3C3.5 15 5.6 11.6 9.2 9M3.5 14.5C2.3 13.5 2.3 11.9 3.7 9.9 6.4 6 11.4 3.3 15.6 3.6c2.4.2 4 1.3 4.4 3 .5 2.4-1.6 5.8-5.2 8.4" }, // orbit
  { from: "#2ee6a8", to: "#22d3ee", glow: "rgba(46,230,168,.5)", path: "M12 20s-7-4.6-9.3-9A5.2 5.2 0 0 1 12 6.4 5.2 5.2 0 0 1 21.3 11C19 15.4 12 20 12 20zM4 12h4l2-3 3 6 2-3h5" }, // health
  { from: "#fb923c", to: "#f43f5e", glow: "rgba(251,146,60,.5)", path: "M3 21V10l6 4v-4l6 4V6h6v15zM3 21h18M8 17h.01M13 17h.01M18 17h.01" }, // factory
  { from: "#34d399", to: "#0ea5e9", glow: "rgba(52,211,153,.5)", path: "M2 16c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M2 20c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M12 3c3 3.5 3 7 0 10-3-3-3-6.5 0-10z" }, // ocean/agri
  { from: "#f5c451", to: "#2ee6a8", glow: "rgba(245,196,81,.5)", path: "M3 9l9-6 9 6M4 9v10M9.5 9v10M14.5 9v10M20 9v10M2 21h20M2 9h20" }, // bank
  { from: "#ff6b9d", to: "#9b5cff", glow: "rgba(255,107,157,.5)", path: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM10 9l5 3-5 3z" }, // creator play
  { from: "#60a5fa", to: "#a78bfa", glow: "rgba(96,165,250,.5)", path: "M4 4a2 2 0 0 1 2-2h14v18H6a2 2 0 0 0-2 2zM4 20a2 2 0 0 1 2-2h14M9 7h6" }, // book
  { from: "#22d3ee", to: "#6d7cff", glow: "rgba(34,211,238,.5)", path: "M4 21V8h7v13M11 21V3h9v18M2 21h20M7 12h.01M7 16h.01M15 8h.01M15 12h.01M15 16h.01" }, // city
  { from: "#f472b6", to: "#fb923c", glow: "rgba(244,114,182,.5)", path: "M5 8h14l-1.2 12a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8zM8.5 10V6a3.5 3.5 0 0 1 7 0v4" }, // consumer bag
  { from: "#2ee6a8", to: "#6d7cff", glow: "rgba(46,230,168,.5)", path: "M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6zM9 12l2 2 4-4" }, // shield
  { from: "#818cf8", to: "#f472b6", glow: "rgba(129,140,248,.55)", path: "M5 15c-1.5 1.2-2 5-2 5s3.8-.5 5-2M14 4c3-2 7-2 7-2s0 4-2 7l-8 8H6v-5zM14.5 9.5h.01" }, // rocket
  { from: "#facc15", to: "#ff6b9d", glow: "rgba(250,204,21,.5)", path: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9z" }, // sparkles
];

export function categoryArt(index: number) {
  return CATEGORY_ART[index] ?? CATEGORY_ART[0];
}

export function CategoryIcon({ index, className = "h-6 w-6" }: { index: number; className?: string }) {
  const art = categoryArt(index);
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={art.path} />
    </svg>
  );
}

/**
 * Rich CSS/SVG thumbnail for a sealed idea: category gradient, orbit rings,
 * grid pattern, a big frosted lock medallion and the category icon.
 * `variant` changes the motif for the detail-page gallery.
 */
export default function CategoryArt({
  index, seed = 0, variant = 0, className = "", label, compact = false,
}: { index: number; seed?: number; variant?: number; className?: string; label?: string; compact?: boolean }) {
  const { lang, t } = useLang();
  const art = categoryArt(index);
  const gid = `art-${index}-${seed}-${variant}`;
  const rot = ((seed * 37) % 40) - 20;
  return (
    <div className={`relative overflow-hidden ${className}`} role="img" aria-label={label ?? categoryName(index, lang) ?? t("art.ariaFallback")}>
      <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${art.from}33 0%, #0d1430 52%, ${art.to}40 115%)` }} />
      <div className="grid-pattern absolute inset-0 opacity-80" />
      <div className="absolute -right-10 -top-14 h-44 w-44 rounded-full blur-3xl" style={{ background: art.glow, opacity: 0.5 }} />
      <div className="absolute -bottom-16 -left-8 h-40 w-40 rounded-full blur-3xl" style={{ background: art.from, opacity: 0.28 }} />
      <svg viewBox="0 0 320 180" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={art.from} />
            <stop offset="100%" stopColor={art.to} />
          </linearGradient>
        </defs>
        <g transform={`rotate(${rot} 160 90)`} opacity="0.5">
          <ellipse cx="160" cy="90" rx="128" ry="46" fill="none" stroke={`url(#${gid})`} strokeWidth="1.2" strokeDasharray="5 7" />
          <ellipse cx="160" cy="90" rx="92" ry="66" fill="none" stroke={`url(#${gid})`} strokeWidth="1" opacity="0.65" />
          <circle cx="288" cy="90" r="4" fill={art.to} />
          <circle cx="68" cy="90" r="3" fill={art.from} />
        </g>
        {variant === 1 && (
          <g opacity="0.85">
            {[0, 1, 2].map((i) => (
              <rect key={i} x={196 + i * 10} y={34 + i * 26} width="86" height="18" rx="6"
                fill="rgba(255,255,255,.06)" stroke={`url(#${gid})`} strokeWidth="1.2" />
            ))}
          </g>
        )}
        {variant === 2 && (
          <g fontFamily="ui-monospace, monospace" fontSize="11" fill="rgba(226,232,240,.5)">
            <text x="198" y="52">0x{((seed * 7919) % 65535).toString(16).padStart(4, "0")}…{t("art.sealed")}</text>
            <text x="198" y="74">{t("art.hashCommitted")}</text>
            <text x="198" y="96">{t("art.bid")}</text>
          </g>
        )}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative">
          <div className="absolute inset-0 -m-4 rounded-full blur-2xl" style={{ background: art.glow, opacity: 0.55 }} />
          <div className={`relative flex ${compact ? "h-11 w-11 rounded-2xl" : "h-20 w-20 rounded-[1.4rem]"} items-center justify-center border border-white/25 bg-white/[.08] shadow-card backdrop-blur-md transition duration-500 group-hover:scale-105 group-hover:-rotate-3`}>
            <span style={{ color: art.to }}><CategoryIcon index={index} className={compact ? "h-6 w-6" : "h-10 w-10"} /></span>
            <span className={`absolute -bottom-2 -right-2 flex ${compact ? "h-5 w-5" : "h-7 w-7"} items-center justify-center rounded-full border border-white/25 bg-ink2 text-gold shadow-glow`}>
              <svg viewBox="0 0 24 24" className={compact ? "h-2.5 w-2.5" : "h-3.5 w-3.5"} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            </span>
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/45 to-transparent" />
    </div>
  );
}
