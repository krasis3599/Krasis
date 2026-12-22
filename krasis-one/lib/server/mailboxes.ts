import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { lookup, resolveMx } from "node:dns/promises";
import { isIP } from "node:net";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import { ImapFlow } from "imapflow";
import { simpleParser, type AddressObject } from "mailparser";
import { z } from "zod";
import { audit, brandFeatures, membership, rateLimit, requireFeature, requireOwner, requireUser } from "./auth";
import { check, db } from "./db";
import { failedSenderCheck, isAutomatic, stripQuoted, textToHtml } from "./email";
import { orderFromEmail } from "./orders";
export { isAutomatic };
import { env, ready } from "./env";
import { HttpError, json, parseJson, readBody } from "./http";
import { normalizeEmail, safeLine } from "./phone";
import { onInbound } from "./automations";
import { addMessage, conversationFor, isStop, setStopped, upsertContact } from "./store";
import { safeEqual } from "./whatsapp";
import { atLeast, levelFor, type Access } from "@/lib/plans";

/**
 * Linked mailboxes: a brand's own Gmail, Outlook / Microsoft 365, Titan Mail or other mailbox,
 * used to send and receive next to the built-in Krasis One address (which stays the default).
 *
 * Logins never leave the server in readable form: OAuth tokens and app passwords are sealed
 * with AES-256-GCM (key: MAILBOX_KEY), bound to their mailbox row, kept in a table browsers
 * can't read, and deleted when the mailbox is unlinked.
 */

const uuid = z.uuid();
const MAX_PER_BRAND = 5;
const FIRST_SYNC_MS = 2 * 86_400_000;
const PER_SYNC = 50;

export type Provider = "gmail" | "outlook" | "imap";
export type Mailbox = {
  id: string;
  business_id: string;
  provider: Provider;
  address: string;
  label: string | null;
  status: "active" | "error";
  last_error: string | null;
  last_sync_at: string | null;
  sync_cursor: string | null;
};
const COLS = "id, business_id, provider, address, label, status, last_error, last_sync_at, sync_cursor";

type OAuthSecret = { kind: "oauth"; refresh: string; access: string; exp: number };
type Server = { host: string; port: number };
type ImapSecret = { kind: "imap"; user: string; pass: string; smtp: Server; imap: Server };
type Secret = OAuthSecret | ImapSecret;

/* ── Sealing ─────────────────────────────────────────────────────────────────────── */

function key(): Buffer {
  const k = env().MAILBOX_KEY;
  if (!k) throw new HttpError(503, "mailboxes_off", "Linking mailboxes isn't set up yet. Ask Krasis.");
  return Buffer.from(k, "base64");
}

/** AES-256-GCM; `aad` ties the result to one purpose (and one mailbox), so it can't be moved. */
export function seal(value: unknown, aad: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  c.setAAD(Buffer.from(aad));
  const enc = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return "v1." + Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64url");
}

export function unseal<T>(sealed: string, aad: string): T {
  try {
    if (!sealed.startsWith("v1.")) throw new Error("version");
    const raw = Buffer.from(sealed.slice(3), "base64url");
    const d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    d.setAAD(Buffer.from(aad));
    d.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8")) as T;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, "bad_seal", "That link has expired or isn't valid. Try again.");
  }
}

/* ── Provider addresses (overridable only for local tests) ───────────────────────── */

const testBase = () => (process.env.VERCEL_ENV === "production" ? undefined : env().MAILBOX_TEST_BASE);
const testing = () => Boolean(testBase());
const at = (real: string, test: string) => (testBase() ? `${testBase()}${test}` : real);
const urls = {
  googleAuth: () => at("https://accounts.google.com/o/oauth2/v2/auth", "/google/auth"),
  googleToken: () => at("https://oauth2.googleapis.com/token", "/google/token"),
  googleRevoke: () => at("https://oauth2.googleapis.com/revoke", "/google/revoke"),
  gmail: () => at("https://gmail.googleapis.com/gmail/v1/users/me", "/gmail/v1/users/me"),
  msAuth: () => at("https://login.microsoftonline.com/common/oauth2/v2.0/authorize", "/ms/authorize"),
  msToken: () => at("https://login.microsoftonline.com/common/oauth2/v2.0/token", "/ms/token"),
  graph: () => at("https://graph.microsoft.com/v1.0", "/msgraph/v1.0"),
};

const GOOGLE_SCOPES = "openid email https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly";
const MS_SCOPES = "offline_access openid email User.Read Mail.Send Mail.Read";

async function fetchJson<T>(url: string, init: RequestInit & { what: string }): Promise<{ status: number; data: T }> {
  let r: Response;
  try {
    r = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000), cache: "no-store" });
  } catch {
    throw new HttpError(502, "mailbox_unreachable", `Couldn't reach ${init.what}. Try again in a minute.`);
  }
  const data = (r.status === 202 || r.status === 204 ? {} : await r.json().catch(() => ({}))) as T;
  return { status: r.status, data };
}

/* ── OAuth ───────────────────────────────────────────────────────────────────────── */

type TokenOut = { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };

