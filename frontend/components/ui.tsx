"use client";
import type { ReactNode } from "react";
import { useLang } from "@/lib/i18n";

export function DemoBadge() {
  const { t } = useLang();
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 text-[12.5px] font-semibold uppercase tracking-widest text-gold">
      <span className="h-1.5 w-1.5 rounded-full bg-gold" /> {t("ui.demo")}
    </span>
  );
}

export function StatusBadge({ status }: { status: "active" | "sold" | "inactive" }) {
  const { t } = useLang();
  const map = {
    active: "border-mint/30 bg-mint/10 text-mint",
    sold: "border-border-strong bg-elevated text-fg2",
    inactive: "border-border bg-card text-fg3",
  } as const;
  const label = { active: t("ui.statusActive"), sold: t("ui.statusSold"), inactive: t("ui.statusInactive") } as const;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[12.5px] font-semibold uppercase tracking-widest ${map[status]}`}>
      {status === "active" && <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden />}
      {label[status]}
    </span>
  );
}

/** Public-data score as a slim progress bar — never a ring overlaying artwork. */
export function PublicScoreBar({ score, className = "" }: { score: number; className?: string }) {
  const { t } = useLang();
  const pct = Math.max(0, Math.min(100, score));
  return (
    <div className={className} title={t("ui.publicScoreTitle", { score })}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[12.5px] font-semibold uppercase tracking-widest text-fg3">{t("ui.publicScore")}</span>
        <span className="text-sm font-bold text-fg">{score}<span className="text-fg3">/100</span></span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-elevated" role="progressbar"
        aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label={t("ui.publicScore")}>
        <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Restrained gray–violet avatar; hash only picks among neutral pairs. */
const AVATAR_PAIRS: [string, string][] = [
  ["#2A3350", "#3B3566"],
  ["#232B3D", "#344158"],
  ["#2E2A4A", "#453D6E"],
  ["#1B2435", "#2F3A52"],
  ["#262E47", "#3A4470"],
  ["#2B2A44", "#3F3B5C"],
];

export function SellerAvatar({ label, size = 34 }: { label: string; size?: number }) {
  let h = 0;
  for (let i = 0; i < label.length; i++) h = (h * 31 + label.charCodeAt(i)) >>> 0;
  const [from, to] = AVATAR_PAIRS[h % AVATAR_PAIRS.length];
  const initials = label.replace(/^0x/, "").slice(0, 2).toUpperCase();
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full border border-white/10 font-semibold text-fg"
      style={{ width: size, height: size, fontSize: size * 0.34, background: `linear-gradient(135deg, ${from}, ${to})` }}
      aria-hidden>
      {initials}
    </span>
  );
}

export function SkeletonCard() {
  return (
    <div className="glass overflow-hidden rounded-2xl" aria-hidden>
      <div className="skeleton h-40" />
      <div className="space-y-3 p-5">
        <div className="skeleton h-3 w-1/3 rounded-full" />
        <div className="skeleton h-4 w-full rounded-full" />
        <div className="skeleton h-4 w-4/5 rounded-full" />
        <div className="skeleton h-9 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="glass relative overflow-hidden rounded-2xl px-6 py-14 text-center">
      <div className="grid-pattern absolute inset-0" />
      <div className="relative mx-auto max-w-md">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-elevated text-fg2">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" />
          </svg>
        </div>
        <h3 className="text-base font-semibold text-fg">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-fg2">{body}</p>
        {action && <div className="mt-5 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}

export function ErrorState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-rose2/30 bg-rose2/[.05] px-6 py-12 text-center">
      <div className="relative mx-auto max-w-md">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-rose2/30 bg-rose2/10 text-rose2">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 4 2.8 20h18.4z" /><path d="M12 10v4.5M12 17.4h.01" />
          </svg>
        </div>
        <h3 className="text-base font-semibold text-fg">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-fg2">{body}</p>
        {action && <div className="mt-5 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}

export const shortAddr = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "—");
