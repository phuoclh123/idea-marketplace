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
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border transition-colors duration-200 ${
        on
          ? "border-accent/60 bg-accent/15 text-accent-soft"
          : "border-border bg-card text-fg3 hover:border-border-strong hover:text-fg2"
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6 3.5h12V21l-6-4.2L6 21z" />
      </svg>
    </button>
  );
}