async function tokenCall(p: "gmail" | "outlook", form: Record<string, string>): Promise<TokenOut> {
  const e = env();
  const body = new URLSearchParams({
    ...form,
    client_id: p === "gmail" ? e.GOOGLE_CLIENT_ID! : e.MS_CLIENT_ID!,
    client_secret: p === "gmail" ? e.GOOGLE_CLIENT_SECRET! : e.MS_CLIENT_SECRET!,
    ...(p === "outlook" ? { scope: MS_SCOPES } : {}),
  });
  const { status, data } = await fetchJson<TokenOut>(p === "gmail" ? urls.googleToken() : urls.msToken(), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
    what: p === "gmail" ? "Google" : "Microsoft",
  });
  if (status !== 200 || !data.access_token) throw new HttpError(502, "mailbox_auth", "The mailbox provider didn't accept the sign-in. Try linking it again.");
  return data;
}

async function secretOf(mb: Mailbox): Promise<Secret> {
  const row = check(await db().from("mailbox_secrets").select("sealed").eq("mailbox_id", mb.id).maybeSingle(), "mailbox secret") as { sealed: string } | null;
  if (!row) throw new HttpError(409, "mailbox_relink", `${mb.address} needs to be linked again.`);
  return unseal<Secret>(row.sealed, `mbx:${mb.id}`);
}

async function storeSecret(id: string, s: Secret) {
  check(await db().from("mailbox_secrets").upsert({ mailbox_id: id, sealed: seal(s, `mbx:${id}`), updated_at: new Date().toISOString() }), "mailbox secret");
}

/** A current access token, refreshed (and saved again) when it's about to expire. */
async function accessToken(mb: Mailbox, force = false): Promise<string> {
  const s = await secretOf(mb);
  if (s.kind !== "oauth") throw new Error("not oauth");
  if (!force && s.exp - 60_000 > Date.now()) return s.access;
  const t = await tokenCall(mb.provider as "gmail" | "outlook", { grant_type: "refresh_token", refresh_token: s.refresh });
  const next: OAuthSecret = { kind: "oauth", refresh: t.refresh_token ?? s.refresh, access: t.access_token!, exp: Date.now() + (t.expires_in ?? 3600) * 1000 };
  await storeSecret(mb.id, next);
  return next.access;
}

/** Call a provider API with the mailbox's token, refreshing once if it was turned down. */
async function withToken<T>(mb: Mailbox, url: string, init: RequestInit = {}): Promise<{ status: number; data: T }> {
  const go = async (token: string) =>
    fetchJson<T>(url, { ...init, headers: { ...(init.headers as Record<string, string>), authorization: `Bearer ${token}` }, what: mb.provider === "gmail" ? "Gmail" : "Outlook" });
  let r = await go(await accessToken(mb));
  if (r.status === 401) r = await go(await accessToken(mb, true));
  return r;
}

/* ── Who may do what ─────────────────────────────────────────────────────────────── */

async function ownerWithFeature(req: Request, businessId: string) {
  const user = await requireUser(req);
  const m = await requireOwner(user.id, businessId);
  requireFeature(m, "mailboxes");
  return user;
}

/** Owners, and staff who can open the inbox or settings, may see which addresses are linked. */
async function readerOf(req: Request, businessId: string) {
  const user = await requireUser(req);
  const m = await membership(user.id, businessId);
  const canRead = m.role === "owner" || ["inbox", "settings"].some((a) => atLeast(levelFor(m.role, m.access as Access, m.features, a as "inbox"), "view"));
  if (!canRead) throw new HttpError(403, "no_access", "You don't have access to that.");
  return { user, m };
}

async function mailboxOf(businessId: string, id: string): Promise<Mailbox> {
  const mb = check(await db().from("mailboxes").select(COLS).eq("business_id", businessId).eq("id", id).maybeSingle(), "mailbox") as Mailbox | null;
  if (!mb) throw new HttpError(404, "no_mailbox", "That mailbox isn't linked.");
  return mb;
}

async function saveMailbox(o: { businessId: string; provider: Provider; address: string; label?: string | null; secret: Secret; by: string }) {
  const { count } = await db().from("mailboxes").select("id", { count: "exact", head: true }).eq("business_id", o.businessId);
  if ((count ?? 0) >= MAX_PER_BRAND) throw new HttpError(422, "mailbox_limit", `A brand can link up to ${MAX_PER_BRAND} mailboxes.`);
  const ins = await db()
    .from("mailboxes")
    .insert({ business_id: o.businessId, provider: o.provider, address: o.address, label: o.label ? safeLine(o.label, 60) : null, created_by: o.by })
    .select("id")
    .single();
  if (ins.error?.code === "23505") throw new HttpError(409, "mailbox_taken", "That address is already linked to this brand.");
  const row = check(ins, "mailbox") as { id: string };
  try {
    await storeSecret(row.id, o.secret);
  } catch (e) {
    await db().from("mailboxes").delete().eq("id", row.id);
    throw e;
  }
  await audit(o.businessId, o.by, "mailbox_linked", { provider: o.provider, address: o.address });
  return row.id;
}

