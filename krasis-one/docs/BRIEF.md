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

## 3. DESIGN SYSTEM — "Gallery OS" (dark smoked glass over classical paintings)

**The look in one line:** a personal operating system for your business. Full-screen classical oil paintings as the wallpaper, with dark, smoked Liquid Glass windows floating over them — dense, precise, quietly powerful. Think a macOS-style desktop crossed with a museum: Renaissance/neoclassical canvases (marble temples, golden skies, crowds, columns) behind crisp, information-rich dark glass panels.

Reference mood: "personal OS" setups where an old-master painting fills the screen and translucent dark windows (sidebar, terminal-like panels, dashboards, an agent graph, a floating "talk to the AI" pill) sit on top. **Inspired by, never copied** — build Krasis One's own design system; do not copy any specific product's layout, icons or branding, and no Apple logos, SF Symbols, bundled Apple fonts or Apple/WhatsApp trade dress.

**No glows.** No neon, bloom, outer glows, glowing orbs or light-emitting effects anywhere in the product UI. Depth comes from blur, translucency, hairline edges, shading and shadow only.

### 3.1 Wallpapers (the signature)
- Ship a curated set of **8–12 public-domain paintings** (pre-1900 old masters, e.g. neoclassical, Romantic and Baroque landscapes and history scenes; Thomas Cole, Claude Lorrain, Hubert Robert, Jacques-Louis David, J.M.W. Turner, Canaletto–type works). **Use only works that are verifiably public domain** with images from sources that release them as public domain/CC0 (e.g. museum open-access collections such as the Met, Rijksmuseum, National Gallery of Art, Art Institute of Chicago). Record title, artist, year, source URL and licence for each in `public/wallpapers/CREDITS.md`; show a tiny tasteful credit in Settings → Wallpaper.
- Optimise them: AVIF/WebP, 2560px and 1440px and 828px variants, blurhash/LQIP placeholder, lazy decode.
- Each tenant/user can pick a wallpaper (Settings → Wallpaper, a grid of glass thumbnails). Default: a warm, golden-hour classical landscape with architecture.
- A very subtle slow **Ken Burns drift** (scale 1.00→1.04 over ~60s) on the wallpaper; disabled with reduced motion.
- A soft dark vignette + 10–20% darkening layer over the painting so glass stays readable; never lose the painting entirely.

### 3.2 Foundations
- **Glass tint:** smoked dark glass — `rgba(14,14,16,0.55–0.72)` with `backdrop-filter: blur(24–36px) saturate(140–170%)`. The painting's colours should be visibly but softly present through every window.
- **Text:** primary `rgba(255,255,255,0.92)`, secondary `0.60`, tertiary `0.38`. Never pure white body text.
- **Accent:** one warm **"Krasis Terracotta"** orange (around `#F2683C`, tune for AA contrast on smoked glass), used for active states, key numbers, chart lines, primary actions and focus rings — sparingly, flat, never glowing. Secondary semantic colours desaturated (success sage green, warning ochre, danger brick red, info slate blue) so they sit naturally with old-master palettes.
- **Neutral ink for brand:** off-white `#EEEDE9` (from the Krasis One logo).
- **Typography:** UI uses the system stack first — `-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", system-ui, sans-serif` (self-host Inter variable as fallback; Noto Sans Devanagari for Hindi/Marathi). Small, dense, precise: base UI text 13px, labels 11px uppercase with +0.06em tracking for section headers ("WORKSPACES", "DEVICES"-style), numbers tabular. Large display moments (marketing hero, report headlines, empty-state titles) may use an elegant italic serif to echo the logo's "Kra" (a free high-contrast italic serif such as Instrument Serif; never bundle commercial fonts).
- **Radii:** windows 14–18px, panels/cards 12px, inputs/buttons 10px, pills 999px, phone frames 48px. Continuous-corner feel on windows.
- **Borders:** every glass surface has a 1px hairline `rgba(255,255,255,0.08–0.14)` with a slightly brighter top edge (`0.18`) — light from above, not a glow.
- **Shadows:** large, soft, dark (`0 30px 80px rgba(0,0,0,0.45)`) plus a tight contact shadow, so windows float above the painting.
- **Spacing:** 4px grid. Desktop UI is **information-dense** like a pro tool (tight rows, 28–32px list items, counters at row ends), but with generous outer margins so the painting breathes around windows.
- **Icons:** lucide-react (or Phosphor) at 14–16px, 1.5px stroke, consistent everywhere.

