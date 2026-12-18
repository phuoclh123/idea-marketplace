"use client";
import { useLang } from "@/lib/i18n";
import { WHITEPAPER } from "@/lib/whitepaper";

export default function Whitepaper() {
  const { lang } = useLang();
  const wp = WHITEPAPER[lang] ?? WHITEPAPER.en;
  return (
    <div className="mx-auto max-w-3xl">
      <section className="relative overflow-hidden rounded-[1.8rem] border border-white/10 bg-gradient-to-br from-panel2/80 via-ink2 to-[#0d2130] px-5 py-9 shadow-card sm:px-8">
        <div className="grid-pattern absolute inset-0" />
        <div className="relative">
          <h1 className="text-3xl font-extrabold text-white sm:text-4xl">{wp.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">{wp.sub}</p>
        </div>
      </section>
      <div className="mt-6 grid gap-4">
        {wp.sections.map((s) => (
          <section key={s.title} className="glass card rounded-3xl p-5 sm:p-6">
            <h2 className="flex flex-wrap items-center gap-2 text-base font-extrabold text-white">
              {s.title}
              {s.soon && <span className="rounded-full border border-gold/40 bg-gold/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-gold">{wp.soonLabel}</span>}
            </h2>
            {s.body.map((p, i) => <p key={i} className="mt-2 text-sm leading-relaxed text-slate-400">{p}</p>)}
          </section>
        ))}
      </div>
    </div>
  );
}
