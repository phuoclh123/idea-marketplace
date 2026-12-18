"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Currency = "tBNB" | "USDC" | "USDT" | "FDUSD";
export const CURRENCIES: Currency[] = ["tBNB", "USDC", "USDT", "FDUSD"];

type Ctx = { currency: Currency; setCurrency: (c: Currency) => void; bnbUsd: number | null; fmt: (tbnb: number) => string };
const CurrencyCtx = createContext<Ctx>({ currency: "tBNB", setCurrency: () => {}, bnbUsd: null, fmt: (v) => `${v} tBNB` });

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<Currency>("tBNB");
  const [bnbUsd, setBnbUsd] = useState<number | null>(null);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("idea-currency");
      if (saved && (CURRENCIES as string[]).includes(saved)) setCurrencyState(saved as Currency);
    } catch {}
    // Reference BNB/USD rate for display conversion only. Testnet settlement
    // stays in tBNB; stablecoins are a display unit + payment roadmap.
    fetch("https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd")
      .then((r) => r.json())
      .then((j) => { const v = j?.binancecoin?.usd; if (typeof v === "number" && v > 0) setBnbUsd(v); })
      .catch(() => {});
  }, []);
  const setCurrency = (c: Currency) => {
    setCurrencyState(c);
    try { window.localStorage.setItem("idea-currency", c); } catch {}
  };
  const fmt = (tbnb: number) => {
    if (currency === "tBNB" || !bnbUsd) return `${trim(tbnb)} tBNB`;
    const usd = tbnb * bnbUsd;
    return `${trim(tbnb)} tBNB (≈${usd < 1 ? usd.toFixed(3) : usd.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency})`;
  };
  return <CurrencyCtx.Provider value={{ currency, setCurrency, bnbUsd, fmt }}>{children}</CurrencyCtx.Provider>;
}
function trim(v: number) { return Number(v.toFixed(6)).toString(); }
export function useCurrency() { return useContext(CurrencyCtx); }

export function CurrencySwitcher() {
  const { currency, setCurrency } = useCurrency();
  return (
    <span className="relative inline-flex shrink-0 items-center">
      <span className="mr-1.5 text-[9px] font-semibold uppercase tracking-wider text-[#7E8CA3] inline" title="Display only — settlement in tBNB on BSC Testnet. Rate: CoinGecko BNB/USD reference.">Display only</span><select aria-label="Display currency (display only, settlement in tBNB)" title="Display only — settlement in tBNB on BSC Testnet. Rate: CoinGecko BNB/USD reference." value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}
        className="h-9 cursor-pointer appearance-none rounded-[10px] border border-[#273247] bg-[#111827] pl-2.5 pr-7 text-[13px] font-semibold text-[#F1F5F9] outline-none transition-colors hover:border-[#8B7CF6]/60 focus:border-[#8B7CF6]">
        {CURRENCIES.map((c) => <option key={c} value={c} className="bg-[#111827] text-[#F1F5F9]">{c}</option>)}
      </select>
      <svg viewBox="0 0 24 24" aria-hidden
        className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[#A5B1C2]"
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </span>
  );
}
