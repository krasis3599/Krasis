# BUILD BRIEF: Krasis One — Interactive Product Prototype (frontend only)

> **Krasis One** — "Your whole growth team, in one chat."
> An AI growth team for small businesses (cafés, restaurants, lounges, salons, boutiques, home-decor stores, studios, gyms). The owner messages Krasis One like they'd message a manager — in English, Hindi, Marathi or Hinglish — and it builds their website, answers their customers 24/7, takes bookings and orders, runs offers and campaigns, makes creatives, manages small ad budgets, collects reviews, brings back old customers, and every week reports exactly how much money it made them. It asks before spending money or messaging customers.
>
> Built by **Krasis** (Pune) — a studio known for cinematic, premium web design. Product name is always written **Krasis One** (two words, capital O).

Save this file to the repo as `docs/BRIEF.md` and treat it as the source of truth.

---

## 0. WHAT YOU ARE BUILDING — AND WHAT YOU ARE NOT

### You ARE building
A **fully interactive, clickable, high-fidelity prototype** of the entire Krasis One product, so the founder can see and feel how every feature works and looks, demo it to pilot customers and investors, and decide whether to build the real thing.

It must feel like a real, finished, shipped product. Every screen exists. Every button does something believable. Flows play out end to end with realistic data, simulated AI responses, loading states, success states and errors.

### You are NOT building (yet)
- No backend, no database, no server-side business logic, no auth server
- No real WhatsApp, Meta Ads, Razorpay, Google, LLM, speech or image APIs
- No real payments, messages, or ad spend — ever
- No user accounts beyond a fake "logged in as" switcher

### But build it so a backend can be plugged in later
- All data access goes through a typed **service layer** (`lib/services/*`) with interfaces like `BookingsService`, `CampaignsService`, `AgentService`. Today each has a **mock implementation** reading/writing an in-browser store. Later we swap in real implementations without touching UI code.
- Types and zod schemas in `lib/types` describe every entity (they become the future API contract).
- Simulated latency (300–1500ms, randomised) on mock calls so loading states are real.

---

## 1. HOW YOU (CLAUDE CODE) MUST WORK

1. Read this whole brief first. Then write `docs/PLAN.md`: screen inventory, component inventory, the design system plan, the mock-data plan, the demo-script plan, and build phases (§12). Show me the plan and wait for approval before building.
2. Create `CLAUDE.md` at the repo root: stack, commands, folder conventions, design rules from §3, and the "never do" list (§14). Keep it current.
3. Build phase by phase. At the end of each phase: typecheck, lint, run tests, fix everything, take screenshots of new screens (desktop + mobile) into `docs/screenshots/phase-N/`, and give me a short summary.
4. Use the **latest stable versions** of everything; check before installing. Verify library APIs against current docs rather than memory.
5. Log product/design decisions in `docs/DECISIONS.md` (date, decision, why). Don't stop for small decisions — pick the more premium option and keep going.
6. Small, conventional commits.
7. **Quality bar: Apple-level polish.** If a screen looks like a generic admin template or a default shadcn page, it is not done. Spacing, type, motion and depth must feel intentional on every screen.

---

## 2. STACK

- **Next.js** (App Router) + **TypeScript** (`strict`)
- **Tailwind CSS** with a custom token layer (CSS variables) — do not rely on default Tailwind colors
- **Radix UI primitives** (or shadcn/ui as a base) for accessible behaviour, fully restyled to the Krasis One glass system
- **Motion (Framer Motion)** for UI motion and spring physics; **GSAP + ScrollTrigger + Lenis** for the marketing site and demo customer websites
- **Zustand** (with `persist` to localStorage) for the mock in-browser database; a **"Reset demo"** action restores seed data
- **TanStack Query** wrapping the mock services (so swapping to real APIs later is trivial)
- **Recharts or visx** for charts, restyled to the glass theme
- **lucide-react** (or Phosphor) icons — thin/regular weight, consistent stroke
- **date-fns** with `Asia/Kolkata` default timezone; Indian number formatting (₹1,25,000)
- **next-intl** (or similar) for English / Hindi / Marathi UI strings
- Deploy target: **Vercel** (static/edge only, no server data). `pnpm build` must succeed with zero env vars.

