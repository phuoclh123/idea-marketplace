"use client";
import Link from "next/link";
import { AUCTION_ADDRESS, ESCROW_ADDRESS, REGISTRY_ADDRESS } from "@/lib/contracts";
import { useLang } from "@/lib/i18n";

export default function Footer() {
  const { t } = useLang();
  const short = (a?: string) => (a ? `${a.slice(0, 8)}…${a.slice(-6)}` : t("footer.notDeployed"));
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 sm:px-6 py-12 md:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div>
          <div className="flex items-center gap-3">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo.svg" alt="" aria-hidden width={44} height={44} className="h-11 w-11 rounded-[11px] border border-[#6D5BF0]/50 object-cover" /><div><p className="text-base font-bold tracking-wide text-fg">IDEA <span className="text-gradient">MARKETPLACE</span></p><p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[.14em] text-fg3">Sealed ideas · FHE auctions</p></div></div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-fg2">{t("footer.blurb")}</p>
          <p className="mt-4 text-xs text-fg3">{t("footer.motto")}</p>
          <p className="mt-2 max-w-sm text-xs leading-relaxed text-fg3">{t("currency.note")}</p>
        </div>
        <nav aria-label={t("footer.marketplace")}>
          <h3 className="text-xs font-semibold uppercase tracking-[.18em] text-fg3">{t("footer.marketplace")}</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-fg2">
            <li><Link className="transition-colors hover:text-fg" href="/explore">{t("footer.exploreIdeas")}</Link></li>
            <li><Link className="transition-colors hover:text-fg" href="/auctions">{t("footer.auctions")}</Link></li>
            <li><Link className="transition-colors hover:text-fg" href="/submit">{t("footer.submit")}</Link></li>
            <li><Link className="transition-colors hover:text-fg" href="/trust">{t("trust.nav")}</Link></li>
            <li><Link className="transition-colors hover:text-fg" href="/whitepaper">Whitepaper</Link></li>
          </ul>
        </nav>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[.18em] text-fg3">{t("footer.protectTitle")}</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-fg2">
            <li>{t("footer.protect1")}</li>
            <li>{t("footer.protect2")}</li>
            <li>{t("footer.protect3")}</li>
            <li>{t("footer.protect4")}</li>
          </ul>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[.18em] text-fg3">{t("footer.onchainTitle")}</h3>
          <ul className="mt-4 space-y-2.5 font-mono text-[13px] text-fg3">
            {([["IdeaRegistry", REGISTRY_ADDRESS], ["EscrowManager", ESCROW_ADDRESS], ["ConfidentialAuction", AUCTION_ADDRESS]] as const).map(([name, addr]) => (
              <li key={name} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-sans text-fg2">{name}</span>
                {addr
                  ? <a className="break-all text-accent transition-colors hover:text-accent-soft hover:underline" href={`https://testnet.bscscan.com/address/${addr}`} target="_blank" rel="noreferrer">{short(addr)} ↗</a>
                  : <span>{short(addr)}</span>}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-fg3">{t("footer.testnetNote")}</p>
        </div>
      </div>
      <div className="border-t border-border px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-[1280px]">
          <h3 className="text-xs font-semibold uppercase tracking-[.18em] text-fg3">{t("final.legalTitle")}</h3>
          <p className="mt-2 max-w-4xl text-xs leading-relaxed text-fg3">{t("final.legalBody")}</p>
        </div>
      </div>
      <div className="border-t border-border px-4 py-5 text-center text-xs text-fg3">
        {t("footer.demoNotePre")} <span className="font-semibold text-gold">DEMO</span> {t("footer.demoNotePost")}
      </div>
    </footer>
  );
}
