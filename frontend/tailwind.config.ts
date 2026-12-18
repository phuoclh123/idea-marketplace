import type { Config } from "tailwindcss";

/**
 * Premium SaaS design tokens.
 * Legacy token names (ink/panel/accent/…) are remapped to the new palette so
 * every existing page recolors without markup changes.
 */
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // --- legacy tokens, remapped ---
        ink: "#0B1020", // page background
        ink2: "#111827", // surface
        panel: "#141B2B", // card
        panel2: "#1B2435", // elevated
        accent: "#8B7CF6", // violet accent
        violet2: "#7665E8", // accent hover / pressed
        mint: "#2DD4A7", // success
        gold: "#EABF62", // warning
        rose2: "#F87171", // error
        // --- semantic tokens ---
        bg: "#0B1020",
        surface: "#111827",
        card: "#141B2B",
        elevated: "#1B2435",
        border: "#273247",
        "border-strong": "#344158",
        "accent-hover": "#7665E8",
        "accent-soft": "#B8AEFF",
        success: "#2DD4A7",
        warning: "#EABF62",
        error: "#F87171",
        info: "#60A5FA",
        fg: "#F1F5F9",
        fg2: "#A5B1C2",
        fg3: "#718096",
        muted: "#A5B1C2",
        faint: "#718096",
        // Slate is used pervasively for text; align it with the text tokens.
        slate: {
          100: "#F1F5F9",
          200: "#D6DEE8",
          300: "#A5B1C2",
          400: "#8A97AB",
          500: "#718096",
          600: "#55637A",
        },
      },
      borderRadius: {
        card: "1rem",
        control: "0.75rem",
      },
      boxShadow: {
        // Restrained elevation only — no colored glow.
        card: "0 1px 2px rgba(0,0,0,.35), 0 12px 32px -20px rgba(0,0,0,.65)",
        lift: "0 2px 4px rgba(0,0,0,.35), 0 20px 44px -24px rgba(0,0,0,.75)",
        glow: "0 0 0 1px rgba(139,124,246,.28), 0 10px 28px -18px rgba(0,0,0,.7)",
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
