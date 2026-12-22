# Krasis One: what Arrth needs to do

Live link: **https://krasis-one-agent.vercel.app**

Never paste a key, password or code into a chat. Type them only into the dashboards below.

Already done for you: the database (all six updates applied and checked), the server secrets
(`AUTH_PEPPER`, `CRON_SECRET`, `MAILBOX_KEY`), the database link in Vercel, and the Mac and
Windows app builds.

---

## Must do (about 10 minutes)

### 1. Vercel and GitHub: done, with one optional extra
The full app is live (deployed on 22 Dec from the latest code, commit 5776d6e): the sign-in
screen, `/admin` and the legal pages all load on desktop and phone with no errors.

That deploy was sent by hand from the command line. The project isn't set to rebuild by itself
when GitHub changes. If you want every saved update to go live automatically:
Vercel → **krasis-one-agent** → **Settings** → **Git** → **Connect Git Repository** → pick
**krasis3599/krasis-one**, branch **main**. If it already shows that repository, nothing to do.

### 2. Vercel settings: done
`APP_URL` is set, and Claude added a random `ADMIN_SETUP_CODE` (32 characters) and redeployed.
To see the code: Vercel → **krasis-one-agent** → **Settings** → **Environment Variables** →
`ADMIN_SETUP_CODE` → click the **eye** icon. Use it in step 4, then delete it.

### 3. Lock down sign-in in Supabase
1. **supabase.com** → your project → **Authentication**.
2. **Sign In / Providers**: turn **off** "Allow new users to sign up". Keep **Email** on.
   Turn off Google, Apple and any other provider.
3. Same page, Email section: **Minimum password length = 12**. Save.
4. **Multi-Factor**: make sure **TOTP (authenticator app)** is **enabled**.

### 4. Admin account: done
Created on 22 Dec as **krasis-one-admin**, with an authenticator app linked. If you haven't yet,
delete `ADMIN_SETUP_CODE` in Vercel (Settings → Environments → Production → Environment Variables).
Setup is closed for good now, so the code no longer does anything; deleting it is just tidying up.

---

## Adding a client (each time)
1. `/admin` → **New account**: username, name, a one-time password **you** make up,
   the brand (new or existing) and its **features** (plan). Tick **Activate now**.
2. Give them the username and one-time password **in person or on a call**, not in the same
   message as the link.
3. They open the link, accept the terms and set their own password.
   Phone or iPad: Share → **Add to Home Screen**. Mac or Windows: the desktop app (below).
4. Forgot password: admin → **⋯** → **New one-time password**. Lost phone: **⋯** → **Reset two-step**
   (only after you've confirmed it's really them).

---

## When you want email, WhatsApp and linked mailboxes

### Email (Resend), needed for the built-in email
1. **resend.com** → Domains → add a sending domain, for example `mail.krasis.in`. Add the DNS
   records it shows at your domain provider and wait until it says Verified.
2. Turn on **receiving** for that domain (or another one, such as `in.krasis.in`).
3. Webhooks → add `https://krasis-one-agent.vercel.app/api/webhooks/email` with the events
   `email.received`, `email.delivered` and `email.bounced`. Copy its signing secret.
4. Vercel environment variables (Sensitive): `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`,
   `EMAIL_FROM` (e.g. `hello@mail.krasis.in`), `EMAIL_INBOUND_DOMAIN` (e.g. `in.krasis.in`). Redeploy.

### WhatsApp (Meta)
1. **developers.facebook.com** → create an app with **WhatsApp**. Make a **permanent
   system-user token** in Business Settings.
2. WhatsApp → Configuration → Webhook URL `https://krasis-one-agent.vercel.app/api/webhooks/whatsapp`.
   Verify token: a long code you make up. Subscribe to **messages**.
3. Vercel: `WHATSAPP_TOKEN`, `WHATSAPP_APP_SECRET` (App settings → Basic),
   `WHATSAPP_VERIFY_TOKEN` (the code from step 2). Redeploy.

### Outlook mailboxes (recommended)
1. **entra.microsoft.com** → App registrations → **New registration**.
   Account type: "Any organizational directory and personal Microsoft accounts".
   Redirect URI (Web): `https://krasis-one-agent.vercel.app/api/mailboxes/callback`.
2. API permissions → Microsoft Graph → Delegated: `offline_access`, `openid`, `email`,
   `User.Read`, `Mail.Send`, `Mail.Read`.
3. Certificates & secrets → **New client secret**. Put its expiry date in your calendar.
4. Vercel: `MS_CLIENT_ID` (Application ID), `MS_CLIENT_SECRET`. Redeploy.

Titan Mail and Zoho need nothing from you. They work as soon as a brand has the feature.

### Gmail mailboxes (optional, slow)
Google Cloud console → OAuth consent screen (External) and an OAuth client (Web) with the same
redirect URI. Scopes: `gmail.send` and `gmail.readonly`. Vercel: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
Until Google verifies the app, only 100 test users you list can link Gmail, and they see a warning.
Public use needs Google's review plus a paid yearly security check (CASA).

---

## Mac and Windows apps
- Download: GitHub → **krasis3599/krasis-one** → **Actions** → "Desktop apps" → newest run →
  **Artifacts** (macOS and Windows).
- They are unsigned for now, so Mac and Windows show a warning the first time.
  Mac: right-click → Open. Windows: More info → Run anyway.
- To remove the warnings: Apple Developer Program ($99 a year) and a Windows code-signing
  certificate ($200–400 a year, or Azure Trusted Signing at about $10 a month).

## Before real customers use it
- Fill in the placeholders in the privacy policy and terms (`/legal/privacy`, `/legal/terms`)
  and have a lawyer read them.
- Your Supabase database is in **Ireland (eu-west-1)**. If you want customer data kept in
  India, say so before you add real clients: moving it later is harder.