/* ── GET /api/mailboxes?businessId=… ─────────────────────────────────────────────── */

export async function mailboxList(req: Request) {
  const businessId = uuid.parse(new URL(req.url).searchParams.get("businessId"));
  const { m } = await readerOf(req, businessId);
  const rows = m.features.includes("mailboxes")
    ? (check(await db().from("mailboxes").select(COLS).eq("business_id", businessId).order("created_at"), "mailboxes") as Mailbox[])
    : [];
  const biz = check(await db().from("businesses").select("email_sender").eq("id", businessId).single(), "business") as { email_sender: string | null };
  const builtin = check(await db().from("channels").select("active, email_inbound").eq("business_id", businessId).eq("kind", "email").maybeSingle(), "channel") as { active: boolean; email_inbound: string | null } | null;
  return json(req, {
    mailboxes: rows.map((r) => ({ id: r.id, provider: r.provider, address: r.address, label: r.label, status: r.status, lastError: r.last_error, lastSyncAt: r.last_sync_at })),
    sender: biz.email_sender ?? "builtin",
    builtin: { on: Boolean(builtin?.active) && m.features.includes("email"), address: builtin?.email_inbound ?? null },
    providers: { gmail: ready.gmail(), outlook: ready.outlook(), imap: ready.mailboxes() },
  });
}

/* ── POST /api/mailboxes/connect: start Gmail / Outlook sign-in ──────────────────── */

const connectBody = z.object({ businessId: uuid, provider: z.enum(["gmail", "outlook"]) });
type State = { b: string; u: string; p: "gmail" | "outlook"; v: string; r: string; x: number; n: string };
/** Cookie that ties a mailbox sign-in to the browser that started it (see mailboxCallback). */
const LINK_COOKIE = "k1_mbx";

export async function mailboxConnect(req: Request) {
  const b = connectBody.parse(parseJson(await readBody(req, 1024)));
  const user = await ownerWithFeature(req, b.businessId);
  await rateLimit(`mbx-connect:${user.id}`, 20, 3600);
  if (b.provider === "gmail" && !ready.gmail()) throw new HttpError(503, "gmail_off", "Gmail linking isn't switched on yet. Outlook or Titan Mail work now.");
  if (b.provider === "outlook" && !ready.outlook()) throw new HttpError(503, "outlook_off", "Outlook linking isn't switched on yet. Ask Krasis.");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const redirect = `${new URL(req.url).origin}/api/mailboxes/callback`;
  const nonce = randomBytes(18).toString("base64url");
  const state = seal({ b: b.businessId, u: user.id, p: b.provider, v: verifier, r: redirect, x: Date.now() + 10 * 60_000, n: nonce } satisfies State, "oauth-state");
  const q =
    b.provider === "gmail"
      ? new URLSearchParams({ client_id: env().GOOGLE_CLIENT_ID!, redirect_uri: redirect, response_type: "code", scope: GOOGLE_SCOPES, access_type: "offline", prompt: "consent", state, code_challenge: challenge, code_challenge_method: "S256" })
      : new URLSearchParams({ client_id: env().MS_CLIENT_ID!, redirect_uri: redirect, response_type: "code", response_mode: "query", scope: MS_SCOPES, prompt: "select_account", state, code_challenge: challenge, code_challenge_method: "S256" });
  const res = json(req, { url: `${b.provider === "gmail" ? urls.googleAuth() : urls.msAuth()}?${q}` });
  // Only this browser can finish the link: a sign-in link sent to someone else (who might
  // then approve their own mailbox into this brand) fails at the callback.
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  const headers = new Headers(res.headers);
  headers.append("set-cookie", `${LINK_COOKIE}=${nonce}; Path=/api/mailboxes/callback; Max-Age=600; HttpOnly; SameSite=Lax${secure}`);
  return new Response(res.body, { status: res.status, headers });
}

/* ── GET /api/mailboxes/callback: the provider sends the browser back here ───────── */

