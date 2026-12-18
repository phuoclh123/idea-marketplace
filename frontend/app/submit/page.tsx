"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useAccount, useReadContract, useWriteContract } from "wagmi";
import { formatEther, parseEther } from "viem";
import { CATEGORIES, categoryName } from "@/lib/categories";
import { CONTRACTS_DEPLOYED, REGISTRY_ADDRESS, registryAbi } from "@/lib/contracts";
import { encryptDocument, hookHash } from "@/lib/crypto";
import CategoryArt, { CategoryIcon, categoryArt } from "@/components/CategoryArt";
import { SellerAvatar, shortAddr } from "@/components/ui";
import { useLang } from "@/lib/i18n";

const FIELDS = ["Idea title (Level 1, encrypted)", "Safe public hook (Level 0)", "Current situation", "Consequences", "Root cause", "Proposed solution", "How it works", "Market opportunity", "Execution roadmap", "Long-term vision"] as const;


const STEPS = [
  { nameKey: "submit.step0", fields: [0, 1] },
  { nameKey: "submit.step1", fields: [2, 3, 4] },
  { nameKey: "submit.step2", fields: [5, 6, 7, 8, 9] },
  { nameKey: "submit.step3", fields: [] as number[] },
];

type Status =
  | { key: string; vars?: Record<string, string | number>; missingFields?: string[] }
  | { raw: string }
  | null;

