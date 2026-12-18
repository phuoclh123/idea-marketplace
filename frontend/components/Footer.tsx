"use client";
import Link from "next/link";
import { AUCTION_ADDRESS, ESCROW_ADDRESS, REGISTRY_ADDRESS } from "@/lib/contracts";
import { useLang } from "@/lib/i18n";

export default function Footer() {
  const { t } = useLang();
  const short = (a?: string) => (a ? `${a.slice(0, 8)}…${a.slice(-6)}` : t("footer.notDeployed"));
  return (
    <footer className="border-t border-white/10 bg-ink/60 backdrop-blur">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div>
          <p className="text-base font-extrabold tracking-wide text-white">IDEA <span className="text-gradient">MARKETPLACE</span></p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">{t("footer.blurb")}</p>
          <p className="mt-4 text-xs italic text-slate-500">{t("footer.motto")}</p>
          <p className="mt-2 max-w-sm text-xs leading-relaxed text-slate-500">{t("currency.note")}</p>
        </div>
        <nav aria-label={t("footer.marketplace")}>
          <h3 className="text-xs font-bold uppercase tracking-[.2em] text-slate-500">{t("footer.marketplace")}</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
            <li><Link className="transition hover:text-white" href="/explore">{t("footer.exploreIdeas")}</Link></li>
            <li><Link className="transition hover:text-white" href="/auctions">{t("footer.auctions")}</Link></li>
            <li><Link className="transition hover:text-white" href="/submit">{t("footer.submit")}</Link></li>
            <li><Link className="transition hover:text-white" href="/trust">{t("trust.nav")}</Link></li>
            <li><Link className="transition hover:text-white" href="/whitepaper">Whitepaper</Link></li>
          </ul>
        </nav>
        <div>
          <h3 className="text-xs font-bold uppercase tracking-[.2em] text-slate-500">{t("footer.protectTitle")}</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
            <li>{t("footer.protect1")}</li>
            <li>{t("footer.protect2")}</li>
            <li>{t("footer.protect3")}</li>
            <li>{t("footer.protect4")}</li>
          </ul>
        </div>
        <div>
          <h3 className="text-xs font-bold uppercase tracking-[.2em] text-slate-500">{t("footer.onchainTitle")}</h3>
          <ul className="mt-4 space-y-2.5 font-mono text-[13px] text-slate-400">
            {([["IdeaRegistry", REGISTRY_ADDRESS], ["EscrowManager", ESCROW_ADDRESS], ["ConfidentialAuction", AUCTION_ADDRESS]] as const).map(([name, addr]) => (
              <li key={name} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-sans text-slate-300">{name}</span>
                {addr
                  ? <a className="break-all text-accent transition hover:text-white hover:underline" href={`https://testnet.bscscan.com/address/${addr}`} target="_blank" rel="noreferrer">{short(addr)} ↗</a>
                  : <span>{short(addr)}</span>}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">{t("footer.testnetNote")}</p>
        </div>
      </div>
      <div className="border-t border-white/[.06] px-4 py-5 text-center text-xs text-slate-500">
        {t("footer.demoNotePre")} <span className="font-bold text-amber-300">DEMO</span> {t("footer.demoNotePost")}
      </div>
    </footer>
  );
}