export async function mailboxCallback(req: Request) {
  const u = new URL(req.url);
  const back = (result: string) =>
    new Response(null, { status: 302, headers: { location: `${env().APP_URL ?? u.origin}/app/settings?mailbox=${result}#mailboxes`, "cache-control": "no-store", "referrer-policy": "no-referrer" } });
  if (u.searchParams.get("error")) return back("cancelled");
  let st: State;
  try {
    st = unseal<State>(u.searchParams.get("state") ?? "", "oauth-state");
  } catch {
    return back("failed");
  }
  const code = u.searchParams.get("code");
  if (!code || st.x < Date.now()) return back("expired");
  const cookie = /(?:^|;\s*)k1_mbx=([A-Za-z0-9_-]+)/.exec(req.headers.get("cookie") ?? "")?.[1] ?? "";
  if (!st.n || !cookie || !safeEqual(cookie, st.n)) return back("failed");
  try {
    // Still the owner, still on the plan, still an active account.
    const m = await membership(st.u, st.b);
    if (m.role !== "owner" || !m.features.includes("mailboxes")) return back("failed");
    const acct = check(await db().from("accounts").select("status").eq("user_id", st.u).maybeSingle(), "account") as { status: string } | null;
    if (acct?.status !== "active") return back("failed");
    const t = await tokenCall(st.p, { grant_type: "authorization_code", code, code_verifier: st.v, redirect_uri: st.r });
    if (!t.refresh_token) return back("failed");
    const secret: OAuthSecret = { kind: "oauth", refresh: t.refresh_token, access: t.access_token!, exp: Date.now() + (t.expires_in ?? 3600) * 1000 };
    const who =
      st.p === "gmail"
        ? (await fetchJson<{ emailAddress?: string }>(`${urls.gmail()}/profile`, { headers: { authorization: `Bearer ${secret.access}` }, what: "Gmail" })).data.emailAddress
        : await (async () => {
            const d = (await fetchJson<{ mail?: string | null; userPrincipalName?: string }>(`${urls.graph()}/me?$select=mail,userPrincipalName`, { headers: { authorization: `Bearer ${secret.access}` }, what: "Outlook" })).data;
            return d.mail ?? d.userPrincipalName;
          })();
    const address = normalizeEmail(who ?? "");
    if (!address) return back("failed");
    await saveMailbox({ businessId: st.b, provider: st.p, address, secret, by: st.u });
    return back("linked");
  } catch (e) {
    console.error("mailbox link failed:", e instanceof HttpError ? e.code : "error");
    return back(e instanceof HttpError && e.code === "mailbox_taken" ? "taken" : e instanceof HttpError && e.code === "mailbox_limit" ? "limit" : "failed");
  }
}

/* ── POST /api/mailboxes/imap: Titan Mail, Zoho and other mailboxes ──────────────── */

type Servers = { smtp: Server; imap: Server };
type Preset = "titan" | "godaddy" | "zoho";
/** Each provider's servers, in the order we try them (GoDaddy keeps mailboxes in regions). */
const PRESETS: Record<Preset, Servers[]> = {
  titan: [{ smtp: { host: "smtp.titan.email", port: 465 }, imap: { host: "imap.titan.email", port: 993 } }],
  godaddy: [
    { smtp: { host: "smtpout.secureserver.net", port: 465 }, imap: { host: "imap.secureserver.net", port: 993 } },
    { smtp: { host: "smtpout.asia.secureserver.net", port: 465 }, imap: { host: "imap.asia.secureserver.net", port: 993 } },
    { smtp: { host: "smtpout.europe.secureserver.net", port: 465 }, imap: { host: "imap.europe.secureserver.net", port: 993 } },
  ],
  zoho: [
    { smtp: { host: "smtp.zoho.in", port: 465 }, imap: { host: "imap.zoho.in", port: 993 } },
    { smtp: { host: "smtp.zoho.com", port: 465 }, imap: { host: "imap.zoho.com", port: 993 } },
  ],
};
const PRESET_LABEL: Record<Preset, string> = { titan: "Titan Mail", godaddy: "GoDaddy email", zoho: "Zoho Mail" };

/**
 * Which provider really hosts this address, from its domain's mail (MX) records. People often
 * pick the wrong one (GoDaddy sells both its own email and Titan), so we follow the records.
 */
export function providerFromMx(hosts: string[]): Preset | "microsoft" | "google" | null {
  const h = hosts.map((x) => x.toLowerCase().replace(/\.$/, ""));
  if (h.some((x) => x.endsWith("titan.email"))) return "titan";
  if (h.some((x) => x.endsWith("secureserver.net"))) return "godaddy";
  if (h.some((x) => x.endsWith(".zoho.in") || x.endsWith(".zoho.com") || x.endsWith(".zoho.eu"))) return "zoho";
  if (h.some((x) => x.endsWith("protection.outlook.com"))) return "microsoft";
  if (h.some((x) => x.endsWith("google.com") || x.endsWith("googlemail.com"))) return "google";
  return null;
}
async function detectProvider(address: string) {
  if (testing()) return null;
  const domain = address.split("@")[1];
  if (!domain) return null;
  const mx = await resolveMx(domain).catch(() => []);
  return providerFromMx(mx.map((m) => m.exchange));
}
const hostName = z.string().trim().toLowerCase().max(253).regex(/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/, "Enter a server name like mail.example.com");
const imapBody = z.object({
  businessId: uuid,
  preset: z.enum(["titan", "godaddy", "zoho", "other"]),
  address: z.string().trim().max(254),
  password: z.string().min(1).max(256),
  username: z.string().trim().max(254).optional(),
  smtpHost: hostName.optional(),
  smtpPort: z.number().int().optional(),
  imapHost: hostName.optional(),
  imapPort: z.number().int().optional(),
  label: z.string().trim().max(60).optional(),
});

const PRIVATE = [/^0\./, /^10\./, /^127\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, /^(22[4-9]|2[3-5]\d)\./, /^::1$/, /^f[cd]/i, /^fe80/i, /^::ffff:/i, /^::$/];

