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
| 2026-12-18 | Product first, no showcase page: `/` → `/app/home`; `/design` deferred | Founder feedback: "has to be an interactive platform like the actual product, not descriptive". The style guide comes back later as a real route only once screens exist. |
| 2026-12-18 | No orb anywhere; agent avatar is the supplied "K one" icon | Founder: "remove that gold ball". Brief v2 also forbids glowing orbs. |
| 2026-12-18 | **Design system → "Gallery OS"** (brief v2 from the Prototype Kit) | Founder supplied the kit + new brief: smoked dark glass windows over public-domain paintings, terracotta accent, dense pro-tool UI, no glows. Supersedes "Dark Liquid Glass" ambient blobs + ember. |
| 2026-12-18 | Wallpapers from The Met Open Access (CC0), 12 paintings, WebP 2560/1440/828 + inline LQIP | Met marks each object `isPublicDomain` with CC0 images: verifiable licence. AVIF skipped (local ImageMagick can't encode it); WebP is within budget (~5 MB for all sizes). Credits in `public/wallpapers/CREDITS.md`. Default: Church, *The Parthenon* (golden, marble temple). |
| 2026-12-18 | Token rename `ember` → `accent` (Krasis Terracotta #F2683C); `accent-text` #F7916C for terracotta text on glass; `accent-ink` for text on solid terracotta | One neutral token name survives future palette changes; terracotta fill fails AA with white text, so primary buttons use dark ink. |
| 2026-12-18 | Desktop = window manager (main window + side windows: activity log, agent graph, new booking); drag, resize, snap to halves/full, minimise to toolbar dock, z-order, persisted | Brief v2 §3.3. Main window fills the work area with CSS until moved, so it server-renders and becomes the full-screen glass screen on phones with the same DOM. |
| 2026-12-18 | Edge refraction is opt-in (`data-refract`), off by default | Brief v2: "subtle — the painting should bend slightly at window edges, nothing more"; full-window displacement costs too much. |
| 2026-12-18 | Glass inside animated wrappers must not use CSS `filter` on the wrapper | A `filter` on an ancestor makes it a backdrop root; the glass inside stops blurring the page. |
| 2026-12-18 | Tailwind default palette removed, but `white`/`black` re-added | `--color-*: initial` also removed white, so `border-white/x` silently fell back to currentColor (bright lines). |
| 2026-12-18 | Unbuilt sections route to an honest placeholder ("arrives in phase N") with a one-tap agent prompt | Every sidebar row navigates; nothing is a dead control. |

## Live chat brain (Dec 2026)
- **Real AI in the chat, no backend.** GitHub Pages can't hold a secret, so the chat calls the Claude Messages API directly from the browser with the owner's own key (Settings → AI brain, or the "Live AI / Demo brain" pill in the chat header). The key lives in localStorage (`k1-ai`) only.
- **Tools, not free text.** `lib/ai/brain.ts` gives Claude one tool per app action (overview, bookings, add/move booking, revenue, customers, inbox, reply in chat, draft offer, draft ad, review replies, money, operations, draft reorder, set hours, follow-up chips). Tool inputs are validated with zod before they run. Reads attach the same cards the scripted engine uses; anything that spends money or messages many customers comes back as an approval card — nothing is sent without a tap.
- **Model chosen at runtime** from `models.list()` (newest Opus), with low effort for chat latency and the server-side refusal fallback on. Streaming text goes straight into the bubble; each tool call shows as a step.
- **Graceful fallback.** A rejected key is flagged and the scripted engine answers that message with a note; rate-limit and network errors fall back the same way.
- **Purchases are their own approval kind** (`purchase`): approving a stock reorder no longer adds campaign revenue.

## Live brain gets a backend (Dec 2026)
- Owners shouldn't need an API key for the AI to work, so the chat now goes through `POST /api/agent` on Vercel. The route adds the fixed system prompt and tool list from `lib/ai/spec.ts`, calls Claude, and relays the SDK stream (`toReadableStream` → `MessageStream.fromReadableStream`). Tools still run in the browser against the demo store, so the server holds no business data.
- Credentials: `ANTHROPIC_API_KEY` if set, otherwise Vercel AI Gateway authenticated by the deployment's OIDC token (or `AI_GATEWAY_API_KEY`). `KRASIS_MODEL` can pin a model; otherwise the newest Claude Opus listed is used.
- Guard rails: callers can't change the prompt, tools or model; 60 requests per IP per 10 minutes (per instance); body and history caps; CORS only for the Pages origin, *.vercel.app and localhost. `GET /api/agent` is a health check the app uses to show "Live AI".
- Route files are named `route.api.ts` and `pageExtensions` drops `api.ts` for the static Pages export, which instead calls the Vercel backend via `NEXT_PUBLIC_AGENT_URL`.

## Backgrounds, downloads, automation builder (Dec 2026)
- **Plain backgrounds** (White, Black, Burgundy) sit alongside the paintings in the wallpaper picker and the command palette. They're soft radial gradients, not flat fills, so the glass still has depth; none is pure black or pure white. On White the glass gets more opaque (`html[data-backdrop-light]`) so text keeps AA contrast.
- **Report downloads are generated in the browser** from the same seed data the screens show: the weekly report as a real PDF (jsPDF, loaded only when asked for) and nine Excel-ready CSV files (UTF-8 with BOM so Excel shows ₹). The PDF's built-in fonts have no ₹ glyph, so the PDF writes "Rs." with Indian grouping.
- **The backend's health check now makes one tiny model call** and caches the answer (10 min if OK, 2 min if not). Having credentials isn't enough — AI Gateway refuses calls until the team has a card on file — so "ready" now means "a call actually worked". When the backend can't reach Claude, the app answers with the built-in brain without an error card.
- **The built-in brain covers small talk and every screen** (`lib/agent-sim/more.ts`): greetings get today's snapshot instead of a refusal; each feature (orders, inbox, money, stock, licences, calendar, automations, campaigns, website, downloads, catering, staff, calls, channels) has an intent; and every button that hands a task to the chat has a matching answer. Short-message small talk is checked first, so "hi, run an offer" still runs the offer.
- **Automations are built in a sheet, not in chat:** pick when → what to do → the message (with a live preview) → ask-first. New ones are saved in the demo store with the seeded six, and every message can be edited in place.

## Free live AI with Gemini (Dec 2026)
- The owner has no card, and both ways to reach Claude (AI Gateway, Anthropic API) need one. Google's Gemini API has a free tier that needs only a Google account, so it's the stand-in until Claude is set up. Claude stays first choice: the server uses Gemini only while its Claude probe fails.
- **One adapter, no app changes:** `lib/ai/gemini.ts` takes the Claude request the app already builds, calls Gemini's streaming API, and emits Claude stream events as JSON lines (the format `MessageStream.toReadableStream()` writes), so the browser reads it exactly as before. Tools map to Gemini function declarations, tool results to function responses.
- Gemini wants each function call's thought signature back on the next request; the signature travels inside the `tool_use` id.
- The Gemini model is picked at runtime (newest stable "flash" model the key can use); `GEMINI_MODEL` can pin one.

## Ads parked; invoices and bills can be created

- Paid ads are switched off for now with one flag, `features.ads` in `lib/features.ts`, so they can come back unchanged. While off: no Ads nav item or route, no ad approval (store v3 migration drops one saved by older visits), the chat answers ad requests with a WhatsApp-offer suggestion, the `draft_ad` tool is not sent to the model, and the ads CSV is skipped. The seed for ads stays in `lib/mock/growth.ts`.
- The Instagram ad's ₹12,200 is gone from attributed revenue, so this week is ₹1,30,600 (measured ₹1,06,400 + estimated ₹24,200); the trend's last point and the daily split were rescaled to match, and the Meta ad expense became a print bill of the same amount. Tests check the totals still add up.
- Invoices and expenses now live in the demo store (`invoices`, `expenses`, add/patch actions). `DataView` accepts `onPatch` for store-backed rows and `select` to open a row a parent just created.
- New invoices take line items with 5% GST on top (`invoiceTotals`), numbers continue from the highest (`nextInvoiceNumber`), and save as a draft or send. Bills take the total with GST and work out the claimable GST from the rate. Any invoice downloads as a PDF (CGST/SGST split; seeded invoices show one line that keeps their exact total).
- The talk bar hides while a sheet or dialog is open, so it never covers a form's buttons on a phone.

## Solid black default + light mode
- The default background is a flat near-black (#0a0a0b) solid; paintings stay optional. Dark stays the default theme.
- Light mode is a preference (Settings → Appearance), not a system follow: the owner picks it. It swaps token channels (`--k1-fg`, `--k1-glass`, text, hairlines, status colours tuned for AA on light glass) rather than restyling components; the Tailwind `white` colour is the overlay channel, so every `white/x` utility flips. Light glass is warm paper-tinted with soft shadows and a bright top rim — still no glows. The supplied dark-ink wordmark is used in light mode.
- Update (owner correction): no background setting at all, only Dark/Light. Dark mode sits on the near-black (#0a0a0b), light mode on the soft White, and in light mode the glass itself is white (white tint, neutral shadows, more opaque). The painting/Burgundy picker is removed from Settings, the top bar and the command palette; prefs v2 wipes any background a device had saved.

## Ask by options, no typing
- Owner's call: the assistant is a menu of questions, not a chat box. There is no text field or voice button for the assistant anywhere (Chat, the floating bar, ⌘K). Each question is answered from the business's own data by the built-in brain, so answers are instant, free, consistent and never invent numbers.
- Live AI (Claude/Gemini) is parked behind `features.liveAI = false`, not deleted: the backend, key settings and AI tools come back by flipping it. Settings no longer shows the AI brain card.
- `lib/agent-sim/questions.test.ts` checks every question in the menu reaches its own real answer (no fallback, no two questions with the same answer). Follow-up chips under answers stay, since they're options too.

## Live messaging server (owner request)
- Supabase over Firebase: real Postgres with row-level security the tests can prove, built-in email-link sign-in, realtime on table changes, and a Mumbai region. Firebase would need its own security-rules language and a separate Functions setup.
- One server (the existing Vercel project `krasis-one-agent`) holds every secret. Browsers read only their own rows via RLS and never write to the database directly.
- Email by Resend (simple API, signed webhooks, inbound email). Each business gets an unguessable inbound address, so customer replies land in its inbox.
- WhatsApp by Meta's Cloud API directly (no reseller), with the 24-hour window, opt-in and templates enforced on the server, not just the UI.
- The app fetches Supabase's public URL and anon key from `GET /api/config`, so setting the server up needs no app rebuild. With nothing set up, the app stays on demo data.
- The demo inbox stays as is; the live inbox is a separate view (`/app/inbox?live=1`) so the demo never mixes with real customers.