---

## 3. DESIGN SYSTEM — "Dark Liquid Glass"

The look: Apple's modern design language (the Liquid Glass era of iOS/macOS) — **dark mode only**, deep and calm, with translucent glass surfaces that refract and glow over rich, slowly moving colour underneath. Premium, quiet, tactile. Think iOS Control Center, visionOS windows and the Apple Wallet card stack, at night.

**Inspired by, never copying:** no Apple logos, no SF Symbols, no Apple product names or trade dress, no copied Apple screens. It must read as Krasis One's own design system with Apple-grade craft.

### 3.1 Foundations
- **Canvas:** near-black, never pure black: `#05060A` base. Behind glass surfaces, a slowly drifting **ambient mesh gradient** (deep indigo, midnight teal, a hint of warm amber — very low saturation and brightness, ~40–60s loop, GPU-cheap). Subtle film grain overlay (2–3% opacity). Ambient light should differ subtly per section (e.g. Inbox cooler, Reports warmer).
- **Accent:** one signature accent — a luminous **"Krasis Ember"** (warm amber-gold, e.g. around `#FFB547`) used sparingly for primary actions, active states, focus rings and the logo mark. Secondary semantic colours: success (soft green), warning (amber), danger (soft red), info (ice blue) — all desaturated for dark mode.
- **Text:** primary `rgba(255,255,255,0.92)`, secondary `0.62`, tertiary `0.40`. Never pure white body text.
- **Typography:** system font stack first — `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", "Segoe UI", system-ui, sans-serif` (so Apple devices render the native font; do not bundle Apple font files). Self-host **Inter** (variable) as the fallback, plus a Devanagari-capable family (e.g. Noto Sans Devanagari) for Hindi/Marathi. Tight tracking on large display text (-0.02em to -0.035em), generous line-height on body. Type scale: 12 / 13 / 15 / 17 / 20 / 24 / 32 / 44 / 64 / 88. Tabular numerals for all money and metrics.
- **Corner radii (continuous, "squircle" feel):** chips 999px, buttons 14–999px (pill for primary), inputs 14px, cards 24px, sheets/modals 32px, phone frames 56px. Use a squircle/smooth-corner technique (e.g. SVG mask or `corner-shape` where supported with fallback) on large cards so corners look continuous, not circular.
- **Spacing:** 4px base grid; layouts breathe — generous padding (24–32px in cards), never cramped.
- **Elevation:** expressed through glass thickness, blur, edge light and shadow — not heavy drop shadows.

### 3.2 Liquid Glass material (build as reusable components)
Create `<Glass>` with variants `thin | regular | thick | clear`, used for cards, nav bars, tab bars, sheets, popovers, toolbars and buttons.

Each glass surface layers:
1. **Backdrop:** `backdrop-filter: blur(20–40px) saturate(160–190%)` with a very low-opacity tint (`rgba(255,255,255,0.04–0.10)`).
2. **Refraction (progressive enhancement):** an SVG `feDisplacementMap` / `feTurbulence` filter that slightly bends content behind the edges of the glass, the way real glass lenses do. Enable only where supported (Chromium); detect and fall back gracefully to blur-only on Safari/Firefox. Keep it subtle — edges, not the whole surface.
3. **Edge light:** 1px inner border with a gradient (bright at top-left, fading to near-transparent at bottom-right) + a soft inner highlight line along the top edge.
4. **Specular highlight that follows the pointer:** a radial highlight that tracks cursor position over the surface (CSS variables `--mx`, `--my` updated on pointermove, throttled with rAF). On touch devices, the highlight follows the finger while pressed and gently responds to device tilt if permission is available (optional, off by default).
5. **Depth shadow:** large, very soft, low-opacity shadow plus a tight contact shadow.
6. **Noise:** tiny grain to avoid banding.