/** Resolve the host once and connect to that address, so a server name can't point us inside our own network. */
export async function pinned(s: Server, kind: "smtp" | "imap"): Promise<{ ip: string; host: string; port: number }> {
  if (testing()) return { ip: s.host, host: s.host, port: s.port };
  const ports = kind === "smtp" ? [465, 587] : [993];
  if (!ports.includes(s.port)) throw new HttpError(422, "bad_port", kind === "smtp" ? "Sending must use port 465 or 587." : "Receiving must use port 993 (IMAP over SSL).");
  if (isIP(s.host)) throw new HttpError(422, "bad_host", "Enter the server's name, not an IP address.");
  const all = await lookup(s.host, { all: true }).catch(() => []);
  if (!all.length) throw new HttpError(422, "bad_host", `Couldn't find the server ${s.host}.`);
  if (all.some((a) => PRIVATE.some((r) => r.test(a.address)))) throw new HttpError(422, "bad_host", "That server address isn't allowed.");
  return { ip: all[0]!.address, host: s.host, port: s.port };
}

async function smtpTransport(s: ImapSecret) {
  const p = await pinned(s.smtp, "smtp");
  return nodemailer.createTransport({
    host: p.ip,
    port: p.port,
    secure: p.port !== 587,
    requireTLS: p.port === 587,
    auth: { user: s.user, pass: s.pass },
    tls: { servername: p.host, rejectUnauthorized: !testing() },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
}

async function imapClient(s: ImapSecret) {
  const p = await pinned(s.imap, "imap");
  return new ImapFlow({ host: p.ip, port: p.port, secure: true, auth: { user: s.user, pass: s.pass }, tls: { servername: p.host, rejectUnauthorized: !testing() }, logger: false, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 30_000 });
}

export async function mailboxImap(req: Request) {
  const b = imapBody.parse(parseJson(await readBody(req, 4096)));
  const user = await ownerWithFeature(req, b.businessId);
  await rateLimit(`mbx-imap:${user.id}`, 10, 3600);
  key();
  const address = normalizeEmail(b.address);
  if (!address) throw new HttpError(422, "bad_email", "That email address doesn't look right.");
  let preset: Preset | null = b.preset === "other" ? null : b.preset;
  if (preset) {
    const found = await detectProvider(address);
    if (found === "microsoft") throw new HttpError(422, "use_outlook", "This address is run by Microsoft (Outlook / Microsoft 365). Use Link Outlook instead.");
    if (found === "google") throw new HttpError(422, "use_gmail", "This address is run by Google (Gmail / Google Workspace). Use Link Gmail instead.");
    if (found) preset = found;
  }
  const candidates: Servers[] = preset
    ? PRESETS[preset]
    : (() => {
        if (!b.smtpHost || !b.imapHost) throw new HttpError(422, "need_servers", "Enter the sending (SMTP) and receiving (IMAP) servers from your email provider.");
        return [{ smtp: { host: b.smtpHost, port: b.smtpPort ?? 465 }, imap: { host: b.imapHost, port: b.imapPort ?? 993 } }];
      })();
  // Check both logins before saving anything. Try each of the provider's servers for sending.
  let secret: ImapSecret | null = null;
  for (const servers of candidates) {
    const tryThis: ImapSecret = { kind: "imap", user: b.username || address, pass: b.password, ...servers };
    const t = await smtpTransport(tryThis);
    try {
      await t.verify();
      secret = tryThis;
      break;
    } catch {
      /* try the next server */
    } finally {
      t.close();
    }
  }
  if (!secret)
    throw new HttpError(
      422,
      "mailbox_login",
      preset === "godaddy"
        ? "Couldn't sign in to send. Check the password works at email.secureserver.net. If it does, your GoDaddy plan may block other apps: in GoDaddy's Email & Office dashboard, turn on SMTP authentication for this mailbox."
        : "Couldn't sign in to send. Check the address and password. Some providers need an app password.",
    );
  const c = await imapClient(secret);
  try {
    await c.connect();
  } catch {
    throw new HttpError(422, "mailbox_login", "Couldn't sign in to receive (IMAP). Check the password, and that IMAP is switched on in your mailbox settings.");
  } finally {
    await c.logout().catch(() => undefined);
  }
  const id = await saveMailbox({ businessId: b.businessId, provider: "imap", address, label: b.label ?? (preset ? PRESET_LABEL[preset] : null), secret, by: user.id });
  return json(req, { ok: true, id }, 201);
}

/* ── POST /api/mailboxes/remove: unlink (the login is deleted) ───────────────────── */

const removeBody = z.object({ businessId: uuid, id: uuid });

export async function mailboxRemove(req: Request) {
  const b = removeBody.parse(parseJson(await readBody(req, 512)));
  const user = await requireUser(req);
  await requireOwner(user.id, b.businessId);
  const mb = await mailboxOf(b.businessId, b.id);
  if (mb.provider === "gmail") {
    // Tell Google to forget the grant too (best effort).
    try {
      const s = await secretOf(mb);
      if (s.kind === "oauth") await fetch(urls.googleRevoke(), { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: s.refresh }), signal: AbortSignal.timeout(5000) }).catch(() => undefined);
    } catch {}
  }
  // The secret goes with the row (on delete cascade); the brand falls back to the built-in address.
  check(await db().from("mailboxes").delete().eq("id", mb.id).eq("business_id", b.businessId), "mailbox");
  await audit(b.businessId, user.id, "mailbox_unlinked", { provider: mb.provider, address: mb.address });
  return json(req, { ok: true });
}

