export function generateStaticParams() {
  // Pre-render detail pages for current on-chain ideas (1–26) plus headroom.
  // New ideas beyond this range need a rebuild for static hosting (Vercel
  // server build renders them on demand instead).
  return Array.from({ length: 100 }, (_, i) => ({ id: String(i + 1) }));
}

export default function IdeaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