### 3.3 Liquid Glass interactive buttons (signature component)
`<GlassButton>` variants: `primary` (ember-tinted glass with inner glow), `secondary` (clear glass), `ghost`, `destructive`, `icon` (circular), and `pill-segment` (segmented control).
Behaviour:
- **Hover:** glass brightens slightly, specular highlight follows cursor, edge light intensifies.
- **Press:** spring scale to ~0.96 with a "liquid" squash (scaleX 1.02 / scaleY 0.95 for wide buttons), inner highlight dips, a soft light ripple spreads from the touch point; release springs back with slight overshoot (spring stiffness ~400, damping ~28).
- **Morphing:** buttons can morph into their result — e.g. "Approve" pill morphs into a check-mark circle, "Publish" expands into a progress bar then into "Live ●". Use shared-layout animations.
- **Segmented controls / tab bars:** the selected indicator is a glass "droplet" that slides and stretches (gooey/elastic) between options.
- **Focus:** visible ember focus ring for keyboard users (accessibility is non-negotiable).
- **Haptics feel:** on mobile, call `navigator.vibrate(8)` on primary presses where supported (tiny, optional, user-toggleable).

### 3.4 Other components (all glass-themed)
Floating tab bar (mobile, bottom, detached from edges with rounded glass capsule that shrinks on scroll), sidebar (desktop, glass, collapsible), top toolbar with large title that collapses into an inline title on scroll (iOS large-title behaviour), sheets (bottom sheets on mobile with drag-to-dismiss and detents; centered modals on desktop), popovers, context menus (long-press/right-click with blur-the-world behind), toasts (Dynamic-Island-style capsule that expands from the top with status — e.g. "Campaign sent · 1,240 customers"), switches, sliders, steppers, segmented controls, search fields, date/time pickers (wheel style on mobile), stat cards, sparkline cards, list rows with swipe actions (swipe to approve / archive), avatars, chips/tags, progress rings, skeleton shimmer in glass, empty states with a small illustration + one clear action.

### 3.5 Motion principles
- Spring-based everything; no linear easing on UI.
- Durations: micro 120–180ms, standard 240–320ms, big transitions 450–600ms.
- Shared-element transitions between list → detail (e.g. booking row expands into booking sheet).
- Content reveals: staggered fade+rise (8–12px) with blur-to-sharp.
- Numbers count up when they enter view; money values animate digit-by-digit (odometer).
- Respect `prefers-reduced-motion`: replace movement with simple fades, disable ambient gradient motion and refraction.
- Performance: 60fps on a mid-range Android. Limit simultaneous backdrop-filter layers; avoid blur on very large scrolling areas; test and document.

### 3.6 Logo & brand
Create a simple Krasis One wordmark and mark (SVG): "KRASIS" in refined, wide-tracked caps + a glowing ember "1" or a glass droplet/orb mark. Animated version: the orb "breathes" softly when Krasis One is thinking. Favicon, app icon (rounded square, glass orb on deep gradient), OG image.

### 3.7 Build a living style guide
Route `/design` showing every token, the glass variants, every button state (hover/press/disabled/loading/morph), every component, motion samples, and type specimens in English, Hindi and Marathi. Build this FIRST (Phase 1) and get it perfect before building screens.

---

## 4. APP STRUCTURE (routes)

```
/                       Marketing site (Krasis One landing)
/pricing                Pricing page
/demo                   Guided demo launcher ("Play the story")
/design                 Living style guide
/app                    Owner app (dashboard shell)
  /app/home
  /app/chat             Chat with Krasis One (the "manager" conversation)
  /app/approvals
  /app/inbox            Customer conversations
  /app/bookings
  /app/orders
  /app/customers
  /app/campaigns
  /app/creatives
  /app/ads
  /app/reviews
  /app/website          Website builder / editor / versions / domain
  /app/reports
  /app/automations
  /app/settings         Business profile, hours, brand kit, team, limits, billing, integrations, language
/onboarding             Onboarding flow (owner's first 15 minutes)
/simulator              Two-phone simulator: Owner phone + Customer phone side by side
/sites/[tenant]         Rendered demo customer websites (one per vertical)
/admin                  Internal console (lower priority, still polished)
```

