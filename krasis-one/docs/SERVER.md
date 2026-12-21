# Krasis One server — live email + WhatsApp

The app on GitHub Pages stays a static site. Real messaging goes through one small server
(Vercel project `krasis-one-agent`) and one database (Supabase). Until both are set up the
app runs on demo data exactly as before; nothing breaks.

```
Browser (Pages) ──sign-in──▶ Supabase Auth
      │  reads own rows (RLS) ◀── Supabase Postgres ◀── server writes (service role)
      └─ POST /api/... with the user's token ──▶ Vercel server ──▶ Resend (email) / Meta (WhatsApp)
Resend / Meta ──signed webhooks──▶ Vercel server ──▶ Supabase ──realtime──▶ Browser
```

## Security model
- **Secrets live only in Vercel env vars.** The browser gets the Supabase URL and the
  *anon* key (public by design) from `GET /api/config`, plus the signed-in user's session.
- **The database is read-only to browsers.** Every table has RLS; `authenticated` may only
  `select` rows of businesses it is a member of; `anon` has no access at all. All writes go
  through the server with the service role, after it checks the user's token and membership.
  Proven by `supabase/rls.test.ts` (runs the real migration in PGlite).
- **Webhooks are verified before anything is read**: Meta's `X-Hub-Signature-256`
  (HMAC-SHA256 with the app secret, constant-time compare) and Resend's Svix signature.
  Unsigned or forged calls get 401 and never touch the database.
- **Every input is validated** (zod) with size caps; phone/email normalised; header
  injection blocked; email HTML escaped.
- **Abuse limits**: 30 sends/min per user, 500/hour per business, sign-in links rate-limited
  by Supabase. Sends carry a request id, so a double tap or retry never sends twice.
- **WhatsApp rules enforced server-side**: free replies only within 24 h of the customer's
  last message; otherwise the owner must confirm opt-in (recorded with a timestamp) and use
  a Meta-approved template.
- **Errors never leak**: callers see a code and a plain message; logs carry no secrets or
  message bodies. Responses are `no-store`, `nosniff`, `DENY`, `no-referrer`, CSP `default-src 'none'`.
- **CORS** allows only the exact app origins in `ALLOWED_ORIGINS`.
- Audit log of every send, channel change and opt-in.

## Endpoints
| Route | Who | What |
|---|---|---|
| `GET /api/config` | anyone | public config (is live on, Supabase URL + anon key) |
| `GET/POST /api/me` | signed in | account + businesses / create business (max 3) |
| `POST /api/channels` | owner | switch on email (gets a private inbound address) or connect a WhatsApp number (checked with Meta) |
| `POST /api/messages/send` | member | send email (optional PDF) or WhatsApp text/template |
| `POST /api/messages/read` | member | clear unread |
| `GET/POST /api/webhooks/whatsapp` | Meta (signed) | inbound messages + delivery/read receipts |
| `POST /api/webhooks/email` | Resend (signed) | inbound email + delivery/bounce events |

## Setup (done once, in dashboards — never paste keys into chat or code)

### 1. Supabase (database + sign-in)
1. supabase.com → New project (region: Mumbai). Save the database password somewhere safe.
2. SQL Editor → paste all of `supabase/migrations/0001_messaging.sql` → Run.
3. Authentication → URL Configuration: Site URL `https://meraki3599.github.io/krasis-one/`,
   add redirect URL `https://meraki3599.github.io/krasis-one/app/settings`.
4. Project Settings → API: copy the **Project URL**, the **anon / publishable** key and the
   **service_role / secret** key into Vercel (step 4).

### 2. Resend (email)
1. resend.com → Domains → add a sending domain you own (e.g. `mail.krasis.in`) and add the
   DNS records it shows. Wait for "Verified".
2. Set up receiving on a domain (e.g. `in.krasis.in`, MX record as shown).
3. API Keys → create one with sending access → `RESEND_API_KEY`.
4. Webhooks → add `https://krasis-one-agent.vercel.app/api/webhooks/email`, events:
   `email.received`, `email.delivered`, `email.bounced`, `email.complained`, `email.failed`
   → copy its signing secret → `RESEND_WEBHOOK_SECRET`.

### 3. Meta (WhatsApp Cloud API)
1. developers.facebook.com → Create app (Business) → add **WhatsApp**. A free test number
   comes with it; add your own phone as a test recipient.
2. Business settings → System users → create one, give it the app + WhatsApp account,
   generate a **permanent token** with `whatsapp_business_messaging` and
   `whatsapp_business_management` → `WHATSAPP_TOKEN`.
3. App settings → Basic → **App secret** → `WHATSAPP_APP_SECRET`.
4. Make up a long random string → `WHATSAPP_VERIFY_TOKEN`.
5. WhatsApp → Configuration → Webhook: URL `https://krasis-one-agent.vercel.app/api/webhooks/whatsapp`,
   verify token = the string above → Verify → subscribe to **messages**.
6. WhatsApp → API setup → copy the **Phone number ID**; paste it in the app (Settings → Live messaging → WhatsApp).

### 4. Vercel env vars (project `krasis-one-agent` → Settings → Environment Variables, Production)
| Name | Example / source |
|---|---|
| `SUPABASE_URL` | `https://xxxx.supabase.co` |
| `SUPABASE_ANON_KEY` | Supabase anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service_role / secret key — **secret** |
| `RESEND_API_KEY` | `re_…` — **secret** |
| `RESEND_WEBHOOK_SECRET` | `whsec_…` — **secret** |
| `EMAIL_FROM` | `hello@mail.krasis.in` |
| `EMAIL_INBOUND_DOMAIN` | `in.krasis.in` |
| `WHATSAPP_TOKEN` | permanent system-user token — **secret** |
| `WHATSAPP_APP_SECRET` | **secret** |
| `WHATSAPP_VERIFY_TOKEN` | your random string — **secret** |
| `ALLOWED_ORIGINS` | optional; default allows the Pages site + localhost |

Then redeploy the server (env vars apply to new deployments). `GET /api/config` shows
`"live": true` once Supabase is in, and `server.email` / `server.whatsapp` once those are.

## Deploying the server
`node scripts/agent-bundle.mjs` writes a server-only copy to `deploy-agent/` (gitignored),
which is uploaded to the Vercel project `krasis-one-agent`. Redeploy it after changing
anything in `app/api/**/route.api.ts` or `lib/server/`.

## Tests
`pnpm test` runs `lib/server/server.test.ts` (signatures, auth, CORS, error hygiene, input
cleaning) and `supabase/rls.test.ts` (row-level security on the real migration).
