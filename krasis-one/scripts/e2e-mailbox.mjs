// End-to-end check of linked mailboxes (Gmail, Outlook, Titan-style IMAP/SMTP): linking, the
// encrypted login, sending, receiving, the default sender, automations and unlinking.
// Runs against a running dev server, the local mock (Google and Microsoft stand-ins) and a
// local GreenMail server, and a THROWAWAY Supabase that it wipes.
//
//   API=… MOCK=… SUPABASE_URL=… SUPABASE_ANON_KEY=… SUPABASE_SERVICE_ROLE_KEY=… ADMIN_SETUP_CODE=… \
//   MAIL_HOST=mail.titan-test.dev node scripts/e2e-mailbox.mjs
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";
import { ImapFlow } from "imapflow";

const E = process.env;
for (const k of ["API", "MOCK", "SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "ADMIN_SETUP_CODE", "MAIL_HOST"]) if (!E[k]) throw new Error(`set ${k}`);
if (/supabase\.co/.test(E.SUPABASE_URL)) throw new Error("refusing to run against a hosted Supabase project");

const LEGAL = "2026-12-21";
const TITAN = { address: "hello@ashabakes.in", password: "Saffron-Door-2026" };
let failed = 0;
const ok = (cond, what, extra) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${what}${!cond && extra !== undefined ? `  → ${JSON.stringify(extra).slice(0, 400)}` : ""}`);
  if (!cond) failed++;
};
// The sign-in cookie the connect step sets, sent back on the callback like a browser would.
let linkCookie = "";
const call = async (path, { token, body, raw } = {}) => {
  const r = await fetch(`${E.API}${path}`, {
    method: body === undefined ? "GET" : "POST",
    redirect: "manual",
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }), ...(linkCookie && path.startsWith("/api/mailboxes/callback") ? { cookie: linkCookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const set = /k1_mbx=[A-Za-z0-9_-]+/.exec(r.headers.get("set-cookie") ?? "")?.[0];
  if (set) linkCookie = set;
  if (raw) return r;
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
const mock = async (path, body) => (await fetch(`${E.MOCK}${path}`, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined })).json();
const log = () => mock("/_log");
const totp = (secret, t = Date.now()) => {
  const a = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of secret.replace(/=+$/, "")) bits += a.indexOf(c).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const ctr = Buffer.alloc(8);
  ctr.writeBigUInt64BE(BigInt(Math.floor(t / 30000)));
  const h = createHmac("sha1", key).update(ctr).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
};
const pw = () => `Harbour-${randomBytes(9).toString("base64url")}-kite`;
const anon = () => createClient(E.SUPABASE_URL, E.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const svc = createClient(E.SUPABASE_URL, E.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const as = async (session) => {
  const sb = anon();
  await sb.auth.setSession(session);
  return sb;
};
// GreenMail: plain SMTP on 3025 for mail from customers, IMAPS on 3993 to read what customers got.
const customerSends = (from, to, subject, text) =>
  nodemailer.createTransport({ host: "127.0.0.1", port: 3025, secure: false, ignoreTLS: true }).sendMail({ from, to, subject, text });
const customerInbox = async (address) => {
  const c = new ImapFlow({ host: "127.0.0.1", port: 3993, secure: true, tls: { rejectUnauthorized: false }, auth: { user: address, pass: address }, logger: false });
  await c.connect();
  const out = [];
  try {
    await c.mailboxOpen("INBOX");
    for await (const m of c.fetch("1:*", { envelope: true, source: true })) out.push({ subject: m.envelope.subject, from: m.envelope.from?.[0]?.address, source: m.source.toString() });
  } catch {}
  await c.logout().catch(() => undefined);
  return out;
};
const linkOAuth = async (token, businessId, provider, { tamper = false, code = "good-code" } = {}) => {
  const r = await call("/api/mailboxes/connect", { token, body: { businessId, provider } });
  if (r.status !== 200) return { connect: r };
  const u = new URL(r.data.url);
  let state = u.searchParams.get("state");
  if (tamper) state = state.slice(0, -4) + (state.endsWith("AAAA") ? "BBBB" : "AAAA");
  const back = await call(`/api/mailboxes/callback?${new URLSearchParams({ code, state })}`, { raw: true });
  return { connect: r, url: u, location: back.headers.get("location") ?? "", status: back.status };
};

// 0. Clean slate.
const { data: users } = await svc.auth.admin.listUsers({ perPage: 1000 });
for (const u of users.users) await svc.auth.admin.deleteUser(u.id);
await svc.from("businesses").delete().not("id", "is", null);
await svc.from("sign_in_attempts").delete().neq("username", "");
await svc.from("rate_limits").delete().neq("key", "");
await svc.from("audit_log").delete().not("id", "is", null);
await svc.from("legal_versions").update({ version: LEGAL }).in("doc", ["terms", "privacy"]);
await mock("/_reset");
await mock("/mbx/_clear", {});
{
  // Empty the test mailbox left over from an earlier run.
  const c = new ImapFlow({ host: "127.0.0.1", port: 3993, secure: true, tls: { rejectUnauthorized: false }, auth: { user: TITAN.address, pass: TITAN.password }, logger: false });
  await c.connect();
  const box = await c.mailboxOpen("INBOX");
  if (box.exists) await c.messageDelete("1:*");
  await c.logout();
}

// 1. Admin, and a brand on the Pro plan (no linked mailboxes yet).
const adminPw = pw();
let r = await call("/api/admin/setup", { body: { code: E.ADMIN_SETUP_CODE, username: "krasis", password: adminPw, brand: "Krasis" } });
r = await call("/api/auth/sign-in", { body: { username: "krasis", password: adminPw } });
const adminSb = await as(r.data.session);
const enr = await adminSb.auth.mfa.enroll({ factorType: "totp", friendlyName: "admin" });
await adminSb.auth.mfa.challengeAndVerify({ factorId: enr.data.id, code: totp(enr.data.totp.secret) });
const admin = (await adminSb.auth.getSession()).data.session.access_token;
await call("/api/auth/accept", { token: admin, body: { terms: LEGAL, privacy: LEGAL } });

const owner = async (username, name, features) => {
  const oneTime = pw();
  const reg = await call("/api/admin/accounts", { token: admin, body: { username, password: oneTime, newBusiness: { name }, activate: true, features } });
  const s = await call("/api/auth/sign-in", { body: { username, password: oneTime } });
  await call("/api/auth/accept", { token: s.data.session.access_token, body: { terms: LEGAL, privacy: LEGAL } });
  const ch = await call("/api/auth/password", { token: s.data.session.access_token, body: { next: pw() } });
  return { id: reg.data.businessId, userId: reg.data.userId, token: ch.data.session.access_token, session: ch.data.session };
};
const asha = await owner("asha", "Asha Bakes", ["email", "automations", "team"]);
ok(Boolean(asha.token), "brand owner ready (plan without linked mailboxes)");
await call("/api/channels", { token: asha.token, body: { businessId: asha.id, kind: "email" } });

r = await call("/api/mailboxes/connect", { token: asha.token, body: { businessId: asha.id, provider: "outlook" } });
ok(r.status === 403 && r.data.error === "not_in_plan", "not in plan: linking is refused", r);
r = await call(`/api/mailboxes?businessId=${asha.id}`, { token: asha.token });
ok(r.status === 200 && r.data.mailboxes.length === 0 && r.data.sender === "builtin" && r.data.builtin.on, "list shows the built-in address as the sender", r.data);

r = await call("/api/admin/brands", { token: admin, body: { id: asha.id, name: "Asha Bakes", features: ["email", "automations", "team", "mailboxes"] } });
ok(r.status === 200, "admin adds linked mailboxes to the plan");

// Staff can't link.
r = await call("/api/team/invite", { token: asha.token, body: { businessId: asha.id, access: { inbox: "edit", customers: "view", automations: "none", settings: "view" }, hours: 24 } });
const staffPw = pw();
r = await call("/api/team/join", { body: { code: r.data.code, username: "riyaz", displayName: "Riyaz", password: staffPw, terms: LEGAL, privacy: LEGAL } });
const staff = r.data.session?.access_token;
r = await call("/api/mailboxes/connect", { token: staff, body: { businessId: asha.id, provider: "gmail" } });
ok(r.status === 403, "staff can't link a mailbox", r);
r = await call("/api/mailboxes/imap", { token: staff, body: { businessId: asha.id, preset: "titan", address: "x@y.in", password: "x" } });
ok(r.status === 403, "staff can't add a Titan login either", r);

// 2. Gmail: the sign-in link, then the callback.
let g = await linkOAuth(asha.token, asha.id, "gmail", { tamper: true });
ok(g.connect.status === 200, "connect returns a sign-in link");
ok(g.url.searchParams.get("code_challenge_method") === "S256" && g.url.searchParams.get("code_challenge")?.length === 43, "sign-in uses PKCE (S256)", g.url?.search);
ok(/gmail\.send/.test(g.url.searchParams.get("scope")) && g.url.searchParams.get("access_type") === "offline", "asks Google only to send and read mail, with offline access");
ok(!g.url.searchParams.get("state").includes(asha.id) && !g.url.searchParams.get("state").includes(asha.userId), "the state is sealed (no ids readable in it)");
ok(g.status === 302 && /mailbox=failed/.test(g.location), "a tampered state is refused", g.location);
g = await linkOAuth(asha.token, asha.id, "gmail", { code: "bad-code" });
ok(/mailbox=failed/.test(g.location), "a code Google doesn't accept fails cleanly", g.location);
r = await call(`/api/mailboxes/callback?error=access_denied&state=x`, { raw: true });
ok(/mailbox=cancelled/.test(r.headers.get("location")), "cancelling at Google comes back as cancelled");
await mock("/_reset");
g = await linkOAuth(asha.token, asha.id, "gmail");
ok(g.status === 302 && /\/app\/settings\?mailbox=linked#mailboxes$/.test(g.location), "Gmail linked; back to Settings", g.location);
let L = await log();
const tok = L.find((x) => x.kind === "token" && x.prov === "google");
ok(tok?.grant === "authorization_code" && tok.hasVerifier && /\/api\/mailboxes\/callback$/.test(tok.redirect ?? ""), "code exchanged with the PKCE verifier and the same redirect", tok);
g = await linkOAuth(asha.token, asha.id, "gmail");
ok(/mailbox=taken/.test(g.location), "linking the same address twice is refused", g.location);

// 3. Outlook.
g = await linkOAuth(asha.token, asha.id, "outlook");
ok(/mailbox=linked/.test(g.location), "Outlook linked", g.location);

// 4. Titan-style (IMAP + SMTP).
r = await call("/api/mailboxes/imap", { token: asha.token, body: { businessId: asha.id, preset: "other", address: TITAN.address, password: "wrong-password", smtpHost: E.MAIL_HOST, smtpPort: 3465, imapHost: E.MAIL_HOST, imapPort: 3993 } });
ok(r.status === 422 && r.data.error === "mailbox_login", "a wrong mailbox password is caught before saving", r);
r = await call("/api/mailboxes/imap", { token: asha.token, body: { businessId: asha.id, preset: "other", address: TITAN.address, password: TITAN.password, smtpHost: E.MAIL_HOST, smtpPort: 3465, imapHost: E.MAIL_HOST, imapPort: 3993, label: "Titan Mail" } });
ok(r.status === 201, "Titan-style mailbox linked after both logins check out", r);

r = await call(`/api/mailboxes?businessId=${asha.id}`, { token: asha.token });
const boxes = Object.fromEntries((r.data.mailboxes ?? []).map((m) => [m.provider, m]));
ok(boxes.gmail?.address === "asha.bakes@gmail.com" && boxes.outlook?.address === "asha@ashabakes.co.in" && boxes.imap?.address === TITAN.address, "all three listed with their addresses", r.data);
ok(Object.values(boxes).every((m) => m.status === "active" && !("secret" in m) && !("sealed" in m)), "no login data in the list");
r = await call(`/api/mailboxes?businessId=${asha.id}`, { token: staff });
ok(r.status === 200 && r.data.mailboxes.length === 3, "staff with inbox access can see which addresses are linked");

// 5. The logins are sealed and out of reach of browsers.
const { data: secrets } = await svc.from("mailbox_secrets").select("mailbox_id, sealed");
ok(secrets.length === 3 && secrets.every((s) => /^v1\.[A-Za-z0-9_-]+$/.test(s.sealed)), "three sealed logins stored", secrets.map((s) => s.sealed.slice(0, 12)));
ok(secrets.every((s) => !/google-refresh|ms-refresh|Saffron|access/.test(s.sealed) && !Buffer.from(s.sealed.slice(3), "base64url").toString("latin1").includes("Saffron")), "no token or password readable in the database");
const ownerSb = await as(asha.session);
let q = await ownerSb.from("mailbox_secrets").select("*");
ok((q.data ?? []).length === 0, "the owner's browser can't read the logins", q);
q = await (await as((await call("/api/auth/sign-in", { body: { username: "riyaz", password: staffPw } })).data.session)).from("mailbox_secrets").select("*");
ok((q.data ?? []).length === 0, "nor can staff");
q = await anon().from("mailboxes").select("*");
ok((q.data ?? []).length === 0, "signed-out visitors see no mailboxes");
q = await ownerSb.from("mailboxes").select("address, provider, status");
ok(q.data?.length === 3, "the owner's browser sees the mailbox list", q);
q = await ownerSb.from("mailboxes").select("sync_cursor");
ok(q.error && !q.data, "…but not its sync position", q.data);
// Moving a sealed login to another mailbox row doesn't work (bound to its id).
const [s1, s2] = secrets;
await svc.from("mailbox_secrets").update({ sealed: s2.sealed }).eq("mailbox_id", s1.mailbox_id);
const moved = (await call(`/api/mailboxes?businessId=${asha.id}`, { token: asha.token })).data.mailboxes.find((m) => m.id === s1.mailbox_id);
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", to: { email: "x@customer.test" }, subject: "x", body: "x", from: s1.mailbox_id } });
ok(r.status >= 400, `a login copied onto another mailbox (${moved?.provider}) can't be opened`, r);
await svc.from("mailbox_secrets").update({ sealed: s1.sealed }).eq("mailbox_id", s1.mailbox_id);
await svc.from("mailboxes").update({ status: "active", last_error: null }).eq("id", s1.mailbox_id);

// 6. Sending from each.
await mock("/_reset");
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", to: { email: "neha@customer.test", name: "Neha" }, subject: "Your cake", body: "Ready at 5.", from: boxes.gmail.id } });
ok(r.status === 200 && r.data.from === boxes.gmail.address, "sent from Gmail", r);
L = await log();
const gm = L.find((x) => x.kind === "gmail");
ok(gm?.to?.includes("neha@customer.test") && /asha\.bakes@gmail\.com/.test(gm.from) && gm.subject === "Your cake", "Gmail got the message with the right From and To", gm);
const pdf = Buffer.from("%PDF-1.4\n%test\n").toString("base64");
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", to: { email: "omkar@customer.test" }, subject: "Invoice", body: "Attached.", from: boxes.outlook.id, attachment: { filename: "invoice.pdf", content: pdf } } });
ok(r.status === 200 && r.data.from === boxes.outlook.address, "sent from Outlook", r);
L = await log();
const ol = L.find((x) => x.kind === "outlook");
ok(ol?.to === "omkar@customer.test" && ol.pdf && ol.saved === true, "Outlook got it, with the PDF, saved to Sent", ol);
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", to: { email: "priya@customer.test" }, subject: "Hello from Titan", body: "Sent through SMTP.", from: boxes.imap.id } });
ok(r.status === 200 && r.data.from === TITAN.address, "sent from the Titan-style mailbox", r);
let got = await customerInbox("priya@customer.test");
ok(got.some((m) => m.subject === "Hello from Titan" && m.from === TITAN.address), "the customer really received it over SMTP", got.map((m) => m.subject));
r = await call("/api/messages/send", { token: staff, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", to: { email: "neha@customer.test" }, subject: "From staff", body: "Hi", from: boxes.imap.id } });
ok(r.status === 200, "staff with inbox access can send from a linked mailbox", r);
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", to: { email: "x@customer.test" }, subject: "x", body: "x", from: randomUUID() } });
ok(r.status === 404, "an unknown mailbox is refused", r);

// 7. Receiving.
await mock("/mbx/_gmail_inbox", { from: "Kavya Rao <kavya@customer.test>", subject: "Birthday cake?", text: "Do you make eggless cakes?" });
await mock("/mbx/_outlook_inbox", { from: "arjun@customer.test", name: "Arjun", subject: "Catering", text: "Need snacks for 40." });
await customerSends("Meera <meera@customer.test>", TITAN.address, "Order for Friday", "Two loaves please.");
await mock("/_reset");
r = await call("/api/mailboxes/sync", { token: asha.token, body: { businessId: asha.id } });
ok(r.status === 200 && r.data.added === 3, "sync brings in one new email from each mailbox", r);
const { data: inMsgs } = await svc.from("messages").select("body, subject, mailbox_id, conversation_id, direction").eq("business_id", asha.id).eq("direction", "in");
const byBox = (id) => inMsgs.find((m) => m.mailbox_id === id);
ok(/eggless/.test(byBox(boxes.gmail.id)?.body ?? "") && /snacks for 40/.test(byBox(boxes.outlook.id)?.body ?? "") && /Two loaves/.test(byBox(boxes.imap.id)?.body ?? ""), "each lands in the inbox, tagged with its mailbox", inMsgs);
const { data: convs } = await svc.from("conversations").select("id, contacts(email)").eq("business_id", asha.id).eq("channel", "email");
ok(["kavya@customer.test", "arjun@customer.test", "meera@customer.test"].every((e) => convs.some((c) => c.contacts?.email === e)), "a conversation per customer");
r = await call("/api/mailboxes/sync", { token: asha.token, body: { businessId: asha.id } });
ok(r.status === 200 && r.data.added === 0, "syncing again adds nothing twice", r);
r = await call(`/api/mailboxes?businessId=${asha.id}`, { token: asha.token });
ok(r.data.mailboxes.every((m) => m.lastSyncAt && m.status === "active"), "each shows when it last checked");

// 8. Replies go out from the mailbox the customer wrote to.
await mock("/_reset");
const meeraConv = byBox(boxes.imap.id).conversation_id;
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", conversationId: meeraConv, body: "Done, see you Friday." } });
ok(r.status === 200 && r.data.from === TITAN.address, "reply to a Titan email goes from Titan", r);
got = await customerInbox("meera@customer.test");
ok(got.some((m) => m.from === TITAN.address && /Order for Friday/.test(m.subject ?? "")), "Meera got the reply, same subject thread", got.map((m) => m.subject));
const kavyaConv = byBox(boxes.gmail.id).conversation_id;
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", conversationId: kavyaConv, body: "Yes we do!" } });
ok(r.status === 200 && r.data.from === boxes.gmail.address, "reply to a Gmail email goes from Gmail", r);

// 9. An expired token is refreshed once, quietly.
await mock("/mbx/_expire", {});
await mock("/_reset");
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", conversationId: kavyaConv, body: "And they're lovely." } });
L = await log();
ok(r.status === 200 && L.some((x) => x.kind === "token" && x.grant === "refresh_token" && x.prov === "google") && L.some((x) => x.kind === "gmail"), "Google turns the token down → refreshed and sent", { r, L });

// 10. The default sender, used by automations and new messages.
r = await call("/api/mailboxes/sender", { token: staff, body: { businessId: asha.id, sender: boxes.outlook.id } });
ok(r.status === 403, "staff can't change the default sender");
r = await call("/api/mailboxes/sender", { token: asha.token, body: { businessId: asha.id, sender: boxes.outlook.id } });
ok(r.status === 200, "owner picks Outlook as the default sender");
r = await call("/api/automations", { token: asha.token, body: { businessId: asha.id, name: "Welcome", trigger: "new_contact", channel: "email", subject: "Welcome, {name}", body: "Hi {name}, thanks for choosing {brand}.", askFirst: false, active: true, cooldownDays: 365 } });
ok(r.status === 200, "welcome automation on", r);
await mock("/_reset");
r = await call("/api/contacts", { token: asha.token, body: { businessId: asha.id, name: "Sana", email: "sana@customer.test" } });
L = await log();
const welcome = L.find((x) => x.kind === "outlook");
ok(welcome?.to === "sana@customer.test" && welcome.subject === "Welcome, Sana", "the automation sends from the default (Outlook)", L);
ok(!L.some((x) => x.kind === "email"), "and not from the built-in address");
await mock("/_reset");
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", to: { email: "tara@customer.test" }, subject: "New", body: "Hello" } });
ok(r.status === 200 && r.data.from === boxes.outlook.address, "a new message with no From uses the default too", r);
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", to: { email: "tara@customer.test" }, subject: "Builtin", body: "Hello", from: "builtin" } });
L = await log();
ok(r.status === 200 && r.data.from === "builtin" && L.some((x) => x.kind === "email"), "the built-in address can still be picked per message", r);

// 11. A broken mailbox: errors are shown and automations hold off.
await svc.from("mailbox_secrets").update({ sealed: secrets.find((s) => s.mailbox_id === boxes.imap.id).sealed.replace(/.{4}$/, "AAAA") }).eq("mailbox_id", boxes.imap.id);
r = await call("/api/mailboxes/sync", { token: asha.token, body: { businessId: asha.id } });
r = await call(`/api/mailboxes?businessId=${asha.id}`, { token: asha.token });
const bad = r.data.mailboxes.find((m) => m.id === boxes.imap.id);
ok(bad?.status === "error" && bad.lastError, "a mailbox that fails shows the problem", bad);
r = await call("/api/mailboxes/sender", { token: asha.token, body: { businessId: asha.id, sender: boxes.imap.id } });
ok(r.status === 409, "a broken mailbox can't be made the default", r);

// 12. Unlink: the login is deleted, Google is told, and sending falls back to built-in.
await mock("/_reset");
r = await call("/api/mailboxes/remove", { token: staff, body: { businessId: asha.id, id: boxes.gmail.id } });
ok(r.status === 403, "staff can't unlink");
r = await call("/api/mailboxes/remove", { token: asha.token, body: { businessId: asha.id, id: boxes.gmail.id } });
L = await log();
ok(r.status === 200 && L.some((x) => x.kind === "revoke" && x.token === "google-refresh"), "Gmail unlinked and Google's access revoked", L);
r = await call("/api/mailboxes/remove", { token: asha.token, body: { businessId: asha.id, id: boxes.outlook.id } });
const { data: left } = await svc.from("mailbox_secrets").select("mailbox_id");
ok(left.length === 1 && left[0].mailbox_id === boxes.imap.id, "their logins are gone from the database", left);
const { data: biz } = await svc.from("businesses").select("email_sender").eq("id", asha.id).single();
ok(biz.email_sender === null, "the default sender falls back to the built-in address");
const { data: kept } = await svc.from("messages").select("id").eq("conversation_id", kavyaConv);
ok(kept.length >= 2, "past conversations stay in the inbox");
await mock("/_reset");
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", conversationId: kavyaConv, body: "One more thing" } });
L = await log();
ok(r.status === 200 && r.data.from === "builtin" && L.some((x) => x.kind === "email"), "replying to a Gmail conversation now goes from the built-in address", r);
const { data: aud } = await svc.from("audit_log").select("action").eq("business_id", asha.id);
ok(["mailbox_linked", "mailbox_unlinked", "email_sender_changed"].every((a) => aud.some((x) => x.action === a)), "linking, unlinking and sender changes are in the audit log");

// 13. Plan taken away: nothing goes out through mailboxes.
r = await call("/api/admin/brands", { token: admin, body: { id: asha.id, name: "Asha Bakes", features: ["email", "automations", "team"] } });
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", conversationId: meeraConv, body: "x", from: boxes.imap.id } });
ok(r.status === 403 && r.data.error === "not_in_plan", "plan removed: a linked mailbox can't send", r);
r = await call("/api/mailboxes/sync", { token: asha.token, body: { businessId: asha.id } });
ok(r.status === 200 && r.data.added === 0, "…or bring in mail", r);

console.log(failed ? `\n${failed} check(s) failed.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