App shell: desktop = glass sidebar + content; tablet = collapsible rail; mobile = floating glass tab bar (Home, Chat, Inbox, Bookings, More) and installable PWA manifest so it can be added to the home screen and feel native.

**Tenant switcher** (top-left) to jump between demo businesses. **Language switcher** (EN / हिं / मरा). **"Reset demo"** in a dev menu (⌘K command palette also lists every screen and demo action).

---

## 5. DEMO DATA (seed — make it feel real)

Create rich seed data in `lib/mock/seed/` for five demo businesses, all in Pune unless noted, with Indian names, realistic ₹ prices, addresses, photos (use royalty-free placeholder imagery via local files or a clearly-licensed source; no images of real public figures), and 8 weeks of history:

1. **Ember & Oak Café** — specialty café, Baner (vertical: café)
2. **Nocturne Lounge** — cocktail lounge & kitchen, Koregaon Park (vertical: bar/lounge — ads restricted to events/food)
3. **Gilded Shears Salon** — unisex salon & spa, Aundh (vertical: salon)
4. **Maison Terra** — home décor & furniture boutique, Kalyani Nagar (vertical: home décor)
5. **Pulse Studio** — boutique fitness studio, Viman Nagar (vertical: gym/fitness)

Each tenant has: business profile, hours, brand kit (logo, colors, fonts, tone), catalog/menu/services (20–60 items), 300–1,500 customers with visit histories and consent flags, 40–120 customer conversations (mix of English, Hindi, Marathi, Hinglish, voice-note transcripts), bookings across the past and next 2 weeks, orders, 6–10 campaigns with results, creatives, 2–4 ad campaigns with daily performance, 30–80 Google-style reviews, automations, 8 weekly reports, approval history, and a subscription/billing history.

Numbers must be internally consistent (report totals = sum of underlying orders/bookings; campaign results match attributed events).

---

## 6. THE SIMULATED AI ("Krasis One" agent)

No real LLM. Build a **scripted + rules-based simulator** in `lib/agent-sim/` that makes the chat feel genuinely intelligent:

- **Intent matching** over the owner's typed message (keyword/regex + fuzzy matching, in English/Hindi/Hinglish) mapped to ~40 intents (make website, change hours, change price, add item, run offer, Diwali campaign, win back customers, spend on ads, show this week's numbers, who are my best customers, reply to reviews, pause ads, etc.).
- Each intent runs a **scripted multi-step "agent run"** that visibly shows the agent working: a glass "thinking" capsule with the breathing orb → a live checklist of steps ticking off ("Reading your menu… Picking 3 creative styles… Estimating audience: 842 customers…") → rich result cards in chat (site preview card, campaign card, creative carousel, ad plan card, chart card, booking list card).
- **Approval cards** inside chat for anything that spends money or messages customers: shows amount, audience size, preview, estimated cost; buttons **Approve / Edit / Cancel** (Liquid Glass, morphing on press). Approving triggers the simulated outcome over time (e.g. campaign "sending" progress, then results trickling in over ~20 seconds of demo time).
- **Typing simulation:** responses stream in word-by-word at a natural speed.
- **Voice notes:** a mic button records (or fakes) a voice note → shows waveform → shows a transcript ("मेरे cafe के लिए Sunday brunch का offer बनाओ") → agent responds in the same language.
- **Fallback:** unknown requests get a graceful, on-brand reply with 3 tappable suggestion chips.
- **Suggestion chips** under the input change with context ("Run a weekend offer", "How did last week go?", "Make my site darker").
- **Proactive messages:** on certain days the agent starts the conversation ("Ganesh Chaturthi is in 10 days — want me to plan an offer?") with a one-tap "Do it".
- Keep the simulator data-driven (intents + scripts in JSON/TS config) so it's easy to add more.
- Add a hidden toggle in settings: "Use live AI (future)" — disabled, with a tooltip "Available when backend is connected". This shows where the real agent plugs in.

