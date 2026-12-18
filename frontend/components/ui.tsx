"use client";
import type { ReactNode } from "react";
import { useLang } from "@/lib/i18n";

export function DemoBadge() {
  const { t } = useLang();
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-amber-300">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-300" /> {t("ui.demo")}
    </span>
  );
}

export function StatusBadge({ status }: { status: "active" | "sold" | "inactive" }) {
  const { t } = useLang();
  const map = {
    active: "border-mint/40 bg-mint/10 text-mint",
    sold: "border-violet2/50 bg-violet2/15 text-violet-300",
    inactive: "border-white/15 bg-white/5 text-slate-400",
  } as const;
  const label = { active: t("ui.statusActive"), sold: t("ui.statusSold"), inactive: t("ui.statusInactive") } as const;
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${map[status]}`}>{label[status]}</span>;
}

export function QualityRing({ score, size = 52 }: { score: number; size?: number }) {
  const { t } = useLang();
  const r = 20;
  const c = 2 * Math.PI * r;
  const filled = Math.max(0, Math.min(100, score)) / 100;
  const color = score >= 85 ? "#2ee6a8" : score >= 70 ? "#f5c451" : "#ff6b9d";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} title={t("ui.qualityTitle", { score })}>
      <svg viewBox="0 0 48 48" className="h-full w-full -rotate-90">
        <circle cx="24" cy="24" r={r} fill="rgba(7,11,24,.72)" stroke="rgba(255,255,255,.12)" strokeWidth="4" />
        <circle cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={`${c * filled} ${c}`} style={{ filter: `drop-shadow(0 0 5px ${color})` }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-sm font-extrabold text-white">{score}</span>
        <span className="text-[8px] font-semibold uppercase tracking-wider text-slate-400">{t("ui.quality")}</span>
      </div>
    </div>
  );
}

export function SellerAvatar({ label, size = 34 }: { label: string; size?: number }) {
  let h = 0;
  for (let i = 0; i < label.length; i++) h = (h * 31 + label.charCodeAt(i)) % 360;
  const initials = label.replace(/^0x/, "").slice(0, 2).toUpperCase();
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full border border-white/25 font-extrabold text-white shadow-card"
      style={{ width: size, height: size, fontSize: size * 0.34, background: `linear-gradient(135deg, hsl(${h} 85% 58%), hsl(${(h + 70) % 360} 85% 46%))` }}
      aria-hidden>
      {initials}
    </span>
  );
}

export function SkeletonCard() {
  return (
    <div className="glass overflow-hidden rounded-3xl" aria-hidden>
      <div className="skeleton h-40" />
      <div className="space-y-3 p-5">
        <div className="skeleton h-3 w-1/3 rounded-full" />
        <div className="skeleton h-4 w-full rounded-full" />
        <div className="skeleton h-4 w-4/5 rounded-full" />
        <div className="skeleton h-9 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="glass relative overflow-hidden rounded-3xl px-6 py-14 text-center">
      <div className="grid-pattern absolute inset-0" />
      <div className="relative mx-auto max-w-md">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/[.05] text-3xl text-accent shadow-glow">⌕</div>
        <h3 className="text-lg font-bold text-white">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">{body}</p>
        {action && <div className="mt-5 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}

export function ErrorState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-amber-300/30 bg-amber-400/[.06] px-6 py-12 text-center">
      <div className="relative mx-auto max-w-md">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/30 bg-amber-400/10 text-3xl text-amber-300">⚠</div>
        <h3 className="text-lg font-bold text-amber-200">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-amber-100/70">{body}</p>
        {action && <div className="mt-5 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}

export const shortAddr = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "—");
