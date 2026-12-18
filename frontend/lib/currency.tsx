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
    return `≈${usd < 1 ? usd.toFixed(3) : usd.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`;
  };
  return <CurrencyCtx.Provider value={{ currency, setCurrency, bnbUsd, fmt }}>{children}</CurrencyCtx.Provider>;
}
function trim(v: number) { return Number(v.toFixed(6)).toString(); }
export function useCurrency() { return useContext(CurrencyCtx); }

export function CurrencySwitcher() {
  const { currency, setCurrency } = useCurrency();
  return (
    <select aria-label="Display currency" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}
      className="shrink-0 rounded-full border border-white/15 bg-white/[.06] px-2.5 py-2 text-[12px] font-bold text-white outline-none sm:text-[13px]">
      {CURRENCIES.map((c) => <option key={c} value={c} className="bg-ink2">{c}</option>)}
    </select>
  );
}