/* ── POST /api/mailboxes/sender: which address automations and new messages use ──── */

const senderBody = z.object({ businessId: uuid, sender: z.union([z.literal("builtin"), uuid]) });

export async function mailboxSender(req: Request) {
  const b = senderBody.parse(parseJson(await readBody(req, 512)));
  const user = await requireUser(req);
  const m = await requireOwner(user.id, b.businessId);
  if (b.sender === "builtin") requireFeature(m, "email");
  else {
    requireFeature(m, "mailboxes");
    const mb = await mailboxOf(b.businessId, b.sender);
    if (mb.status !== "active") throw new HttpError(409, "mailbox_error", `${mb.address} has a problem. Link it again first.`);
  }
  check(await db().from("businesses").update({ email_sender: b.sender === "builtin" ? null : b.sender }).eq("id", b.businessId), "business");
  await audit(b.businessId, user.id, "email_sender_changed", { sender: b.sender });
  return json(req, { ok: true });
}

/* ── Sending ─────────────────────────────────────────────────────────────────────── */

async function markError(mb: Mailbox, text: string) {
  await db().from("mailboxes").update({ status: "error", last_error: text.slice(0, 300) }).eq("id", mb.id);
}

/** Which linked mailbox an email should go out from, or null for the built-in address. */
export async function senderFor(businessId: string, opts: { via?: string | null; conversationId?: string | null }): Promise<Mailbox | null> {
  let id: string | null | undefined = opts.via === "builtin" ? null : opts.via;
  if (id === undefined && opts.conversationId) {
    // Reply from the mailbox the customer last wrote to.
    const last = check(
      await db().from("messages").select("mailbox_id").eq("conversation_id", opts.conversationId).eq("direction", "in").order("created_at", { ascending: false }).limit(1).maybeSingle(),
      "message",
    ) as { mailbox_id: string | null } | null;
    if (last) id = last.mailbox_id ?? null;
  }
  if (id === undefined) id = (check(await db().from("businesses").select("email_sender").eq("id", businessId).single(), "business") as { email_sender: string | null }).email_sender;
  if (!id) return null;
  const mb = check(await db().from("mailboxes").select(COLS).eq("business_id", businessId).eq("id", id).maybeSingle(), "mailbox") as Mailbox | null;
  if (!mb) {
    if (opts.via) throw new HttpError(404, "no_mailbox", "That mailbox isn't linked any more.");
    return null;
  }
  if (!(await brandFeatures(businessId)).includes("mailboxes")) throw new HttpError(403, "not_in_plan", "Linked mailboxes aren't in your plan. Contact Krasis to add them.");
  return mb;
}

export async function sendViaMailbox(
  mb: Mailbox,
  m: { brand: string; to: string; subject: string; text: string; inReplyTo?: string | null; attachment?: { filename: string; content: string } | null },
): Promise<string> {
  const from = { name: m.brand, address: mb.address };
  const attachments = m.attachment ? [{ filename: m.attachment.filename, content: Buffer.from(m.attachment.content, "base64"), contentType: "application/pdf" }] : [];
  const fail = async (why: string, relink = false) => {
    await markError(mb, relink ? "The mailbox turned down the login. Link it again." : why);
    return new HttpError(502, "mailbox_failed", `Couldn't send from ${mb.address}. ${relink ? "Link it again in Settings." : why}`);
  };
  try {
    if (mb.provider === "gmail") {
      const raw = await new MailComposer({ from, to: m.to, subject: m.subject, text: m.text, html: textToHtml(m.text), attachments }).compile().build();
      const r = await withToken<{ id?: string }>(mb, `${urls.gmail()}/messages/send`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ raw: raw.toString("base64url") }) });
      if (r.status === 401 || r.status === 403) throw await fail("", true);
      if (r.status >= 300 || !r.data.id) throw await fail("Gmail didn't accept the message.");
      return `mbx:${mb.id}:${r.data.id}`;
    }
    if (mb.provider === "outlook") {
      const message = {
        subject: m.subject,
        body: { contentType: "Text", content: m.text },
        toRecipients: [{ emailAddress: { address: m.to } }],
        attachments: attachments.map((a) => ({ "@odata.type": "#microsoft.graph.fileAttachment", name: a.filename, contentType: a.contentType, contentBytes: a.content.toString("base64") })),
      };
      const r = await withToken(mb, `${urls.graph()}/me/sendMail`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message, saveToSentItems: true }) });
      if (r.status === 401 || r.status === 403) throw await fail("", true);
      if (r.status >= 300) throw await fail("Outlook didn't accept the message.");
      return `mbx:${mb.id}:${randomUUID()}`;
    }
    const s = (await secretOf(mb)) as ImapSecret;
    const t = await smtpTransport(s);
    try {
      const info = await t.sendMail({ from, to: m.to, subject: m.subject, text: m.text, html: textToHtml(m.text), attachments });
      return `mbx:${mb.id}:${(info.messageId ?? randomUUID()).slice(0, 150)}`;
    } catch (e) {
      const code = (e as { responseCode?: number; code?: string }).responseCode;
      throw await fail(code === 535 || (e as { code?: string }).code === "EAUTH" ? "" : "The mail server didn't accept the message.", code === 535 || (e as { code?: string }).code === "EAUTH");
    } finally {
      t.close();
    }
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw await fail("Try again in a minute.");
  }
}

