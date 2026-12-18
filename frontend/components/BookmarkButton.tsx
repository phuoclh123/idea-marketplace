"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n";

const KEY = "idea-bookmarks";
const EVENT = "idea-bookmarks-changed";

export function readBookmarks(): Set<number> {
  try {
    const raw = window.localStorage.getItem(KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(arr) ? arr.filter((n): n is number => typeof n === "number") : []);
  } catch {
    return new Set();
  }
}

/** Subscribe to bookmark changes (same tab via custom event, other tabs via storage). */
export function useBookmarks(): Set<number> {
  const [set, setSet] = useState<Set<number>>(new Set());
  useEffect(() => {
    const sync = () => setSet(readBookmarks());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return set;
}

export default function BookmarkButton({ id, className = "" }: { id: number; className?: string }) {
  const { t } = useLang();
  const bookmarks = useBookmarks();
  const on = bookmarks.has(id);
  const toggle = () => {
    const next = readBookmarks();
    if (next.has(id)) next.delete(id);
    else next.add(id);
    try {
      window.localStorage.setItem(KEY, JSON.stringify([...next]));
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={t(on ? "card.bookmarked" : "card.bookmark", { id })}
      title={t(on ? "card.bookmarked" : "card.bookmark", { id })}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-lg leading-none transition duration-200 hover:-translate-y-0.5 ${
        on
          ? "border-gold/60 bg-gold/15 text-gold shadow-glow"
          : "border-white/12 bg-white/[.04] text-slate-400 hover:border-gold/50 hover:text-gold"
      } ${className}`}
    >
      <span aria-hidden>{on ? "★" : "☆"}</span>
    </button>
  );
}
