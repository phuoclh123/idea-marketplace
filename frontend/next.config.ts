import type { NextConfig } from "next";

// Default: normal Next.js build (Vercel server hosting, /idea/[id] on demand).
// STATIC_EXPORT=1: fully static export in out/ for any static host
// (Vercel static, GitHub Pages, Cloudflare Pages) — detail pages 1–100
// pre-rendered via generateStaticParams.
const nextConfig: NextConfig =
  process.env.STATIC_EXPORT === "1"
    ? { output: "export", trailingSlash: true, images: { unoptimized: true } }
    : {};

export default nextConfig;