The **customer-side agent** (front desk) is simulated the same way: customers asking menu questions, prices, booking a table, ordering, asking in Marathi, an angry customer being handed to the owner, a prompt-injection attempt being politely refused.

---

## 7. SCREEN-BY-SCREEN SPEC

### 7.1 Marketing site (`/`, `/pricing`)
Cinematic, dark, Apple-launch-event energy. Lenis smooth scroll + GSAP:
1. **Hero:** giant headline "Your whole growth team. In one chat." over the ambient glass gradient; a floating glass phone shows a live chat animation (owner says "Run a Sunday brunch offer" → Krasis One builds it → approval → "₹38,400 made this weekend"). CTA glass buttons: "See it in action" (→ /demo) and "Join the pilot".
2. **Pinned scroll story:** the phone stays pinned while the sections change around it — "It builds your website" (site assembles itself from glass tiles), "It answers your customers at 2am", "It fills your tables", "It runs your offers", "It brings regulars back", "It tells you exactly what it earned you" (odometer counting up).
3. **Feature bento grid** in glass cards with micro-interactions on hover.
4. **"Asks before it spends"** — trust section showing an approval card morphing to approved.
5. **Languages** — the same message shown in English, हिंदी and मराठी.
6. **Verticals carousel** — the five demo businesses' websites as tilting glass cards.
7. **Pricing preview** → `/pricing`: three glass plan cards (Starter ₹999, Growth ₹2,999, Pro ₹6,999 — placeholders in one config file), monthly/annual segmented toggle with the droplet indicator, comparison table, FAQ accordion.
8. **Footer** with "Built by Krasis".
Lighthouse targets for the marketing pages: performance ≥ 90 mobile, accessibility ≥ 95.

### 7.2 Onboarding (`/onboarding`)
Simulates the owner's first 15 minutes as a chat-led flow inside a glass phone (mobile: full screen):
business name → type (glass tiles) → area (map card) → hours (wheel pickers) → upload menu photo (fake upload → "Reading your menu…" → extracted items list to confirm) → upload photos → **3 brand style directions** shown as swipeable glass cards (each a mini rendered site preview) → pick one → "Building your website…" with an assembling animation → preview → **Publish** (approval) → confetti-free, tasteful "You're live" moment with the URL `embersandoak.krasisone.site` (placeholder) → connect WhatsApp (simulated steps) → trial started. Progress shown as a subtle glass progress capsule at top.

### 7.3 Home (`/app/home`)
Large title "Good evening, Arrth" (time-aware). Hero glass card: **"Krasis One made you ₹1,42,800 this week"** with odometer, measured vs estimated split, sparkline. Then: Today (bookings, orders, messages needing attention), pending approvals (swipeable cards), live activity feed ("Replied to Priya about brunch timing · 2m"), quick actions (glass icon buttons), this week's suggestion card with "Do it".

### 7.4 Chat with Krasis One (`/app/chat`)
The heart of the product. iMessage-grade chat polish in dark glass: owner bubbles in ember-tinted glass, Krasis One bubbles in clear glass, rich cards (§6), approval cards, voice notes, image messages, suggestion chips, the breathing orb avatar, the agent's live step checklist, scroll-to-bottom glass button, long-press context menu on messages (copy, pin, "remember this").

### 7.5 Approvals (`/app/approvals`)
Stack of glass cards (Wallet-style stack that fans out on tap). Each: what, why, cost, audience, preview, expiry countdown. Swipe right to approve, left to decline, tap to edit. History tab with decisions.

