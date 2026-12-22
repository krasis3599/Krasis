# Krasis One server — accounts, email, WhatsApp, automations

The app, the admin panel, the legal pages and the server all live on one Vercel project,
`krasis-one-agent` (https://krasis-one-agent.vercel.app), with one database (Supabase).
GitHub Pages is no longer used (the repository is private).

```
Krasis One app (/app)      ─┐  sign in with username + password (server only)
Admin panel   (/admin)     ─┴─▶ /api on the same origin ──▶ Supabase (Auth + Postgres)
Terms, privacy (/legal/…)       │                       ├─▶ Resend (built-in email) / Meta (WhatsApp)
                                │                       └─▶ Gmail / Outlook / Titan (linked mailboxes)
Resend / Meta ──signed webhooks──▶ /api/webhooks/* ──▶ Supabase ──realtime──▶ app
Vercel schedule (daily) ──▶ /api/cron/automations (mailbox check + "quiet customers")
```

## Security model
- **Invite only.** There is no sign-up anywhere and no Google/Apple sign-in. Krasis creates
  each account in the admin panel and gives the client a username and a **one-time password**
  (Krasis makes it up; the app never generates or shows one). The first sign-in forces the
  client to choose their own password before anything else opens; until then the database
  shows them nothing.
- **Sign-in only through the server.** Usernames map to a hidden, keyed address
  (HMAC with `AUTH_PEPPER`), so the Supabase sign-in endpoint can't be guessed or attacked
  directly. Limits: 30 tries / 10 min per IP; per username, 5 wrong → locked 15 min,
  10 → 1 h, 15+ → 24 h (unknown usernames are counted the same, so nobody can tell which
  exist). Every answer takes the same time and says the same thing.
- **Passwords:** 12–128 characters, not common, not a keyboard run, not containing the
  username or brand, and checked against known leaked passwords (Have I Been Pwned,
  k-anonymity — only the first 5 characters of a hash leave the server).
- **Two-step codes (authenticator app):** optional for clients (Settings → Security),
  **required for admins**. With two-step on, a password alone opens nothing: the server and
  the database both demand the second step.
- **Sessions:** signed out after 30 minutes idle (15 in the admin panel). "Sign out
  everywhere" ends every session. App and admin panel keep separate sessions.
- **Switching off / resetting** an account in the admin panel signs it out everywhere at once.
- **The database is read-only to browsers.** Row-level security: a signed-in client can only
  read rows of their own brand, only once their account is active and their own password is
  set. All writes go through the server. Secrets live only in Vercel env vars.
- **Webhooks are verified** (Meta `X-Hub-Signature-256`, Resend Svix signature) before
  anything is read. Every input is validated with size caps. Errors never leak details.
- Every admin action, sign-in problem, send and setting change is in the audit log
  (admin panel → Activity).
- **Passwords can be reset, never seen.** Supabase stores only a one-way hash, so nobody
  (Krasis included) can read a password. The admin panel can give a new one-time password
  (the person must change it at next sign-in), lock or unlock, sign out everywhere, remove
  devices and show the sign-in history.
- **Terms and privacy.** Everyone accepts the current Terms and Privacy Policy before anything
  opens (version and time recorded). When `legal_versions` changes, everyone is asked again.
  Public copies: `/legal/terms`, `/legal/privacy` (drafts for a lawyer to review).

## Plans, staff and devices
- **Plans:** each brand has a feature list (Email, WhatsApp, Automations, Your own mailboxes,
  Staff accounts) chosen in the admin panel, with Starter / Pro / Full presets. Enforced on the
  server and in the database; the app shows a "not in your plan" state.
- **Staff:** one owner login per brand. The owner (Settings → Team) makes a single-use invite
  code (expires in 1–7 days, can be cancelled; only a hash is stored) and chooses per area what
  the person can do: None / View / Edit for Inbox, Customers, Automations; None / View for
  Settings. Owners can pause, sign out or remove staff. Staff never get a feature the brand
  doesn't have. The admin panel shows staff with the same controls.
- **Devices:** an owner account can be signed in on at most **9** devices (`OWNER_DEVICE_LIMIT`
  in `lib/plans.ts`); staff are unlimited. A tenth sign-in is refused with a clear message.
  Owners see and remove devices in Settings; Krasis can too in the admin panel.

## Linked mailboxes (a brand's own Gmail, Outlook, Titan Mail…)
- The built-in Krasis One address (Resend) stays the default. With the "Your own mailboxes"
  feature, an owner can link up to 5 mailboxes in Settings and send and receive through them.
- **Outlook / Microsoft 365:** Microsoft sign-in (OAuth with PKCE). **Gmail:** Google sign-in,
  same flow, but Google must verify the app before the public can use it (see below), so the
  app shows a note recommending Outlook or Titan. **Titan Mail, Zoho, others:** address + password
  (or app password); the server checks both the sending (SMTP) and receiving (IMAP) login before
  saving. Server names that point at private networks or IP addresses are refused.
- **Logins are encrypted** with AES-256-GCM (`MAILBOX_KEY`), each bound to its own mailbox row,
  in a table browsers can't read. Unlinking deletes the login (and tells Google to revoke access).
- **Sending:** replies go from the mailbox the customer wrote to; new emails and automations use
  the brand's chosen default sender (built-in or a linked mailbox). The compose sheet has a From
  picker.
- **Receiving:** new mail is checked every minute while the inbox is open, from Settings → Check
  now, and once a day by the schedule.

## Support tickets

Clients open **Support** in the app (`/app/help`): the Krasis email (contact@krasis.in) and their
tickets. A ticket is a subject and a first message; Krasis admins see every ticket in the admin
panel under **Support**, **accept** it, then reply until either side closes it (admins can reopen).
Owners see all of their brand's tickets, staff only the ones they raised. Clients see every admin
as "Krasis". New tickets and customer replies are also emailed to contact@krasis.in when email is
set up. Tables `support_tickets` / `support_messages` (migration 0009) have no browser access:
everything goes through `lib/server/support.ts`.

| Endpoint | Who | What |
|---|---|---|
| `GET /api/support?businessId=` | member | the tickets they may see, plus the support email |
| `POST /api/support` | member | raise a ticket `{businessId, subject, body}` |
| `GET /api/support/thread?id=` · `POST /api/support/reply` · `POST /api/support/close` | raiser or owner | read, reply, close |
| `GET /api/admin/support` · `GET /api/admin/support/thread?id=` | admin | all tickets, one thread |
| `POST /api/admin/support/action` | admin | `{action: accept \| reply \| close \| reopen, id, body?}` (reply needs accept first) |
| `POST /api/push/subscribe` · `POST /api/push/unsubscribe` | signed in | turn phone/computer notifications on or off for this browser |

**Notifications when Krasis replies.** The Support tab shows a badge with the number of tickets
Krasis has replied to that nobody on the brand has opened yet (`customer_seen_at`, migration 0010),
and a pop-up appears when a reply arrives while the app is open (checked every minute). Each person
can also tap **Turn on notifications** (Web Push): the reply then reaches that phone or computer
even when the app is closed. On iPhone/iPad this needs the app added to the Home Screen. Keys:
`VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` (Vercel, the private one sensitive). We only send to the
browsers' own push services (Google, Mozilla, Apple, Microsoft) and a note carries only
"Krasis replied" and the ticket subject.

**Linking GoDaddy / Titan mailboxes.** The app reads the address's mail (MX) records and uses the
provider that really hosts it, whichever button was picked: GoDaddy's own email
(`secureserver.net`, tried in its global, Asia and Europe regions), Titan, Zoho; Microsoft and Google
addresses are told to use Link Outlook / Link Gmail.

## Earnings (orders and payments)
Owner-only (staff never see money). Migration 0007: `orders` (owners read through RLS, server
writes) and `order_hooks` (server only). `lib/server/orders.ts`, `lib/server/order-mail.ts`,
screen `components/account/LiveEarnings.tsx` (`/app/revenue`, card on Home). Plan feature `earnings`.
Orders come in four ways; the same order (source + number) is counted once:
- **Order emails**, read as they reach the built-in address or a linked mailbox. Known senders
  (Razorpay, PhonePe, Paytm, Instamojo, Cashfree, PayU, Shopify, Wix, Dukaan, Swiggy, Zomato)
  count at once; payouts, reminders, failed payments and offers are skipped. Any other email
  that looks like an order or payment waits under "Check this email" until the owner counts it.
  Mail whose sender fails the receiving server's checks (forged) never counts.
- **Website** (sites Krasis builds): the owner makes a link + key in Earnings; the site's server
  POSTs `{id, amount | amountPaise, currency?, status?, customer?{name,email,phone}, summary?,
  placedAt?}` with `Authorization: Bearer <key>`. Only the key's SHA-256 is stored.
- **Shopify / Razorpay** webhooks, checked against the signing secret the owner pastes in
  (sealed with `MAILBOX_KEY`). Shopify: orders/create, paid, cancelled, refunds/create.
  Razorpay: payment.captured, refund.processed.
- **By hand**: "Add a sale" (counter, phone, WhatsApp). Only these can be deleted; others are
  marked refunded or "not an order".
Totals use India days (midnight IST).

## Automations (how they really run)
- **Triggers:** a new customer, a customer message, or a customer quiet for N days
  (checked daily by the Vercel schedule).
- **Rules checked before every send (and again when you approve):** email switched on and
  the customer hasn't said "stop"; WhatsApp: within 24 hours of the customer's last message
  a normal reply is allowed, otherwise only with their WhatsApp permission **and** a
  Meta-approved template.
- **Ask first** (on by default): the message waits in Approvals until the owner taps Send.
- Each automation sends to the same person at most once per cool-down period, and never twice
  for the same event. Replying "stop" (or "बंद करो") turns messages off for that customer.
- Every run is listed under Automations → What happened (sent, waiting, skipped + why).

## What Arrth does once (dashboards — never paste keys or passwords into chat)

### 1. Supabase (project `iupbqcvzhtcykbidhcba`)
1. **SQL Editor** → run each file from `supabase/migrations/` in order, one at a time:
   `0001_messaging.sql` (skip if the `messages` table already exists), then
   `0002_accounts.sql`, `0003_automations.sql`, `0004_team.sql`, `0005_mailboxes.sql`, `0006_safeguards.sql`,
   `0007_orders.sql`, `0008_private_helpers.sql`. (On the live project all eight are already applied.)
   From 0008 on, the permission helpers live in the `private` schema: new policies call
   `private.is_member`, `private.is_owner` and `private.can_see`, never `public.…`.
2. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up".
   Leave Email on. Turn off any Google/Apple/other providers.
3. Same page → Email: **Minimum password length 12**.
4. **Authentication → Multi-Factor**: make sure **TOTP (authenticator app)** is enabled.
5. **Authentication → Attack Protection** (or Sign In / Providers → Email): turn on
   **Prevent use of leaked passwords**. Supabase offers it on the Pro plan and above only;
   the Krasis org is on Free, so it stays off until the plan is upgraded (Supabase's advisor will keep flagging it).
6. Nothing else: no sign-in links are used, so URL settings don't matter.

### 2. Vercel env vars (project `krasis-one-agent` → Settings → Environment Variables)
Already set: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and three
random server-only secrets set by Claude (values never shown anywhere, nobody needs them):

| Name | What |
|---|---|
| `AUTH_PEPPER` | key for usernames — **never change it** (every sign-in would stop working) |
| `CRON_SECRET` | lets the daily schedule run (24+ characters, or every route stops with a configuration error) |
| `MAILBOX_KEY` | encrypts linked-mailbox logins — **never change it** while mailboxes are linked |

**You add** (type: Sensitive):

| Name | What |
|---|---|
| `ADMIN_SETUP_CODE` | a long code **you make up** (24+ characters). Used once to create your admin; delete it afterwards. |
| `APP_URL` | `https://krasis-one-agent.vercel.app` (where people land after linking a mailbox) |

Add when you set up email / WhatsApp / mailboxes (see `docs/BRAND-SETUP.md`):
`RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `EMAIL_FROM`, `EMAIL_INBOUND_DOMAIN`,
`WHATSAPP_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`,
`MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Then **Redeploy**.

### 2b. Connect the repository to Vercel (once)
Vercel builds the app from GitHub. Vercel → project `krasis-one-agent` → Settings → Git →
Connect Git Repository → GitHub → install the Vercel app on the **krasis3599** account (only the
`krasis-one` repository is enough) → pick `krasis3599/krasis-one`, branch `main`. Leave the
root directory empty; framework Next.js. From then on every push to `main` deploys.

### 3. Create the Krasis admin (once)
1. Open `https://krasis-one-agent.vercel.app/admin`.
2. Enter your `ADMIN_SETUP_CODE`, accept the terms, choose your admin username
   (default `krasis`) and your own password.
3. Sign in and scan the QR code with an authenticator app (Google Authenticator,
   Microsoft Authenticator, 1Password or iPhone Passwords). Every admin sign-in needs a code.
4. The setup code stops working as soon as an admin exists. You can delete it from Vercel.

The same username and password also sign you in to the Krasis One app as the **Krasis**
brand — one sign-in for both.

### 4. Add a client
Admin panel → **New account**: username, name, a one-time password **you** make up,
the brand (new or existing), Activate now. Give the client the username and one-time
password privately (in person or on a call — not in the same message as the link).
They sign in at `https://krasis-one-agent.vercel.app` (phone/iPad: Share → Add to Home Screen;
Mac/Windows: the desktop app) and must accept the terms and set their own password.
Choose the brand's **features** (plan) before creating it; change them later under Brands.
Forgot password? Admin panel → ⋯ → New one-time password. Lost phone (two-step)?
⋯ → Reset two-step, only after you've confirmed it's really them.

## Endpoints
| Route | Who | What |
|---|---|---|
| `GET /api/config` | anyone | public config (Supabase URL + anon key) |
| `POST /api/auth/sign-in` | anyone (rate limited) | username + password → session |
| `GET /api/auth/me`, `POST /api/auth/password` | signed in | account; change password |
| `GET /api/admin/state`, `POST /api/admin/setup` | anyone / setup code | first admin only |
| `/api/admin/overview`, `accounts`, `accounts/update`, `brands`, `channels` | admin + code | the admin panel |
| `POST /api/channels` | brand owner | switch email on/off (WhatsApp is connected by Krasis) |
| `POST /api/messages/send`, `/read` | Inbox "edit" / "view" | send email/WhatsApp, clear unread |
| `GET\|POST /api/agent` | signed in (parked while `features.liveAI` is off) | live AI, Claude only |
| `/api/contacts`, `/contacts/prefs` | Customers "edit" (switching email back on after a stop: owner only) | add customers, permissions |
| `/api/automations`, `/delete`, `/decide` | owner, or staff with Automations "edit" | automations and approvals |
| `GET /api/cron/automations` | Vercel schedule (`CRON_SECRET`) | daily mailbox check + quiet-customer run |
| `POST /api/auth/accept`, `GET /api/auth/devices`, `/devices/remove` | signed in | terms; devices |
| `/api/team`, `/team/invite`, `/team/invite/revoke`, `/team/update` | owner | staff and invite codes |
| `POST /api/team/join` | invite code (rate limited) | staff create their login |
| `/api/mailboxes`, `/connect`, `/callback`, `/imap`, `/remove`, `/sender`, `/sync` | owner (list/sync: inbox or settings access) | linked mailboxes |
| `GET /api/orders`, `POST /api/orders/add`, `/update`, `/hooks` | owner, plan with Earnings | earnings dashboard, sales by hand, connections |
| `POST /api/orders/hook?h=…` | the brand's website (key) / Shopify / Razorpay (signed) | orders in |
| `/api/webhooks/whatsapp`, `/api/webhooks/email` | Meta / Resend (signed) | inbound + receipts |

## Deploying
Once the repository is connected (2b), every push to `main` builds the whole app (`pnpm build`:
screens + `/api`) on `krasis-one-agent`; `vercel.json` holds the daily schedule. After changing a
migration run `node scripts/gen-schema.mjs` first. Fallback without Git: `node scripts/agent-bundle.mjs`
writes a server-only copy to `deploy-agent/` (gitignored) that can be uploaded on its own.

## Tests
- `pnpm test`: server hygiene, signatures, CORS, row-level security on the real migrations.
- `scripts/e2e-auth.mjs`, `e2e-live.mjs`, `e2e-team.mjs`, `e2e-mailbox.mjs`: sign-in, admin,
  two-step, channels, automations, terms, plans, staff, devices and linked mailboxes, run against
  a **throwaway** local Supabase (`supabase start`) with stand-ins for Resend, Meta, Google and
  Microsoft and a real local IMAP/SMTP server (GreenMail). They refuse to run against a hosted project.
