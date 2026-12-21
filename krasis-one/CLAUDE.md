# Krasis One — prototype

Frontend-only, high-fidelity prototype of Krasis One ("Your whole growth team, in one chat."). Source of truth: `docs/BRIEF.md`. Plan: `docs/PLAN.md`. Decisions: `docs/DECISIONS.md`.

This folder is self-contained. The repository root is the live krasis.in studio site (static HTML) — never touch files outside `krasis-one/` for this project.

**Status:** Installable app (PWA, app-only shell: sidebar + top bar + content, no desktop simulation). Built: Home, Chat (no typing: the owner picks from a menu of questions — `lib/agent-sim/questions.ts`, `components/app/chat/AskMenu.tsx` — answered from the app's data by the built-in brain; live AI is switched off with `features.liveAI = false`), Approvals, Inbox, Bookings, Calendar, Calls, Orders, Customers, Opportunities, Quotes, Jobs, Dispatch, Time tracking, Revenue, Invoices, Expenses, Job profit, Campaigns, Creatives, Reviews, Website, Reports, Automations, Vans & stock, Compliance, Customer portal, Clean data, Everything it does, Settings, Help. No placeholders left. Paid ads are parked behind `lib/features.ts` (`ads: false`): nav, screen, approvals, chat intent, AI tool and the ads CSV are off, and ad revenue is out of every figure (this week ₹1,30,600). Invoices and bills can be created: New invoice / Add a bill sheets (`components/app/sections/MoneyForms.tsx`), chat ("Invoice Pulse Studio for 30 guests at ₹450", "Add a bill from Chitale Dairy, ₹4,200, paid") and the live AI tools `create_invoice` / `add_bill`; both live in the demo store, and each invoice downloads as a GST PDF. Growth-screen seed data: `lib/mock/growth.ts` (ties to the figures in `emberOak.ts`). Background is fixed, with no setting: near-black (#0a0a0b) in dark mode, the soft White (`solid-white`) in light mode; light mode also makes the glass itself white (`--k1-glass: 255 255 255`, neutral shadows). There is no background picker (the painting data in `lib/wallpapers.ts` is unused). Prefs v2 clears any background saved on a device. Light mode: Settings → Appearance or the ⌘K palette (`prefs.theme`, applied as `<html data-theme="light">` by `GlassRuntime` and a pre-paint script in `app/layout.tsx`). Overlays use `--k1-fg` (Tailwind `white` = `rgb(var(--k1-fg))`, so `bg-white/5` flips); real white is `paper`; glass tint is `--k1-glass`. Reports download as a PDF and Excel-ready CSVs (`lib/reports/download.ts`). Automations have a builder and are kept in the demo store. The floating bar on every screen shows questions for that screen plus an All questions menu; ⌘K finds questions too. The built-in (scripted) brain lives in `lib/agent-sim/engine.ts` + `more.ts`: small talk, one intent per screen, and an answer for every button that asks the chat. iPad/desktop shell pads for safe areas (status bar in the installed app). Live messaging (owner request): Settings → Live messaging (sign in by email link, create the business, switch on email, connect WhatsApp) and the live inbox at `/app/inbox?live=1` (`components/app/live/`, `lib/live/`). The app learns the Supabase URL + anon key from the server's `GET /api/config`, so it needs no rebuild once the server is set up; with no server/database it stays on demo data. Setup and security model: `docs/SERVER.md`. Deployed to GitHub Pages from `gh-pages` (`NEXT_PUBLIC_AGENT_URL=https://krasis-one-agent.vercel.app pnpm build:pages`). While `features.liveAI` is false the app makes no AI calls and Settings has no key field; the rest of this paragraph describes the parked live path. The live brain's backend is the Vercel project `krasis-one-agent` (team Krasis): `node scripts/agent-bundle.mjs` writes a backend-only copy to `deploy-agent/` (gitignored), which is deployed by upload — there is no git link, so redeploy it by hand after changing `route.api.ts` or `lib/ai/spec.ts`. It reaches Claude through AI Gateway with the deployment's OIDC token, which needs a card on the Vercel team; until then `GET /api/agent` reports `ready:false` (it makes a tiny test call) and the app quietly uses the built-in brain. Free fallback with no card: Google Gemini. `lib/ai/gemini.ts` turns a Claude-format request into a Gemini call and streams back Claude stream events, so the rest of the app is unchanged; the server uses it when `GEMINI_API_KEY` is set and Claude isn't reachable, and an owner can paste a Gemini key (AQ.… or AIza…) in Settings instead of a Claude key.

**Krasis studio edition** (owner request): the same app for Krasis, the owner's web design studio — live at `/krasis-one/studio/`. Build with `NEXT_PUBLIC_TENANT=krasis PAGES_BASE=/krasis-one/studio NEXT_PUBLIC_AGENT_URL=https://krasis-one-agent.vercel.app pnpm build:pages` and publish the output into `studio/` on `gh-pages` next to the café build (keep both). `lib/tenant.ts` gives `studio` and `pick(cafe, krasis)` for wording; `next.config.ts` aliases `@/lib/mock/{emberOak,growth,operations}` to `lib/tenants/krasis/*` (clients, meetings, proposals, projects, 18% GST invoices). The studio brain lives in `lib/agent-sim/studio.ts`; its questions in `questions.ts` (`studioGroups`). Orders, Dispatch and Stock are hidden (`lib/nav.ts`). Its demo store is saved as `k1-demo-krasis` so it never mixes with the café's on the same origin. Studio images in `public/photos/krasis/` are original mockups built from the studio's client logos (no people). Tests: `lib/tenants/krasis/krasis.test.ts`.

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

## Design rules (brief §3 — "Gallery OS")
- Public-domain paintings (The Met, CC0) are the wallpaper; smoked glass windows float over them. Ken Burns 1.00→1.04 / 60s, vignette + 10–34% darkening.
- Smoked glass: `rgb(14 14 16 / .5–.74)`, blur 24–36px, saturate 160%, 1px hairline (0.09) with brighter top edge (0.18), shadow `0 30px 80px rgb(0 0 0/.45)`. Variants: window, panel, popover, pill, toolbar, accent, danger.
- **No glows, ever** (no neon, bloom, outer glows, orbs). Specular sheen ≤6% white following the pointer.
- One accent, Krasis Terracotta `#F2683C` (`accent`), flat and sparing. Text on it uses `accent-ink`; terracotta as text uses `accent-text`.
- Text 0.92 / 0.60 / 0.38. Dense: base 13px, labels 11px uppercase +0.06em (`.k1-label`), tabular numbers. Display moments use Instrument Serif italic (`.k1-serif`).
- Radii: window 16, card 12, button/input 10, pill 999, phone 48.
- Content inside windows uses quiet insets (`.k1-surface`), never nested blur.
- Charts: terracotta 1.75px line, area fill ≤12%, recessive grid, glass tooltip.
- Springs only (`lib/motion.ts`, press 420/30). Respect reduced motion + reduced transparency.
- Tailwind palette is custom: never use default colours; `white`/`black` exist for alpha utilities.
- Never put a CSS `filter` on an ancestor of a glass element (it kills the backdrop blur).
- Logo: only the supplied files in `public/brand/` (wordmark + "K one" icon). Never redraw.

## Never do (brief §14)
- No backend, database or real third-party calls beyond the ones the owner asked for: the live messaging server (Supabase + Resend email + WhatsApp Cloud API, see `docs/SERVER.md`; `lib/server/`, `app/api/**/route.api.ts`, `supabase/migrations/`) and the live brain. Browsers only read their own rows through RLS; all writes go through the server; secrets live only in Vercel env vars. The live brain: `app/api/agent/route.api.ts` (Vercel only; left out of the Pages export) relays the chat to Claude with server-held credentials — `ANTHROPIC_API_KEY`, else AI Gateway via `AI_GATEWAY_API_KEY` or the deployment's OIDC token. The prompt and tools are fixed server-side (`lib/ai/spec.ts`); the tools run in the browser (`lib/ai/brain.ts`). An owner may instead paste their own key in Settings (localStorage only). Models are picked at runtime; never commit a key or a model name. If neither path is available the scripted engine answers.
- No Apple logos, SF Symbols, bundled Apple fonts; no copied Apple/WhatsApp screens or branding.
- No pure black backgrounds or pure white body text.
- No screen that looks like a default component-library template.
- No glass that drops text contrast below WCAG AA.
- No linear easing on UI motion; never ignore reduced-motion / reduced-transparency.
- No inconsistent numbers between screens (all figures derive from seeded orders/bookings).
- No images of real people without consent, no copyrighted characters/brands.
- Never mark a phase done with failing tests, console errors or layout breaks.
- No model identifiers in commits, code or docs.
