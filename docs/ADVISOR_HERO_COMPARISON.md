# Advisor hero comparison (before code)
Target: advisor mock with status bar, blue-cyan logo, tree inside circular disc. Current live/code: status bar and blue-ish logo already present; tree floats without disc, orbit dots/ellipse differ, cards sit at container corners rather than disc edge, hero grid/glow stronger, favicon not matching new logo.
Files to touch: frontend/app/page.tsx (hero visual only), frontend/components/Nav.tsx (logo gradient only), frontend/app/layout.tsx (favicon metadata), frontend/public/logo.svg, frontend/public/favicon.svg, docs/ADVISOR_HERO_COMPARISON.md, screenshots/advisor-hero/*.
Files NOT to touch: contracts, wallet/auth, routes, i18n logic, listing/search handlers, env, business logic.
Eyedropper target approx: bg #070B1A, violet #7C5CFF, blue #4DA3FF, cyan #2EE6FF, gold #FFD84A, orbit #6D5BF0.