/* ── Receiving ───────────────────────────────────────────────────────────────────── */

type Incoming = { id: string; from: string; name: string | null; subject: string | null; text: string; at: Date; auto?: boolean; forged?: boolean };


const firstAddress = (a: AddressObject | AddressObject[] | undefined) => {
  const v = (Array.isArray(a) ? a[0] : a)?.value[0];
  return { email: v?.address ?? "", name: v?.name || null };
};

async function parseRaw(id: string, raw: Buffer | string): Promise<Incoming | null> {
  const p = await simpleParser(raw, { skipHtmlToText: false, skipImageLinks: true });
  const f = firstAddress(p.from);
  if (!f.email) return null;
  const text = stripQuoted(p.text ?? "").slice(0, 19_000) || "(no text)";
  const header = (name: string) => {
    const v = p.headers.get(name);
    return v === undefined || v === null ? undefined : typeof v === "string" ? v : JSON.stringify(v);
  };
  return { id, from: f.email, name: f.name, subject: p.subject ?? null, text, at: p.date ?? new Date(), auto: isAutomatic(f.email, header), forged: failedSenderCheck(header) };
}

async function fetchGmail(mb: Mailbox): Promise<{ items: Incoming[]; cursor: string }> {
  const since = mb.sync_cursor ? Number(mb.sync_cursor) : Date.now() - FIRST_SYNC_MS;
  // Gmail lists newest first. Collect every new id (up to a cap), then read the oldest first
  // and stop after PER_SYNC, so the cursor only moves past mail that was really read and a
  // busy inbox never skips the older half of its new mail.
  const ids: string[] = [];
  let page: string | undefined;
  for (let n = 0; n < 10; n++) {
    const q = new URLSearchParams({ q: `in:inbox after:${Math.floor(since / 1000)}`, maxResults: "100", ...(page ? { pageToken: page } : {}) });
    const list = await withToken<{ messages?: { id: string }[]; nextPageToken?: string }>(mb, `${urls.gmail()}/messages?${q}`);
    if (list.status === 401 || list.status === 403) throw new HttpError(502, "mailbox_auth", "Gmail turned down the login. Link it again.");
    ids.push(...(list.data.messages ?? []).map((m) => m.id));
    page = list.data.nextPageToken;
    if (!page) break;
  }
  let max = since;
  const items: Incoming[] = [];
  for (const id of ids.reverse().slice(0, PER_SYNC)) {
    const r = await withToken<{ raw?: string; internalDate?: string }>(mb, `${urls.gmail()}/messages/${encodeURIComponent(id)}?format=raw`);
    const when = Number(r.data.internalDate ?? 0);
    if (!r.data.raw || when <= since) continue;
    max = Math.max(max, when);
    const m = await parseRaw(id, Buffer.from(r.data.raw, "base64url"));
    if (m) items.push({ ...m, at: new Date(when) });
  }
  return { items, cursor: String(max) };
}

async function fetchOutlook(mb: Mailbox): Promise<{ items: Incoming[]; cursor: string }> {
  const since = mb.sync_cursor ?? new Date(Date.now() - FIRST_SYNC_MS).toISOString();
  const q = new URLSearchParams({ $filter: `receivedDateTime gt ${since}`, $orderby: "receivedDateTime asc", $top: String(PER_SYNC), $select: "id,subject,from,body,receivedDateTime,internetMessageHeaders" });
  const r = await withToken<{
    value?: { id: string; subject?: string; from?: { emailAddress?: { address?: string; name?: string } }; body?: { content?: string }; receivedDateTime: string; internetMessageHeaders?: { name: string; value: string }[] }[];
  }>(
    mb,
    `${urls.graph()}/me/mailFolders/inbox/messages?${q}`,
    { headers: { prefer: 'outlook.body-content-type="text"' } },
  );
  if (r.status === 401 || r.status === 403) throw new HttpError(502, "mailbox_auth", "Outlook turned down the login. Link it again.");
  let max = since;
  const items: Incoming[] = [];
  for (const m of r.data.value ?? []) {
    if (m.receivedDateTime > max) max = m.receivedDateTime;
    const from = m.from?.emailAddress?.address;
    if (!from) continue;
    const hdr = (name: string) => m.internetMessageHeaders?.find((h) => h.name.toLowerCase() === name)?.value;
    items.push({ id: m.id, from, name: m.from?.emailAddress?.name || null, subject: m.subject ?? null, text: stripQuoted(m.body?.content ?? "").slice(0, 19_000) || "(no text)", at: new Date(m.receivedDateTime), auto: isAutomatic(from, hdr), forged: failedSenderCheck(hdr) });
  }
  return { items, cursor: max };
}