### 7.6 Inbox (`/app/inbox`)
Customer conversations list (filters as segmented control: All / Bot handling / Needs you / Closed), unread dots, language tags. Conversation view: customer chat with bot replies marked by a small orb badge; "Take over" glass button morphs into "You're handling this"; quick replies; right-side (desktop) or sheet (mobile) customer panel: visits, lifetime value, tags, consent status, past orders/bookings. Show the 24-hour reply window as a subtle timer chip ("Free replies for 6h 12m").

### 7.7 Bookings (`/app/bookings`)
Day / Week views with glass time grid, table/resource lanes (tables for café/lounge, stylists for salon, class slots for studio), drag to reschedule (with spring physics), tap to open booking sheet, create booking sheet, no-show marking, "Today's summary" card, reminders status.

### 7.8 Orders (`/app/orders`)
Kanban (New → Preparing → Ready → Completed) on desktop, segmented list on mobile; order sheet with items, payment status (simulated payment link: "Paid via UPI"), pickup/delivery.

### 7.9 Customers (`/app/customers`)
Searchable list with avatars, tags, LTV, last visit; customer detail with timeline. **Segments** builder: natural-language input ("came twice but not in the last month") → shows the generated rule as editable glass chips → live audience count animating.

### 7.10 Campaigns (`/app/campaigns`)
List with status pills and results; campaign builder wizard (goal → audience → offer & coupon → message preview in a phone mockup → creative → schedule → cost estimate → approval). Campaign detail: funnel (sent → delivered → read → replied → redeemed → revenue) as an animated glass funnel, timeline, top responders.

### 7.11 Creatives (`/app/creatives`)
Grid of generated creatives (post 1:1, 4:5, story 9:16) in each tenant's brand style; generate flow ("Make a Diwali post") → 3 variants appear with a reveal animation → pick, tweak text, download (export the mock image). Creatives must look genuinely well-designed — build them as real HTML/SVG compositions using brand kit tokens, rendered to images client-side.

### 7.12 Ads (`/app/ads`)
Ad campaigns with spend vs cap rings, results, daily chart; "Propose campaign" flow showing audience radius on a stylised dark map, budget slider (glass), duration stepper, creative picker, expected results shown as a range with honest uncertainty copy, approval. Simulated daily optimisation log ("Paused variant B — cost per chat 2.3× higher"). A visible **monthly hard cap** setting.

### 7.13 Reviews (`/app/reviews`)
Rating summary, review list, AI reply drafts with Edit/Post, auto-reply settings (auto for 4–5★, approval for ≤3★), "Request reviews" campaign shortcut.

### 7.14 Website (`/app/website`)
Live preview of the tenant's site in a device frame (desktop / tablet / phone segmented toggle). Chat-style edit box ("make the hero darker", "add Sunday brunch section") → simulated change applies to the preview with a before/after slider. Sections panel (reorder by drag), theme panel, version history with one-tap rollback, domain panel (simulated connect flow with DNS steps), SEO panel, Publish button with the morphing progress → "Live ●".

### 7.15 Reports (`/app/reports`)
Weekly report as a beautiful glass "story" (tap through like stories): headline revenue, new vs returning customers, best campaign, best-selling items, busiest hours heatmap, one suggestion. Plus a full analytics view with date range picker and charts. Always label **Measured** vs **Estimated** revenue clearly.

### 7.16 Automations (`/app/automations`)
Toggle cards: win-back, birthday, post-visit thank-you + review ask, abandoned booking follow-up, festival suggestions — each with a small visual flow, frequency cap, and stats.

### 7.17 Settings (`/app/settings`)
Grouped glass list (iOS Settings style): Business profile, Hours, Brand kit (live preview), Team (roles), Limits & approvals (monthly ad cap, max messages per customer per week, auto-approve rules), Channels (WhatsApp, Instagram, Google — simulated connected states), Language, Notifications, Billing (plan, usage meters, invoices list with GST details — mock), Data & privacy (export / delete requests — mock), Reset demo.

