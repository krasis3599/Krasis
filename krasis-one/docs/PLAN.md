# Krasis One — Build Plan

Status: **draft, waiting for approval** · Written 18 Dec 2026 · Source of truth: [`BRIEF.md`](./BRIEF.md)

No application code is written until this plan is approved. The questions that block Phase 1 are at the end (§13).

---

## 0. Where this lives (read first)

This repository is the **live krasis.in studio site** (plain HTML/CSS/JS, served by GitHub Pages from the root, `CNAME = krasis.in`). Dropping a Next.js app at the root would break that site, and anything committed here can end up publicly served at `krasis.in/...`.

So for now everything for Krasis One lives in its own folder:

```
krasis-one/            ← the Next.js app (its own package.json, pnpm lockfile, CLAUDE.md)
  docs/                BRIEF, PLAN, DECISIONS, QA, BACKEND-HANDOFF, screenshots/
```

Vercel points at `krasis-one/` as the project's Root Directory. The studio site is untouched. **My recommendation is still a separate repo** (see Q1) — it keeps the brief and prototype off the public Pages site and gives Vercel a clean project. Moving the folder later is a one-command job.

---

## 1. Stack (latest stable, checked 18 Dec 2026)

| Concern | Choice | Version |
| --- | --- | --- |
| Framework | Next.js App Router, React | 16.5 / 19.3 |
| Language | TypeScript `strict` (+ `noUncheckedIndexedAccess`) | 7.1 |
| Styling | Tailwind CSS v4, CSS-variable token layer (`@theme` maps to our tokens; default palette disabled) | 4.3 |
| Primitives | Radix UI primitives directly (not shadcn's styling) — Dialog, Popover, DropdownMenu, ContextMenu, Tooltip, Switch, Slider, Tabs, Accordion, ToggleGroup, ScrollArea, VisuallyHidden | latest |
| UI motion | Motion (`motion/react`) — springs, `layoutId` morphs, drag | 12.x |
| Scroll motion | GSAP + ScrollTrigger + Lenis (marketing + demo sites only, lazy-loaded) | 3.15 / 1.3 |
| State / mock DB | Zustand + `persist` (localStorage, versioned + migrations) | 5.1 |
| Async layer | TanStack Query over the mock services | 5.x |
| Validation | zod (entity schemas = future API contract) | 4.x |
| Charts | visx (more control over glass styling than Recharts; tree-shakes better) | latest |
| Icons | lucide-react at 1.5px stroke | latest |
| Dates | date-fns 4 + `@date-fns/tz`, default `Asia/Kolkata` | 4.x |
| i18n | next-intl, **no locale routing** (language lives in the store; switching is instant, no reload) | 4.x |
| Fonts | `@fontsource-variable/inter` + `@fontsource-variable/noto-sans-devanagari`, self-hosted | 5.x |
| Tests | Vitest (unit) + Playwright (smoke/E2E/visual, uses the pre-installed Chromium) | latest |
| Lint/format | ESLint flat config (next + jsx-a11y) + Prettier | latest |

Rendering: every route is statically prerendered; all data is client-side. `pnpm build` needs zero env vars. No route handlers, no server actions.

---

## 2. Design system plan ("Dark Liquid Glass") — Phase 1

### 2.1 Tokens (`styles/tokens.css`)
- **Canvas** `#05060A`; raised surfaces are glass, never flat grey.
- **Ember** `#FFB547` with a 50–900 ramp for tints/glows; used only for primary actions, active state, focus, the orb.
- **Semantic** (desaturated for dark): success `#7FD1A8`, warning `#F2C46D`, danger `#F2867E`, info `#8EC5F2` — each with a 12% tint for chip backgrounds. Every pair checked for AA on the darkest *and* brightest backdrop state.
- **Text** 0.92 / 0.62 / 0.40 white; tertiary used only ≥15px or for non-essential text (0.40 fails AA at small sizes — documented in DECISIONS).
- **Type scale** 12/13/15/17/20/24/32/44/64/88 with paired line-heights and tracking; `font-variant-numeric: tabular-nums` utility on all money/metrics; Devanagari gets +2px line-height and no negative tracking.
- **Radii** chip 999 · button 14/999 · input 14 · card 24 · sheet 32 · phone 56. Large cards use `corner-shape: squircle` where supported (Chromium) and fall back to `border-radius` — no SVG masks, which would fight `backdrop-filter`.
- **Spacing** 4px grid tokens; **durations** micro 150 / standard 280 / big 520ms; **springs** `snappy` (400/28), `soft` (220/26), `liquid` (520/22, for droplets) as shared presets in `lib/motion.ts`.
- **Ambient per section**: `--ambient-a/b/c` hue sets (Inbox cooler, Reports warmer, Chat neutral) that cross-fade on route change.

### 2.2 Ambient background
One fixed full-viewport layer behind everything: 3–4 large blurred radial blobs on a single `<canvas>`-free CSS layer, animated only via `transform` (GPU-composited), 48s loop, plus a static grain PNG at 2.5%. Paused when the tab is hidden and under `prefers-reduced-motion`.

### 2.3 `<Glass>` material
Variants `thin | regular | thick | clear` share one implementation:
1. `backdrop-filter: blur(var) saturate(var)` + low-opacity tint.
2. **Refraction**: a hidden inline SVG defines an `feTurbulence` + `feDisplacementMap` filter, masked to a ~10px rim so only the edges bend. Applied via `backdrop-filter: url(#k1-refract) blur() …` **only** when a runtime probe confirms support (Chromium). Safari/Firefox get blur-only — visually close, no broken rendering.
3. **Edge light**: `::before` with a 1px gradient border (mask-composite trick) bright top-left → transparent bottom-right, plus an inner top highlight line.
4. **Specular**: `::after` radial gradient at `var(--mx) var(--my)`; one shared pointer listener per surface, rAF-throttled, no React re-renders. Touch: follows the finger while pressed. Tilt response: off by default, toggle in settings.
5. **Depth**: soft ambient shadow + tight contact shadow.
6. **Grain**: shared tiny noise tile.
- `prefers-reduced-transparency` → solid `#0E1017`-ish surfaces with the same edge light. Same for a manual "Reduce transparency" setting.
- **Budget**: max ~6 simultaneously visible backdrop-filtered layers per screen; long scrolling lists use `thin` rows with *no* per-row blur (they sit on one blurred container). Documented and checked in the perf pass.

### 2.4 `<GlassButton>` (signature)
Variants `primary | secondary | ghost | destructive | icon | pill-segment`; sizes sm/md/lg; states hover / press / focus-visible / disabled / loading / success.
- Press: Motion spring to scale 0.96 with liquid squash (wide buttons 1.02×0.95), inner highlight dip, ripple from pointer point; release overshoots slightly.
- **Morphs** via `layoutId`: `Approve` → ✓ circle; `Publish` → progress bar → `Live ●`; `Take over` → `You're handling this`.
- Haptic `navigator.vibrate(8)` on primary press where supported, toggle in settings (default on for touch).
- Ember focus ring, 2px offset, always visible for keyboard.

### 2.5 Component inventory (all in `components/glass/`)
Surfaces: Glass, GlassCard, StatCard, SparklineCard, PhoneFrame, DeviceFrame (desktop/tablet/phone).
Controls: GlassButton, Segmented (droplet indicator, gooey stretch), Switch, Slider, Stepper, SearchField, TextField/TextArea, Select, Chip/Tag, Avatar (+stack), WheelPicker (time/date, mobile), DateRangePicker.
Overlays: Sheet (mobile bottom sheet with detents + drag-dismiss / desktop modal), Popover, ContextMenu (long-press + right-click, blurs the world), Tooltip, CommandPalette (⌘K), Toast ("island" capsule expanding from top).
Navigation: Sidebar (collapsible), Rail (tablet), FloatingTabBar (shrinks on scroll), LargeTitleHeader (collapses to inline title).
Data: ListRow with swipe actions, ProgressRing, Odometer (digit-by-digit), CountUp, Skeleton (glass shimmer), EmptyState, ErrorState (retry), OfflineBanner, Funnel, Heatmap, chart primitives (area, bar, ring) on visx.
Brand: Logo (supplied wordmark), Orb (static / breathing / thinking states), AppIcon.

### 2.6 Logo & brand
You supplied the **Krasis One wordmark** (italic serif "Kra" + heavy grotesk "sis." + script "one"). That replaces §3.6's "create a KRASIS caps wordmark" — I will **use your artwork only, never redraw or retype it** (same rule the studio site follows). I'll trace it to a clean SVG for crisp scaling and check the trace against the PNG at 400%.
What I *will* design is the **orb mark**: a glass droplet with an ember core — used as the agent avatar (breathing / thinking states), favicon, PWA app icon (rounded square, orb on deep gradient) and OG image (wordmark + orb).

### 2.7 `/design` style guide
Sections: Foundations (colour swatches with contrast readouts, type specimens in EN/हिं/मरा, radii, spacing, elevation) · Material (the four glass variants over a deliberately busy backdrop, with a refraction on/off toggle and a "simulate Safari" fallback toggle) · Buttons (every variant × state, live morph demos) · Controls · Overlays · Navigation · Data display · Motion (spring playground, reveal stagger, odometer) · Brand (wordmark, orb states, app icon) · Accessibility (reduced motion/transparency toggles applied page-wide).

---

## 3. Screen inventory

| Route | Key content | Notable states |
| --- | --- | --- |
| `/` | Hero w/ live phone chat, pinned scroll story (6 beats), bento, trust/approval, languages, verticals carousel, pricing preview, footer | reduced-motion static story |
| `/pricing` | 3 plans, monthly/annual droplet toggle, comparison table, FAQ | — |
| `/demo` | Presenter: chapters, caption bar, dots, ←/→/space | jump-in & continue manually |
| `/design` | Style guide | — |
| `/onboarding` | 13-step chat-led flow in a phone frame | fake upload, menu extraction, 3 style directions, publish, WhatsApp connect |
| `/app/home` | Earnings hero (odometer, measured vs estimated, sparkline), Today, approvals, activity feed, quick actions, suggestion | empty (new tenant), loading |
| `/app/chat` | Agent chat, run checklist, rich cards, approval cards, voice notes, chips, context menu | streaming, thinking, error+retry |
| `/app/approvals` | Wallet-style stack, swipe approve/decline, edit, history tab | expiry countdown, empty |
| `/app/inbox` | Filtered list, conversation, take-over morph, customer panel, 24h window chip | bot vs owner handling |
| `/app/bookings` | Day/Week grid, resource lanes, drag-reschedule, booking sheets, summary | conflict, no-show |
| `/app/orders` | Kanban (desktop) / segmented list (mobile), order sheet, UPI status | — |
| `/app/customers` | Search list, detail timeline, NL segment builder → chips → live count | — |
| `/app/campaigns` | List, 8-step wizard, detail funnel + timeline | sending → results maturing |
| `/app/creatives` | Grid (1:1, 4:5, 9:16), generate 3 variants, tweak, PNG export | — |
| `/app/ads` | Spend vs cap rings, daily chart, propose flow (radius map, budget, duration), optimisation log, hard cap | cap reached |
| `/app/reviews` | Summary, list, AI drafts, auto-reply rules, request-reviews shortcut | — |
| `/app/website` | Device-frame preview, chat edits + before/after slider, sections reorder, theme, versions/rollback, domain, SEO, publish morph | — |
| `/app/reports` | Weekly story (tap-through), analytics view w/ date range; Measured vs Estimated always labelled | — |
| `/app/automations` | 5 toggle cards with mini flow, caps, stats | — |
| `/app/settings` | iOS-style grouped list: 11 groups incl. limits, channels, billing (GST invoices), privacy, "Use live AI (future)" disabled, Reset demo | — |
| `/simulator` | Two phones, 5 scenarios, play/pause/step/speed | mobile: stacked w/ switcher |
| `/sites/[tenant]` ×5 | Five distinct cinematic brand sites w/ working booking widget | open-now logic |
| `/admin` | Tenants health/usage/margin, agent-run trace explorer, kill switches, MRR/churn | — |

---

## 4. Architecture

```
krasis-one/
  app/(marketing)/ page.tsx, pricing/
  app/(product)/app/<15 screens>/      shared AppShell layout
  app/onboarding/ simulator/ demo/ design/ admin/ sites/[tenant]/
  components/{glass,app,marketing,simulator,sites,brand}/
  lib/types/          zod schemas + inferred types, one file per entity
  lib/services/       interfaces (BookingsService, …) + mock/ implementations + registry
  lib/store/          zustand slices, persist (versioned), reset, demo clock / time travel
  lib/mock/seed/      deterministic generators (seeded PRNG) per tenant
  lib/agent-sim/      intents, matcher, run scripts, streamer, approvals, proactive rules
  lib/i18n/           en.json, hi.json, mr.json
  lib/format/         ₹ (en-IN grouping), dates in Asia/Kolkata, relative time
  lib/motion.ts       spring/duration presets
  styles/             tokens.css, glass.css
```

- **Service layer**: UI only ever calls hooks like `useBookings()` → TanStack Query → `services.bookings.list()` → interface. `lib/services/registry.ts` chooses `mock` today; a future `http` implementation drops in without UI changes. Mock calls add 300–1500ms randomised latency and a dev-menu "inject failure" toggle so error states are demoable.
- **Store = mock database**: normalised collections per tenant (`customers`, `bookings`, `orders`, `conversations`, `campaigns`, …) plus an **event bus** (`booking.created`, `campaign.approved`, `hours.changed`…) that drives cross-screen effects (§8 of brief), activity feed, notification banners and the simulator.
- **Demo clock**: a single `now()` = real time + time-travel offset. Seeds are generated relative to an anchor (the Monday of the current week), so data always looks current. "Advance 1 day / 1 week" runs automation + campaign maturation ticks.
- **Persistence**: Zustand persist with a schema version; seed is regenerated (not stored) on first load/reset to keep localStorage small — only the *diff* from seed (user actions) is persisted.

---

## 5. Mock data plan

- **Deterministic**: one seeded PRNG (mulberry32) per tenant; same seed → same data on every machine, so screenshots and tests are stable.
- **Generation order** (each step only reads earlier outputs, which is what keeps numbers consistent): profile & brand kit → catalog (20–60 items, real ₹ prices per vertical) → customers (300–1,500; Indian names spread across Marathi/Hindi/South Indian/Parsi/Christian names, consent flags, birthdays) → visit histories → bookings & orders (8 weeks back, 2 weeks forward; busy-hour curves per vertical) → conversations (40–120; EN/HI/MR/Hinglish, voice-note transcripts) → campaigns (6–10) with **attribution computed from actual orders/bookings carrying coupon codes** → ads (2–4, daily perf) → reviews (30–80) → automations → **weekly reports computed from the above, never hand-written** → approvals history → billing.
- **Headline calibration**: Ember & Oak's current week must read **₹1,42,800** (brief §7.3/7.19) and the marketing hero's weekend **₹38,400**. The generator adjusts order volume in that week to hit those totals exactly, then everything downstream is computed from the orders — so the hero number, report and campaign funnel all agree.
- **Invariant tests** (Vitest): report revenue = Σ attributed orders+bookings; measured + estimated = headline; campaign redeemed count = coupon-bearing orders; customer LTV = Σ their orders; no booking overlaps on a resource.
- **Lounge rule**: Nocturne's ad flows only offer event/food objectives; trying to advertise alcohol gets a polite refusal from the agent.
- **Imagery**: see Q3.

---

## 6. Agent simulator plan (`lib/agent-sim/`)

- **Matcher**: normalise (lowercase, strip punctuation, Devanagari ↔ common Hinglish transliterations), keyword/regex rules with weights + Damerau-Levenshtein fuzzy match over a synonym table; entity extraction for amounts (₹, "500 rs", "paanch sau"), percentages, days, times, item names (fuzzy against the catalog), audiences. Reply language = detected input language.
- **Run scripts**: data-driven TS config per intent: `steps[]` (checklist text + duration), `compute(store, entities)` → result cards, optional `approval` (cost, audience, preview, expiry) and `onApprove` effects (store mutations + timed result trickle over ~20s demo time). Streaming at ~35–55 words/min-feel with punctuation pauses.
- **40 intents** (grouped):
  - *Website (6)*: build site · change theme/darker/lighter · add section · edit text/photo · publish · connect domain
  - *Business info (6)*: change hours · holiday closure · change price · add item · remove/86 item · update photos
  - *Offers & campaigns (8)*: run offer · weekend/brunch offer · festival campaign (Diwali, Ganesh Chaturthi, Holi…) · win back lapsed · birthday wishes · announce new item · request reviews · pause/cancel campaign
  - *Ads (5)*: spend on ads · show ad performance · pause ads · change ad budget · set monthly cap
  - *Creatives (3)*: make a post · make a story · make a poster/menu card
  - *Insights (7)*: this week's numbers · compare to last week · best customers · best sellers · busiest hours · campaign results · how much did Krasis One earn me
  - *Front desk (3)*: today's bookings · pending orders · unanswered messages / reply to X
  - *Reviews (2)*: reply to reviews · show bad reviews
- **Fallback** with 3 contextual chips; **proactive** openers driven by a festival calendar (Ganesh Chaturthi, Navratri, Diwali, Christmas, New Year, Holi) and store signals (lapsed regulars, low weekday traffic).
- **Customer-side front desk**: same engine, separate intent set — menu/price questions, book table/slot, order + UPI pay link, hours/location, Marathi booking, angry customer → handoff to owner, prompt-injection attempt → polite refusal.
- **Unit tests**: ≥3 phrasings per intent across EN / HI (Devanagari) / Hinglish.
- Settings shows the disabled "Use live AI (future)" switch — `AgentService` is the seam.

---

## 7. Demo scripts

**Guided demo (`/demo`) — 7 chapters**, each a declarative script of `{route, actions[], caption}` replayed against the real screens (not a video), so any chapter can be paused and taken over manually:
1. Meet Krasis One (owner says hi in Hinglish) → 2. Site live in minutes (onboarding fast-forward → `You're live`) → 3. First customer books in Marathi on the café site → appears in Bookings + Inbox → 4. Weekend brunch campaign: chat → approval morph → sending → redemptions trickle in → 5. ₹2,000 Instagram ad approved under the cap → chats start → 6. Reviews handled → 7. Weekly report story: **₹1,42,800**.

**Simulator (`/simulator`) — 5 scenarios** from the brief, each a timeline of events on a shared bus so both phones react live (banner on owner phone when customer books). Play / pause / step / 1×-2×-4×.

Both use a fresh in-memory copy of the seed so playing a demo never pollutes the user's persisted state.

---

## 8. Accessibility, i18n, performance

- WCAG AA on glass: text always sits on a minimum tint; an automated check in Playwright samples contrast on key screens at the brightest ambient keyframe.
- Full keyboard paths (incl. swipe actions → buttons, drag-reschedule → keyboard move), Radix ARIA, `prefers-reduced-motion`, `prefers-reduced-transparency`, in-app overrides for both.
- i18n: every string through next-intl; EN written by me, **HI and MR drafted by me and flagged for native review** (see Q5); layouts tested with the longest locale.
- Perf: route-level splitting; GSAP/Lenis only in marketing + sites; visx charts lazy; demo sites code-split per tenant; images AVIF/WebP via `next/image` with static imports. Lighthouse runs recorded in `docs/QA.md`.

---

## 9. Testing

- Vitest: formatting, seed invariants, intent matching, store actions, demo-clock ticks.
- Playwright: smoke every route (no console errors), E2E for guided demo, onboarding, campaign approval, site booking → owner app; screenshot baselines at 390 + 1440 for `/design` and key screens; contrast probe.
- `docs/QA.md` manual matrix: Safari iOS, Chrome Android, Chrome/Safari/Firefox desktop, glass fallbacks verified.
- Each phase ends with typecheck + lint + tests green and screenshots in `docs/screenshots/phase-N/` (desktop 1440 + mobile 390).

---

## 10. Build phases (as brief §12, with my exit checks)

| Phase | Scope | Exit check |
| --- | --- | --- |
| **1 Design system** | Scaffold, tokens, ambient bg, Glass (refraction + specular + fallbacks), GlassButton + morphs, every §3.4 component, motion presets, logo SVG + orb + icons, `/design` | You approve `/design` on desktop + phone |
| **2 Shell + data** | AppShell (sidebar/rail/tab bar, large titles), ⌘K, tenant + language switchers, PWA manifest, all 5 seeds, store, services, demo clock, reset, placeholder screens | Every route navigates; invariant tests green |
| **3 Chat + Approvals + Home** | Agent sim (40 intents), chat UI, approval stack, Home | Intents pass EN/HI/Hinglish tests; approvals flow to Home |
| **4 Front desk** | Inbox, Bookings, Orders, Customers + Segments, customer-side agent | Booking/order/handoff stories end to end |
| **5 Growth** | Campaigns, Creatives (HTML→PNG export), Ads, Reviews, Automations, Reports | Weekend-offer story numbers consistent everywhere |
| **6 Websites** | Website editor, 5 demo sites, onboarding | Site booking appears in app; onboarding "Hi" → "You're live" |
| **7 Showcase** | Simulator, Guided demo, Marketing, Pricing, Admin | `/demo` plays flawlessly; Lighthouse targets met |
| **8 Polish & QA** | Cross-browser, a11y, perf, i18n passes, BACKEND-HANDOFF.md, Vercel preview | The "hand my phone to a café owner" test |

---

## 11. Risks I'm watching

- **Refraction cost/support** — SVG backdrop filters are Chromium-only and expensive; limited to edges, a few surfaces, auto-off on low-end (via `navigator.hardwareConcurrency`/frame-time probe) and reduced motion.
- **Blur on mid-range Android** — enforced layer budget; perf pass with CPU throttling in Playwright.
- **Scope** — the brief is large (~25 screens, 5 bespoke websites). Phases stay strict; nothing in a later phase starts before the earlier one is green.
- **Numbers drifting** between screens — prevented structurally (everything derived from orders/bookings) and by invariant tests.
- **Translation quality** — machine-flavoured Hindi/Marathi would undercut the pitch; needs a native read.

---

## 12. Decisions already taken (also in DECISIONS.md)

- App lives in `krasis-one/` inside this repo for now; studio site untouched.
- Supplied wordmark is the logo; I design only the orb mark.
- visx over Recharts; Radix primitives directly over shadcn styles; next-intl without locale routing.
- The demo login is **Arrth** for all five tenants (founder demoing).
- Seeds anchor to the current week so the prototype always looks live.

---

## 13. Questions for you

1. **Repo**: OK to build in `krasis-one/` in this repo, or would you prefer a new private repo (e.g. `meraki3599/krasis-one`)? I recommend the separate repo — this one is your public studio site, and merging it to main would put the brief at `krasis.in/krasis-one/docs/BRIEF.md`.
2. **Logo**: confirm the supplied wordmark replaces the "KRASIS caps" idea in §3.6. Do you have a vector (SVG/AI/PDF) of it? Otherwise I'll trace the PNG.
3. **Photography** for the five demo websites, menus and catalogs: this environment can't reach Unsplash/Pexels. Options: (a) you drop licensed photos into a folder (best result), (b) I ask you to allow one stock host (e.g. `images.unsplash.com`) so I can download CC0-licensed images into the repo, (c) I art-direct the sites with typography, colour and SVG/illustrative compositions and no photos. I recommend (b) or (a) — cinematic food/salon/décor sites need real photography.
4. **Demo URL**: the brief writes `embersandoak.krasisone.site` but the café is "Ember & Oak". Use `emberandoak.krasisone.site`?
5. **Hindi/Marathi**: is there someone who can read my HI/MR strings before investor demos? (I'll write them either way.)
6. **"Join the pilot" CTA**: since there's no backend — a mock form that just shows a thank-you, or a `mailto:contact@krasis.in`?
