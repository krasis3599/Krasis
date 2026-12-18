# Krasis One — prototype

Frontend-only, high-fidelity prototype of Krasis One ("Your whole growth team, in one chat."). Source of truth: `docs/BRIEF.md`. Plan: `docs/PLAN.md`. Decisions: `docs/DECISIONS.md`.

This folder is self-contained. The repository root is the live krasis.in studio site (static HTML) — never touch files outside `krasis-one/` for this project.

**Status:** plan written, waiting for approval. No app code yet.

## Stack
Next.js (App Router) · React · TypeScript strict · Tailwind v4 over CSS-variable tokens · Radix primitives (restyled) · Motion · GSAP + ScrollTrigger + Lenis (marketing + demo sites only) · Zustand + persist (mock DB) · TanStack Query · zod · visx · lucide-react · date-fns + @date-fns/tz (Asia/Kolkata) · next-intl (EN/HI/MR, no locale routing) · Vitest · Playwright.

## Commands (run inside `krasis-one/`)
- `pnpm i` · `pnpm dev` · `pnpm build` (must pass with zero env vars)
- `pnpm typecheck` · `pnpm lint` · `pnpm test` (Vitest) · `pnpm e2e --trace off` (Playwright)

## Folder conventions
- `app/` routes · `components/{glass,app,marketing,simulator,sites,brand}/`
- `lib/types` zod schemas (future API contract) · `lib/services` interfaces + `mock/` impls · `lib/store` zustand + demo clock · `lib/mock/seed` deterministic generators · `lib/agent-sim` · `lib/i18n` · `lib/format`
- `styles/tokens.css`, `styles/glass.css` · `docs/` (screenshots in `docs/screenshots/phase-N/`)
- UI never imports the store or mock data directly: hooks → TanStack Query → service interface.

## Design rules (brief §3)
- Dark only. Canvas `#05060A`. Ember `#FFB547` used sparingly (primary, active, focus, orb).
- Text white at 0.92 / 0.62 / 0.40 — never pure white body text; 0.40 only for ≥15px non-essential text.
- Type scale 12/13/15/17/20/24/32/44/64/88; tabular numerals for money and metrics; ₹ in en-IN grouping (₹1,25,000).
- Radii: chip 999, button 14/999, input 14, card 24, sheet 32, phone 56.
- Surfaces are `<Glass>` (thin/regular/thick/clear): blur+saturate, edge-only refraction (Chromium only, feature-detected), gradient edge light, pointer specular, soft depth, grain.
- Springs only (presets in `lib/motion.ts`); micro 120–180ms, standard 240–320ms, big 450–600ms.
- Respect `prefers-reduced-motion` and `prefers-reduced-transparency` (plus in-app overrides).
- Keep ≤ ~6 visible backdrop-filter layers per screen; no per-row blur in long lists.
- Logo: use only the supplied wordmark artwork (`docs/assets/krasis-one-wordmark-dark.png` / its SVG trace). Never redraw or retype it. The orb mark is ours.
- Product name is always "Krasis One". Copy tone: calm, confident, warm, short (brief §13).

## Never do (brief §14)
- No backend, database, route handlers/server actions with data, or real third-party API calls.
- No Apple logos, SF Symbols, bundled Apple fonts; no copied Apple/WhatsApp screens or branding.
- No pure black backgrounds or pure white body text.
- No screen that looks like a default component-library template.
- No glass that drops text contrast below WCAG AA.
- No linear easing on UI motion; never ignore reduced-motion / reduced-transparency.
- No inconsistent numbers between screens (all figures derive from seeded orders/bookings).
- No images of real people without consent, no copyrighted characters/brands.
- Never mark a phase done with failing tests, console errors or layout breaks.
- No model identifiers in commits, code or docs.