### 7.18 Two-phone Simulator (`/simulator`)
The best demo surface. Two realistic glass phone frames side by side (stack on mobile with a switcher):
- **Left: Owner's phone** — the owner's chat with Krasis One.
- **Right: Customer's phone** — a customer chatting with the business.
Use a generic messaging-app look (dark, green-free, Krasis One styled) — do not copy any real messaging app's branding.
Scenario picker (glass menu): "Customer books a table in Marathi", "Customer orders & pays", "Owner launches a weekend offer → customer receives it → redeems coupon → owner sees revenue", "Angry customer gets handed to owner", "Owner approves an ad → chats start coming in". Events flow between the two phones live (the owner gets a notification banner when the customer books). Play / pause / step / speed (1×, 2×, 4×) controls.

### 7.19 Guided demo (`/demo`)
"Play the story" — a presenter mode that auto-drives the product through the full journey (onboarding → site live → first customer booking → weekend campaign → ad → weekly report "₹1,42,800") with a glass caption bar explaining each step, chapter dots, and keyboard controls (←/→, space). Perfect for pitching. Any chapter can be jumped into and continued manually.

### 7.20 Demo customer websites (`/sites/[tenant]`)
Five complete, separate, cinematic websites — one per demo business — showing what Krasis One generates. **These are NOT in the Krasis One dark glass style**; each uses its own brand kit (Ember & Oak warm and editorial, Nocturne moody and neon-tinged, Gilded Shears soft luxe, Maison Terra earthy and architectural, Pulse Studio bold and kinetic). Krasis-studio quality: scroll-driven storytelling, parallax, pinned sections, magnetic CTAs, page transitions, menu/services from the catalog, booking widget (writes into the mock store and appears in the owner app!), reviews, gallery, map + hours with "open now", chat CTA. Mobile-first, `prefers-reduced-motion` respected, Lighthouse mobile performance ≥ 90.

### 7.21 Admin console (`/admin`)
Lower priority but polished: tenants table with health, usage, costs and margin; agent-run explorer (fake traces showing steps/tool calls); global kill switches (pause all broadcasts/ads) as glass toggles; MRR/churn charts.

---

## 8. CROSS-CUTTING BEHAVIOUR
- **Everything connects:** a booking made on a demo website appears in Bookings and Inbox; approving a campaign changes Home stats and Reports; editing hours in chat updates Settings and the website preview. One shared mock store makes the prototype feel alive.
- **Time travel (dev menu):** "Advance 1 day / 1 week" to show automations, reports and campaign results maturing.
- **States everywhere:** loading (glass skeleton shimmer), empty, error (with retry), success, offline banner.
- **i18n:** all UI strings in EN/HI/MR files; layouts must not break with longer Hindi/Marathi strings.
- **Accessibility:** WCAG AA contrast even on glass (test text over the brightest gradient state; add tint behind text where needed), full keyboard navigation, focus rings, ARIA via Radix, screen-reader labels, reduced-motion and reduced-transparency support (`prefers-reduced-transparency` → solid dark surfaces).
- **Responsiveness:** designed mobile-first for the owner app (owners live on phones) and desktop-first for the marketing site; test 375, 390, 430, 768, 1024, 1440, 1920 widths.
- **Performance:** route-level code splitting, lazy-load heavy demo sites and charts, image optimisation, keep JS lean; 60fps scrolling on mid-range Android.

---

## 9. FOLDER STRUCTURE
```
app/                 routes (marketing, app, onboarding, simulator, demo, sites, admin, design)
components/
  glass/             Glass, GlassButton, GlassCard, GlassSheet, TabBar, Segmented, Toast…
  app/               owner-app feature components
  marketing/
  simulator/
  sites/             per-tenant site themes and sections
lib/
  types/             entity types + zod schemas (future API contract)
  services/          service interfaces + mock implementations
  mock/seed/         seed data generators (deterministic, seeded RNG)
  store/             zustand store + persistence + reset + time travel
  agent-sim/         intents, scripts, streaming, approvals
  i18n/
  format/            ₹ and date formatting
styles/              tokens.css, glass.css, motion presets
public/              images, icons, manifest
docs/                BRIEF, PLAN, DECISIONS, screenshots
```