async function fetchImap(mb: Mailbox): Promise<{ items: Incoming[]; cursor: string }> {
  const s = (await secretOf(mb)) as ImapSecret;
  const c = await imapClient(s);
  await c.connect();
  try {
    const box = await c.mailboxOpen("INBOX", { readOnly: true });
    const [validity, lastUid] = (mb.sync_cursor ?? "").split(":");
    const fresh = !mb.sync_cursor || validity !== String(box.uidValidity);
    const after = fresh ? 0 : Number(lastUid);
    let max = after;
    const items: Incoming[] = [];
    let range: string | number[] = `${after + 1}:*`;
    if (fresh) {
      const found = await c.search({ since: new Date(Date.now() - FIRST_SYNC_MS) }, { uid: true });
      if (!found || !found.length) return { items, cursor: `${box.uidValidity}:${max}` };
      range = found.slice(-PER_SYNC);
    }
    for await (const msg of c.fetch(range, { uid: true, source: true }, { uid: true })) {
      if (msg.uid <= after || !msg.source) continue;
      max = Math.max(max, msg.uid);
      const m = await parseRaw(String(msg.uid), msg.source);
      if (m) items.push(m);
      if (items.length >= PER_SYNC) break;
    }
    return { items, cursor: `${box.uidValidity}:${max}` };
  } finally {
    await c.logout().catch(() => undefined);
  }
}

/** Bring new mail from one mailbox into the inbox. Returns how many messages were added. */
export async function syncMailbox(mb: Mailbox): Promise<number> {
  let got: { items: Incoming[]; cursor: string };
  try {
    got = mb.provider === "gmail" ? await fetchGmail(mb) : mb.provider === "outlook" ? await fetchOutlook(mb) : await fetchImap(mb);
  } catch (e) {
    const why = e instanceof HttpError ? e.message : (e as { authenticationFailed?: boolean }).authenticationFailed ? "The mailbox turned down the login. Link it again." : "Couldn't read new mail. Will try again.";
    await markError(mb, why);
    return 0;
  }
  let added = 0;
  // The first sync brings in the last two days of mail that arrived before the link: show it,
  // but don't let automations answer it.
  const firstSync = !mb.sync_cursor;
  for (const m of got.items) {
    const from = normalizeEmail(m.from);
    if (!from || from === mb.address.toLowerCase()) continue;
    const contact = await upsertContact(mb.business_id, { email: from, name: m.name ? safeLine(m.name, 120) : null });
    const subject = m.subject ? safeLine(m.subject, 300) || null : null;
    const conv = await conversationFor(mb.business_id, contact.id, "email", subject);
    const stored = await addMessage({ businessId: mb.business_id, conversationId: conv.id, channel: "email", direction: "in", body: m.text, subject, providerId: `mbx:${mb.id}:${m.id}`.slice(0, 200), status: "received", at: m.at, mailboxId: mb.id });
    if (!stored) continue;
    added++;
    // Order and payment emails count towards earnings, unless the sender looks forged.
    if (!m.forged) await orderFromEmail({ businessId: mb.business_id, from, subject, text: m.text, messageId: stored.id, at: m.at, ownAddresses: [mb.address] });
    if (isStop(m.text) || isStop(subject ?? "")) await setStopped(contact.id, "email");
    else if (!firstSync && !m.auto) await onInbound(mb.business_id, contact, Boolean(contact.created));
  }
  await db().from("mailboxes").update({ status: "active", last_error: null, last_sync_at: new Date().toISOString(), sync_cursor: got.cursor.slice(0, 200) }).eq("id", mb.id);
  return added;
}

/** Every linked mailbox of brands that still have the feature (the daily schedule). */
export async function syncAllMailboxes(budgetMs = 120_000): Promise<number> {
  if (!ready.mailboxes()) return 0;
  // Least recently synced first, so a run that stops for time picks up the rest next time.
  const rows = check(
    await db().from("mailboxes").select(`${COLS}, businesses!mailboxes_business_id_fkey!inner(features)`).contains("businesses.features", ["mailboxes"]).order("last_sync_at", { ascending: true, nullsFirst: true }).limit(500),
    "mailboxes",
  ) as Mailbox[];
  const started = Date.now();
  let n = 0;
  for (const mb of rows) {
    if (Date.now() - started > budgetMs) break;
    n += await syncMailbox(mb).catch(() => 0);
  }
  return n;
}

/* ── POST /api/mailboxes/sync: check for new mail now (the inbox calls this) ─────── */

const syncBody = z.object({ businessId: uuid });

export async function mailboxSync(req: Request) {
  const b = syncBody.parse(parseJson(await readBody(req, 256)));
  const { m } = await readerOf(req, b.businessId);
  if (!m.features.includes("mailboxes") || !ready.mailboxes()) return json(req, { added: 0 });
  await rateLimit(`mbx-sync:${b.businessId}`, 12, 60);
  const rows = check(await db().from("mailboxes").select(COLS).eq("business_id", b.businessId), "mailboxes") as Mailbox[];
  let added = 0;
  for (const mb of rows) added += await syncMailbox(mb);
  return json(req, { added });
}
