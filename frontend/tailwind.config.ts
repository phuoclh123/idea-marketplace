import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#070b18",
        ink2: "#0b1020",
        panel: "#121a33",
        panel2: "#182242",
        accent: "#6d7cff",
        violet2: "#9b5cff",
        mint: "#2ee6a8",
        gold: "#f5c451",
        rose2: "#ff6b9d",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(109,124,255,.35), 0 18px 50px -18px rgba(109,124,255,.55)",
        card: "0 20px 45px -24px rgba(0,0,0,.85)",
        lift: "0 28px 60px -24px rgba(0,0,0,.9), 0 0 40px -18px rgba(155,92,255,.55)",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
