"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { common } from "./locales/common";
import { home } from "./locales/home";
import { explore } from "./locales/explore";
import { detail } from "./locales/detail";
import { auctions } from "./locales/auctions";
import { submit } from "./locales/submit";
import { phase12 } from "./locales/phase12";
import { v21 } from "./locales/v21";
import { v22 } from "./locales/v22";
import { auth } from "./locales/auth";
import { media } from "./locales/media";
import { keys } from "./locales/keys";
import { v23 } from "./locales/v23";
import { v24 } from "./locales/v24";
import { v25 } from "./locales/v25";
import { v26 } from "./locales/v26";
import { v27 } from "./locales/v27";
import { v28 } from "./locales/v28";
import { v29 } from "./locales/v29";
import { v30 } from "./locales/v30";
import { v31 } from "./locales/v31";
import { v32 } from "./locales/v32";
import { v33 } from "./locales/v33";
import { v34 } from "./locales/v34";
import { v35 } from "./locales/v35";
import { v36 } from "./locales/v36";
import { v37 } from "./locales/v37";
import { v38 } from "./locales/v38";

export type Lang = "en" | "fr" | "zh" | "vi";
export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: "en", label: "English", short: "EN" },
  { code: "fr", label: "Français", short: "FR" },
  { code: "zh", label: "中文", short: "中文" },
  { code: "vi", label: "Tiếng Việt", short: "VI" },
];

const fragments = [common, home, explore, detail, auctions, submit, phase12, v21, v22, auth, media, keys, v23, v24, v25, v26, v27, v28, v29, v30, v31, v32, v33, v34, v35, v36, v37, v38] as const;
type Dict = Record<string, string>;
const DICTS: Record<Lang, Dict> = { en: {}, fr: {}, zh: {}, vi: {} };
for (const f of fragments) {
  for (const lang of ["en", "fr", "zh", "vi"] as Lang[]) {
    Object.assign(DICTS[lang], (f as Record<Lang, Dict>)[lang]);
  }
}

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
};
const LangCtx = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (k) => k });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("idea-lang");
      if (saved === "en" || saved === "fr" || saved === "zh" || saved === "vi") setLangState(saved);
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : lang;
  }, [lang]);
  const setLang = (l: Lang) => {
    setLangState(l);
    try { window.localStorage.setItem("idea-lang", l); } catch {}
  };
  const t = (key: string, vars?: Record<string, string | number>) => {
    let s = DICTS[lang][key] ?? DICTS.en[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}

export function useLang() {
  return useContext(LangCtx);
}
