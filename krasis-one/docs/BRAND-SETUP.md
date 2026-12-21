# Setting up a brand: email, WhatsApp, mailboxes, automations

Short version: **Krasis sets things up once; each brand flips a switch.** Brands never touch
API keys or developer dashboards.

## What Krasis does once (for all brands)

### Built-in email (Resend)
1. resend.com → add the sending domain (e.g. `mail.krasis.in`) and add the DNS records it shows.
2. Same domain (or another, e.g. `in.krasis.in`) → turn on **receiving**. Add a webhook to
   `https://krasis-one-agent.vercel.app/api/webhooks/email` for `email.received`, `email.delivered`,
   `email.bounced`.
3. Vercel env vars: `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET` (from the webhook),
   `EMAIL_FROM` (e.g. `hello@mail.krasis.in`), `EMAIL_INBOUND_DOMAIN` (e.g. `in.krasis.in`). Redeploy.

Every brand then sends with its own name ("Asha Bakes" &lt;hello@mail.krasis.in&gt;) and gets a
private address for replies.

### WhatsApp (Meta Cloud API)
1. Meta for Developers → app with WhatsApp → a permanent system-user token.
2. Webhook URL `https://krasis-one-agent.vercel.app/api/webhooks/whatsapp`, verify token = a long
   code you make up, subscribe to `messages`.
3. Vercel env vars: `WHATSAPP_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`. Redeploy.

### Linked mailboxes (optional feature)
- **Outlook / Microsoft 365** — Microsoft Entra admin center → App registrations → New:
  "Accounts in any organizational directory and personal Microsoft accounts"; redirect URI (Web)
  `https://krasis-one-agent.vercel.app/api/mailboxes/callback`; API permissions (delegated):
  `offline_access`, `openid`, `email`, `User.Read`, `Mail.Send`, `Mail.Read`; Certificates &
  secrets → new client secret (note when it expires and renew it). Vercel: `MS_CLIENT_ID`,
  `MS_CLIENT_SECRET`. Publisher verification (free, needs a Microsoft Partner ID) removes the
  "unverified" label.
- **Titan Mail, Zoho and others** need nothing from Krasis: they work as soon as the feature is on.
- **Gmail** — Google Cloud console → OAuth consent screen (External) + OAuth client (Web) with the
  same redirect URI; scopes `gmail.send` and `gmail.readonly`. Vercel: `GOOGLE_CLIENT_ID`,
  `GOOGLE_CLIENT_SECRET`. **Read this first:** these are Google "restricted" scopes. Until Google
  verifies the app, only up to 100 test users you list can link, with a warning screen. Public
  use needs Google's review plus a yearly third-party security assessment (CASA), which is paid
  and can take weeks or be refused. That is why the app recommends Outlook or Titan Mail.

## What each brand does (2 minutes)

1. **Sign in** with the username and one-time password from Krasis, accept the terms, choose
   their own password. Optional: Settings → Two-step codes.
2. **Email:** Settings → Channels → switch **Email** on. Optionally add their own address for
   replies. Done.
3. **WhatsApp:** nothing to set up. Krasis connects their WhatsApp Business number from the
   admin panel; they only need that phone nearby for Meta's one-time code. New chats need a
   Meta-approved template; replies within 24 hours of the customer's message are free-form.
   Customers must have agreed to WhatsApp messages (the app asks them to confirm).
4. **Their own mailbox** (if in the plan): Settings → Your own mailboxes →
   - **Outlook:** sign in with Microsoft, allow access. Done.
   - **Titan Mail:** email address + the Titan webmail password (or an app password if two-step
     is on in Titan). **Zoho:** an app password, and IMAP switched on in Zoho's settings.
     **Other:** the SMTP and IMAP server names from the provider's help page.
   - **Gmail:** works only once Google has approved Krasis One (see above). It may show a
     warning or refuse. **Outlook and Titan Mail are recommended: they're quicker and more reliable.**
   - Then pick which address **automations and new emails** go out from. Replies always go from
     the address the customer wrote to.
5. **Automations:** Automations → New. Keep **Ask first** on at the start: messages wait in
   Approvals until they tap Send. Customers who reply "stop" are never messaged again.
6. **Staff** (if in the plan): Settings → Team → Invite → choose what they can see and do →
   give them the code in person. They tap "Joining your team?" on the sign-in screen.
