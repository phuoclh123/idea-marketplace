"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ConnectWallet from "./ConnectWallet";
import AuthButton from "./AuthButton";
import { CurrencySwitcher } from "@/lib/currency";
import { LANGS, useLang } from "@/lib/i18n";

const LINKS = [
  { href: "/explore", labelKey: "nav.explore", icon: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3" },
  { href: "/auctions", labelKey: "nav.auctions", icon: "M13 3l8 8M11 5l8 8M14.5 8.5l-6 6M4 20h9M12.5 12.5L7 18" },
  { href: "/hunter", labelKey: "nav.hunter", icon: "M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" },
  { href: "/submit", labelKey: "nav.submit", icon: "M12 5v14M5 12h14" },
];

function LanguageSwitcher() {
  const { lang, setLang, t } = useLang();
  return (
    <div
      className="flex shrink-0 items-center gap-0.5 rounded-full border border-white/10 bg-white/[.03] p-1"
      role="group"
      aria-label={t("lang.label")}
    >
      {LANGS.map((l) => {
        const active = lang === l.code;
        return (
          <button
            key={l.code}
            type="button"
            onClick={() => setLang(l.code)}
            aria-pressed={active}
            title={l.label}
            className={`rounded-full px-2 py-1 text-[11px] font-bold leading-none transition duration-200 sm:px-2.5 sm:py-1.5 sm:text-xs ${
              active
                ? "bg-gradient-to-r from-accent to-violet2 text-white shadow-glow"
                : "text-slate-400 hover:bg-white/[.06] hover:text-white"
            }`}
          >
            {l.short}
          </button>
        );
      })}
    </div>
  );
}

export default function Nav() {
  const pathname = usePathname();
  const { t } = useLang();
  return (
    <header className="sticky top-0 z-40">
      <div className="border-b border-white/[.06] bg-gradient-to-r from-accent/15 via-violet2/10 to-mint/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-0.5 px-4 py-1.5 text-center text-[11px] font-medium tracking-wide text-slate-300 sm:justify-between sm:text-left">
          <span><span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-mint align-middle" />{t("nav.liveOn")} <b className="text-white">BNB Smart Chain Testnet</b> · {t("nav.chain", { id: 97 })}</span>
          <span className="hidden md:inline">{t("nav.bannerFhePre")} <b className="text-white">Zama FHE</b> {t("nav.bannerFhePost")}</span>
          <span className="hidden lg:inline text-slate-400">{t("nav.testnetOnly")}</span>
        </div>
      </div>
      <div className="border-b border-white/10 bg-ink/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
          <Link href="/" className="group flex min-w-0 items-center gap-2.5" aria-label={t("nav.homeAria")}>
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent via-violet2 to-rose2 shadow-glow transition duration-300 group-hover:-rotate-6 group-hover:scale-105">
              <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.2" />
                <path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3" />
              </svg>
            </span>
            <span className="min-w-0 leading-none">
              <span className="block whitespace-nowrap text-[15px] font-extrabold tracking-wide text-white">IDEA <span className="text-gradient">MARKETPLACE</span></span>
              <span className="mt-1 block truncate text-[10px] font-semibold uppercase tracking-[.14em] text-slate-500 sm:tracking-[.22em]">{t("nav.tagline")}</span>
            </span>
          </Link>
          <nav className="order-3 flex w-full items-center gap-1.5 sm:order-none sm:w-auto sm:rounded-full sm:border sm:border-white/10 sm:bg-white/[.03] sm:p-1.5" aria-label={t("nav.primaryAria")}>
            {LINKS.map((l) => {
              const active = pathname === l.href || (l.href === "/explore" && pathname.startsWith("/idea"));
              return (
                <Link key={l.href} href={l.href}
                  className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-1.5 py-2 text-center text-[12px] sm:gap-1.5 sm:px-3.5 sm:text-sm font-semibold leading-tight transition duration-200 sm:flex-none sm:whitespace-nowrap ${active ? "bg-gradient-to-r from-accent to-violet2 text-white shadow-glow" : "text-slate-300 hover:bg-white/[.06] hover:text-white"}`}>
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={l.icon} /></svg>
                  <span className="min-w-0 truncate">{t(l.labelKey)}</span>
                </Link>
              );
            })}
          </nav>
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
            <CurrencySwitcher />
            <LanguageSwitcher />
            <AuthButton />
            <ConnectWallet />
          </div>
        </div>
      </div>
    </header>
  );
}