export default function Submit() {
  const { lang, t } = useLang();
  const fieldLabel = (f: string) => t(`submit.field${FIELDS.indexOf(f as (typeof FIELDS)[number])}`);
  const { address, isConnected } = useAccount();
  const { writeContractAsync, isPending } = useWriteContract();
  const { data: listingFee } = useReadContract({
    address: REGISTRY_ADDRESS, abi: registryAbi, functionName: "listingFee",
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState(2);
  const [values, setValues] = useState<Record<string, string>>({});
  const [prices, setPrices] = useState({ l1: "0.001", l2: "0.01", full: "0.5" });
  const [status, setStatus] = useState<Status>(null);
  const [phase, setPhase] = useState<0 | 1 | 2 | 3>(0);

  const filled = FIELDS.filter((f) => (values[f] ?? "").trim()).length;
  const progress = Math.round((filled / FIELDS.length) * 100);
  const stepMissing = (s: number) => STEPS[s].fields.map((i) => FIELDS[i]).filter((f) => !(values[f] ?? "").trim());
  const pricesValid = useMemo(() => {
    try {
      return [prices.l1, prices.l2, prices.full].every((p) => p.trim() !== "" && parseEther(p) > 0n);
    } catch { return false; }
  }, [prices]);
  const art = categoryArt(category);
  const hook = (values[FIELDS[1]] ?? "").trim();

  async function submit() {
    try {
      if (!CONTRACTS_DEPLOYED) { setStatus({ key: "submit.statusNotDeployed" }); return; }
      if (!isConnected) { setStatus({ key: "submit.statusConnect" }); return; }
      const missing = FIELDS.filter((f) => !(values[f] ?? "").trim());
      if (missing.length) { setStatus({ key: "submit.statusMissing", missingFields: missing }); return; }
      if (!pricesValid) { setStatus({ key: "submit.statusPrices" }); return; }
      if (listingFee === undefined) { setStatus({ key: "submit.statusFeeLoading" }); return; }
      const document = FIELDS.map((f) => `${f}:\n${values[f] ?? ""}`).join("\n\n");
      const hookText = values[FIELDS[1]] ?? "";
      setPhase(1);
      setStatus({ key: "submit.statusEncrypting" });
      const enc = await encryptDocument(document);
      // MVP ciphertext storage: local vault reference; production uses IPFS/object storage.
      const uri = `local-vault://${enc.contentHash}`;
      localStorage.setItem(uri, JSON.stringify(enc));
      setPhase(2);
      setStatus({ key: "submit.statusListing" });
      const hash = await writeContractAsync({
        address: REGISTRY_ADDRESS!, abi: registryAbi, functionName: "listIdea",
        args: [enc.contentHash, hookHash(hookText), uri, category, parseEther(prices.l1), parseEther(prices.l2), parseEther(prices.full)],
        value: listingFee,
      });
      setPhase(3);
      setStatus({ key: "submit.statusListed", vars: { hash } });
    } catch (e) {
      setPhase(0);
      setStatus(e instanceof Error ? { raw: e.message } : { key: "submit.statusFailed" });
    }
  }

  const field = (f: (typeof FIELDS)[number]) => (
    <label key={f} className="block">
      <span className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-bold text-slate-100">{fieldLabel(f)}</span>
        <span className={`text-[11px] font-semibold ${(values[f] ?? "").trim() ? "text-mint" : "text-slate-500"}`}>
          {(values[f] ?? "").trim() ? t("submit.done") : t("submit.required")} · {t("submit.chars", { count: (values[f] ?? "").length })}
        </span>
      </span>
      <span className="mt-0.5 block text-[12px] text-slate-500">{t(`submit.hint${FIELDS.indexOf(f)}`)}</span>
      <textarea rows={f.includes("title") || f.includes("hook") ? 2 : 4}
        value={values[f] ?? ""} onChange={(e) => setValues({ ...values, [f]: e.target.value })}
        placeholder={f.includes("hook") ? t("submit.hookPlaceholder") : ""}
        className="input mt-2 resize-y leading-relaxed" />
    </label>
  );

  return (
    <div>
      <section className="relative overflow-hidden rounded-[1.8rem] border border-white/10 bg-gradient-to-br from-panel2/80 via-ink2 to-[#0d2130] px-5 py-9 shadow-card sm:px-8">
        <div className="grid-pattern absolute inset-0" />
        <div className="absolute -right-20 -top-28 h-72 w-72 rounded-full bg-mint/20 blur-3xl" />
        <div className="relative">
          <span className="chip chip-on font-bold uppercase tracking-widest">{t("submit.kicker")}</span>
          <h1 className="mt-4 text-3xl font-extrabold text-white sm:text-5xl">{t("submit.title")}</h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-slate-300">{t("submit.subtitle")}</p>
          <div className="mt-6 max-w-2xl">
            <div className="flex justify-between text-xs font-bold uppercase tracking-wider">
              <span className="text-slate-400">{t("submit.completeness")}</span>
              <span className="text-white">{t("submit.fieldsProgress", { filled, total: FIELDS.length, progress })}</span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/[.08]">
              <div className="h-full rounded-full bg-gradient-to-r from-accent via-violet2 to-mint transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* stepper */}
      <ol className="mt-6 grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label={t("submit.stepsAria")}>
        {STEPS.map((s, i) => {
          const done = i < 3 ? stepMissing(i).length === 0 : pricesValid && filled === FIELDS.length;
          const on = step === i;
          return (
            <li key={s.nameKey}>
              <button onClick={() => setStep(i)} aria-current={on ? "step" : undefined}
                className={`flex w-full items-center gap-2.5 rounded-2xl border px-3 py-3 text-left sm:gap-3 sm:px-4 transition duration-300 hover:-translate-y-0.5 ${on ? "border-accent/80 bg-accent/[.14] shadow-glow" : "glass hover:border-accent/40"}`}>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold sm:h-9 sm:w-9 ${done ? "bg-mint/20 text-mint" : on ? "bg-gradient-to-br from-accent to-violet2 text-white" : "bg-white/[.06] text-slate-400"}`}>
                  {done ? "✓" : i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-white sm:text-sm">{t(s.nameKey)}</span>
                  <span className="block text-[11px] text-slate-500">{i < 3 ? t("submit.stepFields", { done: STEPS[i].fields.length - stepMissing(i).length, total: STEPS[i].fields.length }) : t("submit.stepReview")}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 grid items-start gap-6 [&>*]:min-w-0 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* ------- form column ------- */}
        <section className="glass rounded-[1.8rem] p-5 shadow-card sm:p-7">
          {step === 0 && (
            <div className="anim-rise">
              <h2 className="text-lg font-extrabold text-white">{t("submit.step1Title")}</h2>
              <p className="mt-1 text-sm text-slate-400">{t("submit.step1Sub")}</p>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t("submit.categoryAria")}>
                {CATEGORIES.map((c, i) => {
                  const a = categoryArt(i);
                  const on = category === i;
                  return (
                    <button key={c} role="radio" aria-checked={on} onClick={() => setCategory(i)}
                      className={`relative overflow-hidden rounded-2xl border p-3 text-left transition duration-200 hover:-translate-y-0.5 ${on ? "border-accent/80 bg-accent/[.14] shadow-glow" : "border-white/[.08] bg-white/[.03] hover:border-accent/40"}`}>
                      <span style={{ color: a.to }}><CategoryIcon index={i} className="h-6 w-6" /></span>
                      <span className="mt-2 block text-[13px] font-bold leading-snug text-slate-100">{categoryName(i, lang)}</span>
                      {on && <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] font-extrabold text-white">✓</span>}
                    </button>
                  );
                })}
              </div>
              <div className="mt-6 space-y-5">{STEPS[0].fields.map((i) => field(FIELDS[i]))}</div>
            </div>
          )}

          {(step === 1 || step === 2) && (
            <div className="anim-rise">
              <h2 className="text-lg font-extrabold text-white">
                {step === 1 ? t("submit.step2Title") : t("submit.step3Title")}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                {step === 1 ? t("submit.step2Sub") : t("submit.step3Sub")}
              </p>
              <div className="mt-5 space-y-5">{STEPS[step].fields.map((i) => field(FIELDS[i]))}</div>
            </div>
          )}

          {step === 3 && (
            <div className="anim-rise">
              <h2 className="text-lg font-extrabold text-white">{t("submit.step4Title")}</h2>
              <p className="mt-1 text-sm text-slate-400">{t("submit.step4Sub")}</p>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {([
                  ["l1", t("submit.priceL1Label"), t("submit.priceL1Sub")],
                  ["l2", t("submit.priceL2Label"), t("submit.priceL2Sub")],
                  ["full", t("submit.priceFullLabel"), t("submit.priceFullSub")],
                ] as const).map(([k, label, sub]) => (
                  <label key={k} className="block rounded-2xl border border-white/[.09] bg-ink/50 p-4 transition focus-within:border-accent/60">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</span>
                    <span className="mt-2 flex items-baseline gap-1.5">
                      <input value={prices[k]} onChange={(e) => setPrices({ ...prices, [k]: e.target.value })} inputMode="decimal"
                        className="w-full min-w-0 bg-transparent text-xl font-extrabold text-white outline-none" aria-label={t("submit.priceAria", { label })} />
                      <span className="shrink-0 text-xs font-bold text-slate-500">tBNB</span>
                    </span>
                    <span className="mt-1 block text-[11px] text-slate-500">{sub}</span>
                  </label>
                ))}
              </div>
              {!pricesValid && <p className="mt-3 text-sm text-amber-300">{t("submit.pricesInvalid")}</p>}

              <dl className="mt-5 space-y-2 rounded-2xl border border-white/[.08] bg-ink/50 px-4 py-3.5 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("submit.feeLabel")}</dt>
                  <dd className="font-mono font-bold text-white">{listingFee !== undefined ? `${formatEther(listingFee)} tBNB` : t("submit.feeLoading")}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("submit.encryptionLabel")}</dt><dd className="font-semibold text-white">{t("submit.encryptionValue")}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("submit.onchainLabel")}</dt><dd className="font-semibold text-white">{t("submit.onchainValue")}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("submit.sealedLabel")}</dt><dd className="font-semibold text-mint">{t("submit.sealedValue")}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-400">{t("submit.sellerLabel")}</dt>
                  <dd className="font-mono font-bold text-white">{isConnected ? shortAddr(address) : t("submit.walletNotConnected")}</dd></div>
              </dl>

              {filled < FIELDS.length && (
                <p className="mt-4 rounded-xl border border-amber-300/30 bg-amber-400/[.07] px-3.5 py-2.5 text-[13px] text-amber-200">
                  {t("submit.stillMissing", { fields: FIELDS.filter((f) => !(values[f] ?? "").trim()).map(fieldLabel).join(", ") })}
                </p>
              )}

              <ol className="mt-5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" aria-label={t("submit.sealingAria")}>
                {[t("submit.phaseEncrypt"), t("submit.phaseConfirm"), t("submit.phaseListed")].map((label, i) => (
                  <li key={label} className="flex-1">
                    <span className={`block rounded-full px-2 py-1.5 text-center transition duration-300 ${phase > i ? "bg-gradient-to-r from-accent to-violet2 text-white" : "bg-white/[.05] text-slate-500"}`}>{label}</span>
                  </li>
                ))}
              </ol>
              <button onClick={submit} disabled={isPending || phase === 1}
                className="btn-primary mt-4 w-full px-6 py-3.5">
                {phase === 1 ? t("submit.btnEncrypting") : isPending || phase === 2 ? t("submit.btnListing") : t("submit.btnSubmit")}
              </button>
              {phase === 3 && (
                <Link href="/explore" className="btn-ghost mt-3 w-full px-6 py-3 text-sm">{t("submit.seeExplore")}</Link>
              )}
            </div>
          )}

          {status && <p className="mt-5 break-all rounded-xl border border-white/10 bg-ink/60 px-3.5 py-2.5 text-[13px] text-slate-200" role="status">{"raw" in status ? status.raw : t(status.key, { ...status.vars, ...(status.missingFields ? { fields: status.missingFields.map(fieldLabel).join(", ") } : {}) })}</p>}

          <div className="mt-7 flex items-center justify-between gap-3 border-t border-white/[.07] pt-5">
            <button onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} className="btn-ghost px-5 py-2.5 text-sm">{t("submit.back")}</button>
            <span className="text-xs font-semibold text-slate-500">{t("submit.stepOf", { step: step + 1 })}</span>
            {step < 3
              ? <button onClick={() => setStep(step + 1)} className="btn-primary px-5 py-2.5 text-sm">
                  {stepMissing(step).length ? t("submit.continueAnyway") : t("submit.continue")}
                </button>
              : <span className="text-xs font-semibold text-slate-500">{t("submit.finalStep")}</span>}
          </div>
        </section>

        {/* ------- live preview ------- */}
        <aside className="lg:sticky lg:top-32" aria-label={t("submit.previewAria")}>
          <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[.2em] text-slate-400">
            <span className="anim-pulse-ring h-2 w-2 rounded-full bg-mint" /> {t("submit.previewTitle")}
          </p>
          <article className="group glass overflow-hidden rounded-3xl shadow-card">
            <div className="relative">
              <CategoryArt index={category} seed={7} className="h-40 w-full" />
              <span className="absolute left-3 top-3 rounded-full border border-white/20 bg-ink/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest backdrop-blur" style={{ color: art.to }}>
                {categoryName(category, lang)}
              </span>
              <span className="absolute right-3 top-3 rounded-full border border-mint/40 bg-mint/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-mint">{t("submit.active")}</span>
              <span className="absolute bottom-3 left-3 rounded-full bg-ink/70 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-200 backdrop-blur">{t("submit.ideaNew")}</span>
            </div>
            <div className="p-5">
              <p className={`line-clamp-3 min-h-[4.5rem] font-medium leading-relaxed ${hook ? "text-slate-100" : "italic text-slate-500"}`}>
                {hook || t("submit.hookFallback")}
              </p>
              <div className="mt-4 flex min-w-0 items-center gap-2.5">
                <SellerAvatar label={address ?? "you"} size={32} />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-sm font-semibold text-slate-100">{t("submit.youPseudo")}</p>
                  <p className="truncate font-mono text-[11px] text-slate-500">{isConnected ? shortAddr(address) : t("submit.connectToList")}</p>
                </div>
                <span className="ml-auto shrink-0 rounded-full border border-mint/30 bg-mint/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-mint">{t("submit.sealedBadge")}</span>
              </div>
              <div className="mt-4 grid grid-cols-3 divide-x divide-white/[.07] rounded-2xl border border-white/[.08] bg-ink/50 py-2.5 text-center">
                {([[t("submit.previewL1"), prices.l1], [t("submit.previewL2"), prices.l2], [t("submit.previewReserve"), prices.full]] as const).map(([k, v]) => (
                  <div key={k} className="min-w-0 px-1">
                    <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500">{k}</p>
                    <p className="truncate text-sm font-extrabold text-white">{v || "—"} tBNB</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-500">{t("submit.previewNote")}</p>
            </div>
          </article>

          <div className="glass mt-4 rounded-3xl p-5 text-[13px] leading-relaxed text-slate-400">
            <h3 className="text-sm font-extrabold text-white">{t("submit.visibilityTitle")}</h3>
            <ul className="mt-2.5 space-y-1.5">
              <li><span className="font-bold text-mint">{t("submit.publicLabel")}</span> {t("submit.publicText")}</li>
              <li><span className="font-bold text-gold">{t("submit.level12Label")}</span> {t("submit.level12Text")}</li>
              <li><span className="font-bold text-rose2">{t("submit.level3Label")}</span> {t("submit.level3Text")}</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