### 3.3 The desktop OS shell (desktop ≥1024px)
- The app renders as a **desktop**: painting wallpaper, a slim top **menu bar** (glass, 28px: Krasis One logo at left, tenant name, clock in IST, connection status, quick toggles), and **floating windows**.
- **Main window:** a large glass window with a **left sidebar** (sections with counts at the right of each row, e.g. Chat 3, Inbox 12, Bookings 18, Approvals 2…; grouped under small uppercase headers like BUSINESS / GROWTH / SETTINGS; a usage block at the bottom showing this month's messages, AI actions and ad spend vs caps as small bars) and a content area.
- **Windows can be opened, moved, resized, minimised and stacked** (e.g. open a customer conversation, a booking and the website preview side by side). Window chrome: three small circular window controls (neutral dark grey with hover symbols — not Apple's red/yellow/green), title, optional toolbar. Double-click title to maximise. Snap to halves/quarters. Remember layout per tenant in the store.
- **Floating vertical toolbar** (glass capsule on the edge) with quick actions: new campaign, new booking, generate creative, open website, search.
- **"Talk to Krasis One" bar:** a floating glass pill at the bottom centre of the desktop (like a command/voice bar) — click or press ⌘K / Space-hold to talk or type to the agent from anywhere; responses appear in a glass sheet above it. This is the product's signature interaction.
- **Spotlight-style command palette** (⌘K) listing every screen, customer, campaign and demo action.
- **Workspaces:** each demo business is a workspace in the sidebar switcher; switching cross-fades the wallpaper to that business's chosen painting.
- Tablet: single full-screen glass window over the painting with collapsible sidebar. **Mobile:** native-app feel — painting wallpaper behind full-height smoked-glass screens, floating glass tab bar (Home, Chat, Inbox, Bookings, More), bottom sheets with detents, and the "Talk to Krasis One" pill above the tab bar.

### 3.4 Liquid Glass interactive controls
`<Glass>` variants: `window`, `sidebar`, `panel`, `popover`, `pill`, `toolbar`. `<GlassButton>` variants: `primary` (terracotta fill at ~90% with subtle top highlight), `secondary` (smoked glass), `ghost`, `destructive`, `icon` (circular), `segmented` (pill group: e.g. "Shell / Claude / Codex"-style tab groups → for us "Chat / Inbox / Website").
Behaviour:
- **Hover:** glass lightens a step; hairline brightens; cursor-tracked **specular sheen** (a soft white gradient at ≤6% opacity that follows the pointer across the surface — reflection, not glow).
- **Press:** spring scale ~0.97 with slight liquid squash on wide buttons, sheen dips; release springs back (stiffness ~420, damping ~30).
- **Morphing:** buttons morph into results ("Approve" → check; "Publish" → progress → "Live").
- **Segmented controls / tabs:** a glass "droplet" indicator that slides and stretches between options.
- **Refraction (progressive enhancement):** subtle SVG displacement at glass edges on Chromium only, fallback to blur. Keep it subtle — the painting should bend slightly at window edges, nothing more.
- **Focus:** clear terracotta focus ring for keyboard users.

### 3.5 Components
Sidebar with counts and collapsible groups; tree lists (workspaces → sections → items, with chevrons); data tables (compact, monospace-tabular numbers, sortable, sticky header); stat rows; usage meters (thin bars with labels and %); analytics cards with **terracotta line charts on dark glass** (thin 1.5px lines, soft area fill ≤12% opacity, hover tooltip as a small glass card, time-range segmented control 1D/7D/30D/90D); **agent graph** (node graph showing Krasis One orchestrating sub-tasks/agents: curved hairline connectors, small circular glass nodes with icons, the active path in terracotta — used in Chat and Admin to visualise an agent run); terminal-style **activity log** panels (monospace, timestamps, subtle colour coding — "▸ Sent 842 messages · 2m"); toasts as small glass capsules at top-right; sheets, popovers, context menus (right-click everywhere sensible), switches, sliders, steppers, date pickers, search fields, chips/tags, avatars, skeleton shimmer in glass, empty states with italic-serif title + one action.

### 3.6 Motion principles
Spring-based, calm and fast. Window open: scale 0.96→1 + fade + blur-to-sharp (260ms). Minimise: genie-lite scale into the toolbar/dock (no gimmicky distortion). Shared-element transitions list → detail. Numbers count up; money ticks like an odometer. Charts draw their line on enter. Wallpaper cross-fades (600ms) on workspace switch. Respect `prefers-reduced-motion` (fades only, no Ken Burns, no refraction) and `prefers-reduced-transparency` (opaque dark surfaces, wallpaper dimmed heavily). Keep 60fps: cap simultaneous backdrop-filter layers, avoid blur on large scrolling regions, test on a mid-range Android.

### 3.7 Brand
Use the supplied **Krasis One logo** files (put them in `public/brand/`): the wordmark "Krasis." with the handwritten "one" at top right (off-white on dark), and the app icon (italic serif "K" with handwritten "one"). Use the wordmark in the menu bar, marketing nav and footer; the icon for favicon, PWA icon and loading screen. If the files aren't in the repo yet, ask me for them — do not redraw the logo. Loading/"thinking" state: the handwritten "one" subtly writes itself on (stroke-dash animation), no glow.

### 3.8 Living style guide
Route `/design`: wallpaper picker, every token, all glass variants over 3 different paintings, every button state, the desktop shell with sample windows, the agent graph, charts, tables, type specimens (EN/हिंदी/मराठी). Build this FIRST and get it perfect.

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

App shell: see §3.3 — desktop = the Gallery OS desktop (painting wallpaper, menu bar, floating windows, sidebar, toolbar, Talk-to-Krasis-One bar); tablet = single glass window; mobile = full-height glass screens + floating tab bar, installable PWA so it feels native.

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
- Each intent runs a **scripted multi-step "agent run"** that visibly shows the agent working: a glass "thinking" capsule (the handwritten "one" writing itself) plus a live **agent graph** of the sub-tasks → a live checklist of steps ticking off ("Reading your menu… Picking 3 creative styles… Estimating audience: 842 customers…") → rich result cards in chat (site preview card, campaign card, creative carousel, ad plan card, chart card, booking list card).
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
1. **Hero:** full-screen classical painting with the giant headline "Your whole growth team. In one chat." (headline in italic serif + bold sans, echoing the logo); a smoked-glass desktop window and a floating glass phone show a live chat animation; a floating glass phone shows a live chat animation (owner says "Run a Sunday brunch offer" → Krasis One builds it → approval → "₹38,400 made this weekend"). CTA glass buttons: "See it in action" (→ /demo) and "Join the pilot".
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
business name → type (glass tiles) → area (map card) → hours (wheel pickers) → upload menu photo (fake upload → "Reading your menu…" → extracted items list to confirm) → upload photos → **3 brand style directions** shown as swipeable glass cards (each a mini rendered site preview) → pick one → "Building your website…" with an assembling animation → preview → **Publish** (approval) → confetti-free, tasteful "You're live" moment with the URL `emberandoak.krasis.one` (placeholder) → connect WhatsApp (simulated steps) → trial started. Progress shown as a subtle glass progress capsule at top.

### 7.3 Home (`/app/home`)
Large title "Good evening, Arrth" (time-aware). Hero glass card: **"Krasis One made you ₹1,42,800 this week"** with odometer, measured vs estimated split, sparkline. Then: Today (bookings, orders, messages needing attention), pending approvals (swipeable cards), live activity feed ("Replied to Priya about brunch timing · 2m"), quick actions (glass icon buttons), this week's suggestion card with "Do it".

### 7.4 Chat with Krasis One (`/app/chat`)
The heart of the product. iMessage-grade chat polish in dark glass: owner bubbles in terracotta-tinted glass, Krasis One bubbles in smoked glass, rich cards (§6), approval cards, voice notes, image messages, suggestion chips, the Krasis One icon as avatar, the agent's live step checklist, scroll-to-bottom glass button, long-press context menu on messages (copy, pin, "remember this").

### 7.5 Approvals (`/app/approvals`)
Stack of glass cards (Wallet-style stack that fans out on tap). Each: what, why, cost, audience, preview, expiry countdown. Swipe right to approve, left to decline, tap to edit. History tab with decisions.

### 7.6 Inbox (`/app/inbox`)
Customer conversations list (filters as segmented control: All / Bot handling / Needs you / Closed), unread dots, language tags. Conversation view: customer chat with bot replies marked by a small Krasis One badge; "Take over" glass button morphs into "You're handling this"; quick replies; right-side (desktop) or sheet (mobile) customer panel: visits, lifetime value, tags, consent status, past orders/bookings. Show the 24-hour reply window as a subtle timer chip ("Free replies for 6h 12m").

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

**Phase 1 — Gallery OS design system (the foundation; get it perfect)**
Wallpapers (sourced, credited, optimised), tokens, the desktop OS shell (menu bar, windows, sidebar, toolbar, Talk-to-Krasis-One bar), Glass variants, GlassButton states and morphs, all components in §3.5 including charts and the agent graph, motion presets, logo integration, `/design` style guide.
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
- Never add glows, neon, bloom or light-emitting effects.
- Never use a painting or image that isn't verifiably public domain (credit every wallpaper).
- Never ship a screen that looks like a default component-library template.
- Never let glass or the painting behind it reduce text contrast below WCAG AA (test text over the brightest areas of every wallpaper).
- Never use linear easing for UI motion or ignore reduced-motion / reduced-transparency.
- Never show inconsistent numbers between screens.
- Never use images of real people who didn't consent, or copyrighted characters/brands, in demo content.
- Never mark a phase done with failing tests, console errors, or layout breaks.

---

Start by reading this brief end to end, then write `docs/PLAN.md` with your questions. Do not write application code until I approve the plan. Phase 1 (the design system) is the most important phase — take the time to make the Liquid Glass feel genuinely premium.
