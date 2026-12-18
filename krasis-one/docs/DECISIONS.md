# Decisions

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-18 | Build in `krasis-one/` subfolder (pending Q1: may move to its own repo) | Repo root is the live krasis.in GitHub Pages site; a Next.js app at root would break it. |
| 2026-12-18 | Supplied wordmark is the logo; only the orb mark is designed | Founder supplied artwork; studio rule is never redraw/retype a logo. Supersedes brief §3.6 wordmark idea. |
| 2026-12-18 | visx over Recharts | Finer control over glass styling, smaller bundles. |
| 2026-12-18 | Radix primitives directly, not shadcn styles | Everything is restyled to glass anyway; avoids template look. |
| 2026-12-18 | next-intl without locale routing | Language is a user setting in the store; instant switch, no URL changes, static build. |
| 2026-12-18 | Demo login "Arrth" for all tenants | Founder demos every tenant; matches brief §7.3. |
| 2026-12-18 | Seeds anchor to the Monday of the current week; deterministic PRNG per tenant | Prototype always looks current; stable screenshots/tests. |
| 2026-12-18 | Headline figures (₹1,42,800 week, ₹38,400 weekend) calibrated in the generator, everything downstream derived | Guarantees identical numbers across Home, Reports, Campaigns, demo. |
| 2026-12-18 | Text tertiary (0.40) restricted to ≥15px non-essential text | 0.40 white on #05060A-class glass fails AA at small sizes. |
| 2026-12-18 | `corner-shape: squircle` with border-radius fallback, not SVG masks | Masks break backdrop-filter; corner-shape degrades cleanly. |
