"use client";
import { useEffect, useRef, useState } from "react";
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

function Chevron({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden
      className={`h-3.5 w-3.5 shrink-0 text-[#A5B1C2] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function LanguageSwitcher({ align = "right" }: { align?: "left" | "right" }) {
  const { lang, setLang, t } = useLang();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = LANGS.find((l) => l.code === lang) ?? LANGS[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t("lang.label")}
        title={current.label}
        className="flex h-9 items-center gap-1 rounded-[10px] border border-[#273247] bg-white/[.03] pl-2.5 pr-2 text-[13px] font-semibold text-[#F1F5F9] outline-none transition-colors hover:border-[#8B7CF6]/60 hover:bg-white/[.06] focus:border-[#8B7CF6]"
      >
        {current.short}
        <Chevron open={open} />
      </button>
      {open && (
        <div role="listbox" aria-label={t("lang.label")}
          className={`absolute top-full z-50 mt-2 w-44 rounded-[10px] border border-[#273247] bg-[#111827] p-1 shadow-[0_18px_40px_-16px_rgba(0,0,0,.75)] ${align === "right" ? "right-0" : "left-0"}`}>
          {LANGS.map((l) => {
            const active = lang === l.code;
            return (
              <button
                key={l.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => { setLang(l.code); setOpen(false); }}
                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                  active
                    ? "bg-[rgba(139,124,246,.14)] font-semibold text-white"
                    : "text-[#A5B1C2] hover:bg-white/[.04] hover:text-white"
                }`}
              >
                <span>{l.label}</span>
                <span className="flex items-center gap-1.5 text-xs text-[#A5B1C2]">
                  {l.short}
                  {active && (
                    <svg viewBox="0 0 24 24" aria-hidden className="h-3.5 w-3.5 text-[#8B7CF6]"
                      fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m5 13 4 4L19 7" />
                    </svg>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function Nav() {
  const pathname = usePathname();
  const { t } = useLang();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const isActive = (href: string) =>
    pathname === href || (href === "/explore" && pathname.startsWith("/idea"));

  return (
    <header className="sticky top-0 z-40">
      {/* Announcement bar */}
      <div className="border-b border-[#273247] bg-[#111827]">
        <div className="mx-auto grid h-7 max-w-[1280px] grid-cols-[minmax(0,1fr)] items-center px-3 text-[11px] text-[#A5B1C2] sm:px-4 sm:text-xs md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-6">
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]" aria-hidden />
            <span className="truncate">
              {t("nav.liveOn")} <b className="font-semibold text-[#F1F5F9]">BNB Smart Chain Testnet</b> · {t("nav.chain", { id: 97 })}
            </span>
          </span>
          <span className="hidden truncate px-4 text-center md:block">
            {t("nav.bannerFhePre")} <b className="font-semibold text-[#F1F5F9]">Zama FHE</b> {t("nav.bannerFhePost")}
          </span>
          <span className="hidden truncate text-right md:block">{t("nav.testnetOnly")}</span>
        </div>
      </div>

      {/* Main bar */}
      <div className="border-b border-[#273247] bg-[rgba(11,16,32,.85)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1280px] sm:h-[68px] items-center gap-2 px-3 sm:gap-3 sm:px-4 lg:px-6 xl:h-[72px]">
          <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-2.5" aria-label={t("nav.homeAria")}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#8B7CF6] sm:h-10 sm:w-10">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-white sm:h-[22px] sm:w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.2" />
                <path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3" />
              </svg>
            </span>
            <span className="min-w-0 leading-none">
              <span className="block text-[11px] font-extrabold tracking-wide text-[#F1F5F9] sm:whitespace-nowrap sm:text-[15px]">
                <span className="block sm:inline">IDEA</span>{" "}
                <span className="block sm:inline">MARKETPLACE</span>
              </span>
              <span className="mt-1 hidden max-w-[190px] truncate text-[10px] font-semibold uppercase tracking-[.14em] text-[#A5B1C2] lg:block">
                {t("nav.tagline")}
              </span>
            </span>
          </Link>

          {/* Desktop nav (xl+: French labels need the room) */}
          <nav className="hidden min-w-0 flex-1 items-center justify-center gap-1 xl:flex" aria-label={t("nav.primaryAria")}>
            {LINKS.map((l) => {
              const active = isActive(l.href);
              return (
                <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined}
                  className={`flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-[rgba(139,124,246,.14)] text-white"
                      : "text-[#A5B1C2] hover:bg-white/[.04] hover:text-white"
                  }`}>
                  <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={l.icon} /></svg>
                  <span className="truncate">{t(l.labelKey)}</span>
                </Link>
              );
            })}
          </nav>

          {/* Desktop controls */}
          <div className="hidden shrink-0 items-center gap-2 xl:flex">
            <LanguageSwitcher />
            <CurrencySwitcher />
            <AuthButton />
            <ConnectWallet />
          </div>

          {/* Mobile / tablet controls */}
          <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2 xl:hidden">
            <AuthButton />
            <ConnectWallet />
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label={t("nav.primaryAria")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#273247] bg-white/[.03] text-[#F1F5F9] transition-colors hover:border-[#8B7CF6]/60 hover:bg-white/[.06]"
            >
              <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile / tablet menu */}
        {menuOpen && (
          <div className="border-t border-[#273247] xl:hidden">
            <div className="mx-auto max-w-[1280px] px-3 pb-3 pt-2 sm:px-4 lg:px-6">
              <nav className="grid gap-1" aria-label={t("nav.primaryAria")}>
                {LINKS.map((l) => {
                  const active = isActive(l.href);
                  return (
                    <Link key={l.href} href={l.href} onClick={() => setMenuOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`relative flex min-w-0 items-center gap-2.5 rounded-[10px] py-2.5 pl-3 pr-7 text-sm font-semibold transition-colors ${
                        active
                          ? "bg-[rgba(139,124,246,.14)] text-white"
                          : "text-[#A5B1C2] hover:bg-white/[.04] hover:text-white"
                      }`}>
                      <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={l.icon} /></svg>
                      <span className="truncate">{t(l.labelKey)}</span>
                      <svg viewBox="0 0 24 24" aria-hidden className="absolute right-2 h-4 w-4 shrink-0 text-[#A5B1C2]"
                        fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </Link>
                  );
                })}
              </nav>
              <div className="mt-2 flex items-center justify-between gap-3 border-t border-[#273247] pt-3">
                <LanguageSwitcher align="left" />
                <CurrencySwitcher />
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