---

## 10. TESTING & QA
- Unit tests for formatting, seed consistency (totals add up), agent-sim intent matching (EN/HI/Hinglish samples), store actions.
- Playwright: smoke-test every route; E2E for the guided demo, onboarding, campaign approval, booking from a demo site appearing in the owner app.
- Visual regression screenshots for the style guide and key screens at mobile + desktop.
- Manual QA checklist in `docs/QA.md` (Safari iOS, Chrome Android, Chrome/Safari/Firefox desktop — glass fallbacks verified).

---

## 11. DELIVERABLES
- Repo that runs with `pnpm i && pnpm dev`, builds with `pnpm build`, zero env vars.
- Deployed Vercel preview URL (I'll connect the project; ask me when ready).
- `docs/` with plan, decisions, QA checklist, screenshots per phase.
- A short `docs/BACKEND-HANDOFF.md`: list of every service interface and the real integrations each will need later (WhatsApp Business Platform, Meta Ads, Razorpay, Google Business Profile, LLM + speech + image providers, domains), so the future backend build has a clear contract.

---

## 12. BUILD PHASES

**Phase 1 — Design system (the foundation; get it perfect)**
Tokens, ambient background, Glass variants with refraction + specular, GlassButton with all states and morphs, all components in §3.4, motion presets, logo, `/design` style guide.
✅ I review `/design` on desktop + phone and approve the look before anything else.

**Phase 2 — Shell, mock data, service layer**
App shell (sidebar / tab bar), command palette, tenant + language switchers, seed data for all 5 tenants, store, services, time travel, reset.
✅ Navigating every route works; data consistent; looks premium even with placeholder screens.

**Phase 3 — Chat with Krasis One + agent simulator + Approvals + Home**
✅ 40 intents work in EN/HI/Hinglish; approval cards morph; results flow to Home.

**Phase 4 — Inbox, Bookings, Orders, Customers & Segments**
✅ Full front-desk story works end to end inside the app.

**Phase 5 — Campaigns, Creatives, Ads, Reviews, Automations, Reports**
✅ "Owner launches weekend offer" story produces believable, consistent results and a beautiful weekly report.

**Phase 6 — Website editor + five demo customer websites + onboarding**
✅ Each demo site is portfolio-worthy; bookings from sites appear in the app; onboarding goes from "Hi" to "You're live".

**Phase 7 — Simulator, Guided demo, Marketing site, Pricing, Admin**
✅ `/demo` plays start to finish flawlessly; marketing site hits Lighthouse targets.

**Phase 8 — Polish & QA**
Cross-browser glass fallbacks, accessibility pass, performance pass, i18n pass, all tests green, deployed preview.
✅ I can hand my phone to a café owner, open the PWA, and they believe it's a real product.

---

## 13. COPY TONE
Calm, confident, warm, short. Talks like a sharp manager, not a robot or a hype marketer. Indian context without clichés. Example agent line: "Done. Sunday brunch offer is ready for 842 regulars — 15% off, Sundays 10–1. It'll cost about ₹270 to send. Approve?"

---

## 14. NEVER DO
- Never add a backend, database, server actions with data, or real third-party API calls in this phase.
- Never use Apple logos, SF Symbols, bundled Apple fonts, or copy Apple/WhatsApp screens or branding.
- Never use pure black backgrounds or pure white body text.
- Never ship a screen that looks like a default component-library template.
- Never let glass reduce text contrast below WCAG AA.
- Never use linear easing for UI motion or ignore reduced-motion / reduced-transparency.
- Never show inconsistent numbers between screens.
- Never use images of real people who didn't consent, or copyrighted characters/brands, in demo content.
- Never mark a phase done with failing tests, console errors, or layout breaks.

---

Start by reading this brief end to end, then write `docs/PLAN.md` with your questions. Do not write application code until I approve the plan. Phase 1 (the design system) is the most important phase — take the time to make the Liquid Glass feel genuinely premium.
