// End-to-end check of brand channels, live automations, approvals, "stop" handling, customers
// and two-step sign-in — against a running server, a THROWAWAY Supabase (`supabase start`) and
// a local stand-in for Resend and the WhatsApp Cloud API (the server's RESEND_BASE_URL and
// GRAPH_API_BASE point at it). It wipes the database it runs against, so never point it at
// the live project.
//
//   API=… MOCK=http://localhost:3399 SUPABASE_URL=… SUPABASE_ANON_KEY=… SUPABASE_SERVICE_ROLE_KEY=…
//   ADMIN_SETUP_CODE=… CRON_SECRET=… RESEND_WEBHOOK_SECRET=… WHATSAPP_APP_SECRET=… node scripts/e2e-live.mjs
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const E = process.env;
for (const k of ["API", "MOCK", "SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "ADMIN_SETUP_CODE", "CRON_SECRET", "RESEND_WEBHOOK_SECRET", "WHATSAPP_APP_SECRET"]) if (!E[k]) throw new Error(`set ${k}`);
if (/supabase\.co/.test(E.SUPABASE_URL)) throw new Error("refusing to run against a hosted Supabase project");

let failed = 0;
const ok = (cond, what, extra) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${what}${!cond && extra !== undefined ? `  → ${JSON.stringify(extra).slice(0, 300)}` : ""}`);
  if (!cond) failed++;
};
const call = async (path, { token, body, headers } = {}) => {
  const r = await fetch(`${E.API}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const out = { status: r.status, data: await r.json().catch(() => ({})) };
  // These checks aren't about the terms: accept them as soon as a session appears
  // (e2e-team.mjs tests the acceptance gate itself).
  const tok = out.data?.session?.access_token;
  if (tok && (path === "/api/auth/sign-in" || path === "/api/auth/password"))
    await fetch(`${E.API}/api/auth/accept`, { method: "POST", headers: { authorization: `Bearer ${tok}`, "content-type": "application/json" }, body: JSON.stringify({ terms: LEGAL, privacy: LEGAL }) });
  return out;
};
const LEGAL = "2026-12-21";
const mock = async (p, body) => (await fetch(`${E.MOCK}${p}`, body ? { method: "POST", body: JSON.stringify(body) } : undefined)).json();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
const pw = () => `Tide-${randomBytes(9).toString("base64url")}-lamp`;
const anon = () => createClient(E.SUPABASE_URL, E.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const svc = createClient(E.SUPABASE_URL, E.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

// Webhooks, signed exactly as Meta and Resend sign them.
const waHook = (phoneNumberId, from, text, name = "Ravi Patil") => {
  const raw = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: phoneNumberId }, contacts: [{ wa_id: from, profile: { name } }], messages: [{ from, id: `wamid.in.${randomUUID()}`, timestamp: String(Math.floor(Date.now() / 1000)), type: "text", text: { body: text } }] } }] }],
  });
  const sig = `sha256=${createHmac("sha256", E.WHATSAPP_APP_SECRET).update(raw).digest("hex")}`;
  return call("/api/webhooks/whatsapp", { body: raw, headers: { "x-hub-signature-256": sig } });
};
const emailHook = async (to, from, subject, text) => {
  const emailId = `in_${randomUUID()}`;
  await mock("/_inbound", { id: emailId, text, subject });
  const raw = JSON.stringify({ type: "email.received", created_at: new Date().toISOString(), data: { email_id: emailId, from, to: [to], subject } });
  const id = `msg_${randomUUID()}`;
  const ts = String(Math.floor(Date.now() / 1000));
  const key = Buffer.from(E.RESEND_WEBHOOK_SECRET.replace(/^whsec_/, ""), "base64");
  const sig = createHmac("sha256", key).update(`${id}.${ts}.${raw}`).digest("base64");
  return call("/api/webhooks/email", { body: raw, headers: { "svix-id": id, "svix-timestamp": ts, "svix-signature": `v1,${sig}` } });
};
const sent = async () => mock("/_log");

// 0. Clean slate (throwaway database only).
const { data: users } = await svc.auth.admin.listUsers({ perPage: 1000 });
for (const u of users.users) await svc.auth.admin.deleteUser(u.id);
await svc.from("businesses").delete().not("id", "is", null);
await svc.from("sign_in_attempts").delete().neq("username", "");
await svc.from("rate_limits").delete().neq("key", "");
await svc.from("audit_log").delete().not("id", "is", null);
await mock("/_reset");

// 1. Krasis admin, with two-step.
const adminPw = pw();
let r = await call("/api/admin/setup", { body: { code: E.ADMIN_SETUP_CODE, username: "krasis", password: adminPw, brand: "Krasis" } });
ok(r.status === 201, "admin set up");
r = await call("/api/auth/sign-in", { body: { username: "krasis", password: adminPw } });
const adminSb = anon();
await adminSb.auth.setSession(r.data.session);
const enr = await adminSb.auth.mfa.enroll({ factorType: "totp", friendlyName: "admin" });
await adminSb.auth.mfa.challengeAndVerify({ factorId: enr.data.id, code: totp(enr.data.totp.secret) });
const adminToken = (await adminSb.auth.getSession()).data.session.access_token;

// 2. Two brands, each with an owner who has set their own password.
const brand = async (username, name) => {
  const oneTime = pw();
  const reg = await call("/api/admin/accounts", { token: adminToken, body: { username, password: oneTime, newBusiness: { name, city: "Pune" }, activate: true } });
  const s = await call("/api/auth/sign-in", { body: { username, password: oneTime } });
  const own = pw();
  const ch = await call("/api/auth/password", { token: s.data.session.access_token, body: { next: own } });
  const sb = anon();
  await sb.auth.setSession(ch.data.session);
  return { id: reg.data.businessId, userId: reg.data.userId, sb, token: ch.data.session.access_token, password: own, username };
};
const asha = await brand("asha", "Asha Bakes");
const vik = await brand("vikram", "Vikram Studio");
ok(asha.id && vik.id && asha.token && vik.token, "two brands with owners ready");

// 3. Channels: the brand switches email on; Krasis connects WhatsApp from the admin panel.
r = await call("/api/channels", { token: asha.token, body: { businessId: asha.id, kind: "email" } });
ok(r.status === 200 && /^inbox-[0-9a-f]{12}@in\.krasis\.test$/.test(r.data.inbound ?? ""), "brand switches on email and gets a private inbound address", r.data);
const ashaInbound = r.data.inbound;
r = await call("/api/channels", { token: asha.token, body: { businessId: asha.id, kind: "whatsapp", phoneNumberId: "1234567" } });
ok(r.status === 422, "brand can't connect a WhatsApp number itself");
r = await call("/api/admin/channels", { token: asha.token, body: { kind: "whatsapp", businessId: asha.id, phoneNumberId: "1234567" } });
ok(r.status === 403, "a brand account can't use the admin channel API");
r = await call("/api/admin/channels", { token: adminToken, body: { kind: "whatsapp", businessId: asha.id, phoneNumberId: "1234567" } });
ok(r.status === 200 && r.data.display, "Krasis connects the brand's WhatsApp number", r.data);
r = await call("/api/admin/channels", { token: adminToken, body: { kind: "whatsapp", businessId: vik.id, phoneNumberId: "1234567" } });
ok(r.status === 409, "the same number can't be connected to a second brand");

// 4. Automations (owner only; validated).
const auto = (body) => call("/api/automations", { token: asha.token, body: { businessId: asha.id, ...body } });
r = await call("/api/automations", { token: vik.token, body: { businessId: asha.id, name: "x", trigger: "new_contact", channel: "email", body: "hi", active: true } });
ok(r.status === 403, "another brand can't add automations here");
r = await auto({ name: "Bad", trigger: "quiet_days", channel: "email", body: "hi" });
ok(r.status === 422, "quiet-days automation needs a number of days");
r = await auto({ name: "Welcome", trigger: "new_contact", channel: "email", subject: "Thanks, {name}", body: "Hi {name}, thanks for writing to {brand}.", askFirst: false, active: true, cooldownDays: 365 });
ok(r.status === 200, "welcome email automation on");
const welcome = r.data.id;
r = await auto({ name: "Instant reply", trigger: "inbound_message", channel: "whatsapp", body: "Hi {name}, {brand} got your message!", askFirst: false, active: true, cooldownDays: 1 });
ok(r.status === 200, "instant WhatsApp reply on");
const instant = r.data.id;

// 5. A new customer writes on WhatsApp → instant reply goes out inside the 24-hour window.
await mock("/_reset");
r = await waHook("1234567", "919876543210", "Hello, are you open on Sunday?");
ok(r.status === 200, "WhatsApp webhook accepted");
let log = await sent();
const wa1 = log.filter((x) => x.kind === "whatsapp");
ok(wa1.length === 1 && wa1[0].type === "text" && wa1[0].to === "919876543210" && wa1[0].text === "Hi Ravi, Asha Bakes got your message!", "instant reply sent as plain text, with name and brand filled in", log);
let { data: runs } = await svc.from("automation_runs").select("automation_id, status, reason").eq("business_id", asha.id);
ok(runs.some((x) => x.automation_id === welcome && x.status === "skipped" && /email/i.test(x.reason)), "welcome email skipped for a WhatsApp-only customer, with the reason", runs);
ok(runs.some((x) => x.automation_id === instant && x.status === "sent"), "instant reply recorded as sent");

// 6. Same customer again within the cool-down → nothing more.
await mock("/_reset");
await waHook("1234567", "919876543210", "Also, do you deliver?");
log = await sent();
ok(log.length === 0, "cool-down: no second automated reply the same day", log);

// 7. A webhook with a bad signature is refused, and unknown numbers are ignored.
r = await call("/api/webhooks/whatsapp", { body: "{}", headers: { "x-hub-signature-256": "sha256=00" } });
ok(r.status === 401, "WhatsApp webhook with a bad signature refused");

// 8. New customer by email → welcome email, with the stop line and replies routed back.
await mock("/_reset");
r = await emailHook(ashaInbound, "Neha Joshi <neha@example.com>", "Cake order", "Can I order a cake for Saturday?");
ok(r.status === 200, "inbound email webhook accepted");
log = await sent();
const em = log.filter((x) => x.kind === "email");
ok(em.length === 1 && em[0].to?.[0] === "neha@example.com" && em[0].subject === "Thanks, Neha" && /Don't want these emails\? Reply "stop"/.test(em[0].text), "welcome email sent, personalised, with a stop line", log);
ok(em[0]?.reply_to === ashaInbound || (Array.isArray(em[0]?.reply_to) && em[0].reply_to[0] === ashaInbound), "replies go to the brand's private inbound address", em[0]);
ok(/"Asha Bakes" <hello@mail\.krasis\.test>/.test(em[0]?.from ?? ""), "sent from Krasis's address with the brand's name", em[0]?.from);

// 9. Ask-first + the scheduler: quiet customers wait for approval.
r = await auto({ name: "Win back", trigger: "quiet_days", quietDays: 30, channel: "email", subject: "We miss you, {name}", body: "Come back soon, {name}!", askFirst: true, active: true, cooldownDays: 90 });
const winback = r.data.id;
const old = new Date(Date.now() - 40 * 86_400_000).toISOString();
const { data: q1 } = await svc.from("contacts").insert({ business_id: asha.id, name: "Old Friend", email: "old@example.com", created_at: old }).select("id").single();
const { data: q2 } = await svc.from("contacts").insert({ business_id: asha.id, name: "Second Friend", email: "second@example.com", created_at: old }).select("id").single();
await svc.from("contacts").insert({ business_id: asha.id, name: "Said Stop", email: "stop@example.com", created_at: old, email_opt_out: true }).select("id").single();
r = await call("/api/cron/automations");
ok(r.status === 403, "scheduler refuses a call without the secret");
r = await call("/api/cron/automations", { headers: { authorization: "Bearer wrong-wrong-wrong-wrong-wrong" } });
ok(r.status === 403, "scheduler refuses a wrong secret");
await mock("/_reset");
r = await call("/api/cron/automations", { headers: { authorization: `Bearer ${E.CRON_SECRET}` } });
ok(r.status === 200 && r.data.waiting === 2 && r.data.skipped === 1, "scheduler queues 2 approvals and skips the customer who said stop", r.data);
ok((await sent()).length === 0, "nothing sent before approval");
r = await call("/api/cron/automations", { headers: { authorization: `Bearer ${E.CRON_SECRET}` } });
ok(r.status === 200 && r.data.waiting === 0, "running the scheduler again doesn't queue duplicates", r.data);

// The brand sees its approvals through RLS; the other brand sees none of them.
let { data: mine } = await asha.sb.from("automation_runs").select("id, status, contact_id").eq("status", "waiting");
ok(mine?.length === 2, "brand reads its 2 waiting approvals", mine);
let { data: theirs } = await vik.sb.from("automation_runs").select("id");
ok(Array.isArray(theirs) && theirs.length === 0, "another brand can't see them (RLS)");
let { data: theirAutos } = await vik.sb.from("automations").select("id");
ok(Array.isArray(theirAutos) && theirAutos.length === 0, "…or this brand's automations");
const run1 = mine.find((x) => x.contact_id === q1.id);
const run2 = mine.find((x) => x.contact_id === q2.id);
r = await call("/api/automations/decide", { token: vik.token, body: { businessId: asha.id, runId: run1.id, decision: "send" } });
ok(r.status === 403, "another brand can't approve it");
r = await call("/api/automations/decide", { token: asha.token, body: { businessId: asha.id, runId: run1.id, decision: "send" } });
log = await sent();
ok(r.status === 200 && log.length === 1 && log[0].to[0] === "old@example.com" && log[0].subject === "We miss you, Old" , "approved message goes out", { r, log });
r = await call("/api/automations/decide", { token: asha.token, body: { businessId: asha.id, runId: run1.id, decision: "send" } });
ok(r.status === 409, "approving twice doesn't send twice");
r = await call("/api/automations/decide", { token: asha.token, body: { businessId: asha.id, runId: run2.id, decision: "decline" } });
ok(r.status === 200 && (await sent()).length === 1, "declined message is not sent");

// 10. "Stop" from a customer switches off what the rules require.
await mock("/_reset");
await emailHook(ashaInbound, "Neha Joshi <neha@example.com>", "Re: Thanks, Neha", "stop");
let { data: neha } = await svc.from("contacts").select("email_opt_out").eq("business_id", asha.id).eq("email", "neha@example.com").single();
ok(neha.email_opt_out === true, "email reply 'stop' marks the customer as opted out");
await waHook("1234567", "919876543210", "STOP");
let { data: ravi } = await svc.from("contacts").select("id, whatsapp_opt_in").eq("business_id", asha.id).eq("phone", "919876543210").single();
ok(ravi.whatsapp_opt_in === false && (await sent()).length === 0, "WhatsApp 'STOP' turns off WhatsApp permission and triggers no reply");

// 11. Outside the 24-hour window: needs permission and an approved template.
const longAgo = new Date(Date.now() - 10 * 86_400_000).toISOString();
await svc.from("conversations").update({ last_inbound_at: longAgo, last_message_at: longAgo }).eq("contact_id", ravi.id);
await svc.from("contacts").update({ created_at: new Date(Date.now() - 60 * 86_400_000).toISOString() }).eq("id", ravi.id);
await svc.from("automations").update({ active: false }).eq("id", winback);
r = await auto({ name: "WA nudge", trigger: "quiet_days", quietDays: 7, channel: "whatsapp", body: "Hi {name}!", askFirst: false, active: true, cooldownDays: 30 });
const nudge = r.data.id;
await mock("/_reset");
await call("/api/cron/automations", { headers: { authorization: `Bearer ${E.CRON_SECRET}` } });
let { data: nr } = await svc.from("automation_runs").select("status, reason").eq("automation_id", nudge).eq("contact_id", ravi.id);
ok(nr.length === 1 && nr[0].status === "skipped" && /agreed/i.test(nr[0].reason) && (await sent()).length === 0, "no WhatsApp to a customer without permission (outside the window)", nr);
await call("/api/contacts/prefs", { token: asha.token, body: { businessId: asha.id, contactId: ravi.id, whatsappOptIn: true } });
await svc.from("automation_runs").delete().eq("automation_id", nudge);
await call("/api/cron/automations", { headers: { authorization: `Bearer ${E.CRON_SECRET}` } });
({ data: nr } = await svc.from("automation_runs").select("status, reason").eq("automation_id", nudge).eq("contact_id", ravi.id));
ok(nr.length === 1 && nr[0].status === "skipped" && /template/i.test(nr[0].reason) && (await sent()).length === 0, "no free text outside the window without an approved template", nr);
await svc.from("automation_runs").delete().eq("automation_id", nudge);
await auto({ id: nudge, name: "WA nudge", trigger: "quiet_days", quietDays: 7, channel: "whatsapp", body: "Hi {name}!", templateName: "we_miss_you", templateLanguage: "en", askFirst: false, active: true, cooldownDays: 30 });
await call("/api/cron/automations", { headers: { authorization: `Bearer ${E.CRON_SECRET}` } });
log = await sent();
ok(log.length === 1 && log[0].type === "template" && log[0].template === "we_miss_you" && log[0].params?.[0] === "Ravi", "outside the window it sends the approved template with the customer's name", log);

// 12. Customers added by hand: validation, duplicates, and new-customer automations.
await mock("/_reset");
r = await call("/api/contacts", { token: asha.token, body: { businessId: asha.id, name: "Bad", email: "not-an-email" } });
ok(r.status === 422, "bad email refused");
r = await call("/api/contacts", { token: asha.token, body: { businessId: asha.id, name: "Kiran Rao", email: "kiran@example.com", phone: "98220 11111" } });
ok(r.status === 200 && r.data.created, "customer added by hand");
log = await sent();
ok(log.length === 1 && log[0].to[0] === "kiran@example.com", "new-customer automation runs for a hand-added customer", log);
r = await call("/api/contacts", { token: asha.token, body: { businessId: asha.id, email: "KIRAN@example.com" } });
ok(r.status === 200 && !r.data.created, "same email isn't added twice");
r = await call("/api/contacts", { token: vik.token, body: { businessId: asha.id, email: "x@example.com" } });
ok(r.status === 403, "another brand can't add customers here");

// 13. Hand-written message rules still hold (24-hour window, permission).
const { data: kiran } = await svc.from("contacts").select("id").eq("business_id", asha.id).eq("email", "kiran@example.com").single();
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "whatsapp", contactId: kiran.id, body: "hello" } });
ok(r.status === 409 && r.data.error === "needs_opt_in", "a hand-written WhatsApp to someone without permission is refused", r.data);
r = await call("/api/messages/send", { token: asha.token, body: { businessId: asha.id, requestId: randomUUID(), channel: "email", contactId: kiran.id, subject: "Your cake", body: "It's ready!" } });
ok(r.status === 200, "hand-written email sends");

// 14. Two-step sign-in for a brand: once on, password alone opens nothing.
const enr2 = await asha.sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "phone" });
const v2 = await asha.sb.auth.mfa.challengeAndVerify({ factorId: enr2.data.id, code: totp(enr2.data.totp.secret) });
ok(!v2.error, "brand owner turns on two-step sign-in");
r = await call("/api/auth/sign-in", { body: { username: "asha", password: asha.password } });
ok(r.status === 200, "password still checks out (first step)");
const half = anon();
await half.auth.setSession(r.data.session);
const t1 = r.data.session.access_token;
r = await call("/api/auth/me", { token: t1 });
ok(r.status === 403 && r.data.error === "needs_code", "…but the server wants the code before anything else", r.data);
r = await call("/api/me", { token: t1 });
ok(r.status === 403 && r.data.error === "needs_code", "…for every API call");
let { data: rows } = await half.from("contacts").select("id");
ok(Array.isArray(rows) && rows.length === 0, "…and the database shows nothing without the code (RLS)");
const { data: lvl } = await half.auth.mfa.getAuthenticatorAssuranceLevel();
ok(lvl.nextLevel === "aal2" && lvl.currentLevel === "aal1", "the app knows to ask for the code");
const f = (await half.auth.mfa.listFactors()).data.totp[0];
const bad = await half.auth.mfa.challengeAndVerify({ factorId: f.id, code: "000000" === totp(enr2.data.totp.secret) ? "111111" : "000000" });
ok(Boolean(bad.error), "a wrong code is refused");
await sleep(1100);
const good = await half.auth.mfa.challengeAndVerify({ factorId: f.id, code: totp(enr2.data.totp.secret) });
ok(!good.error, "the right code is accepted");
const t2 = (await half.auth.getSession()).data.session.access_token;
r = await call("/api/auth/me", { token: t2 });
ok(r.status === 200 && r.data.aal === "aal2", "after the code the account opens");
({ data: rows } = await half.from("contacts").select("id"));
ok(rows.length > 0, "…and the database shows the brand's customers");
// A half signed-in session can't add a second authenticator or remove the first.
const sneaky = anon();
r = await call("/api/auth/sign-in", { body: { username: "asha", password: asha.password } });
await sneaky.auth.setSession(r.data.session);
const add = await sneaky.auth.mfa.enroll({ factorType: "totp", friendlyName: "attacker" });
ok(Boolean(add.error), "someone with only the password can't add their own authenticator");
const rm = await sneaky.auth.mfa.unenroll({ factorId: f.id });
ok(Boolean(rm.error), "…or remove the owner's");
// Krasis can reset it for an owner who lost their phone.
r = await call("/api/admin/accounts/update", { token: adminToken, body: { action: "reset_2fa", userId: asha.userId } });
ok(r.status === 200, "Krasis resets two-step for a lost phone");
r = await call("/api/auth/sign-in", { body: { username: "asha", password: asha.password } });
r = await call("/api/auth/me", { token: r.data.session.access_token });
ok(r.status === 200, "…and the owner can sign in with the password again");

// 15. Admin overview lists channels and two-step status.
r = await call("/api/admin/overview", { token: adminToken });
ok(r.status === 200 && r.data.channels.some((c) => c.kind === "whatsapp" && c.business_id === asha.id) && Array.isArray(r.data.twoStep) && r.data.twoStep.includes(asha.userId) === false, "admin overview shows channels and two-step status", r.data.checks);

// 16. Earnings from email: a payment receipt counts; an unknown sender's payment waits for the owner.
asha.token = (await call("/api/auth/sign-in", { body: { username: "asha", password: asha.password } })).data.session.access_token;
r = await emailHook(ashaInbound, "Razorpay <no-reply@razorpay.com>", "Payment of ₹1,250.00 received", "You've received a payment\nAmount: ₹1,250.00\nPayment ID: pay_MAILTEST12345\nPaid by: Riya");
r = await emailHook(ashaInbound, "Swiggy <partner@swiggy.in>", "Your weekly payout of Rs. 24,000 is processed", "Settlement");
r = await emailHook(ashaInbound, "Client Co <accounts@clientco.in>", "Payment received for invoice 22", "Hi, we have paid INR 15,000 today.");
r = await call(`/api/orders?businessId=${asha.id}`, { token: asha.token });
ok(r.status === 200 && r.data.summary.today.paise === 125000 && r.data.recent.some((o) => o.channel === "Razorpay" && o.ref === "pay_MAILTEST12345"), "a Razorpay receipt email is counted in earnings (a payout email isn't)", r.data.summary?.today);
ok(r.data.toCheck.length === 1 && r.data.toCheck[0].amountPaise === 1500000, "a payment email from an unknown sender waits for the owner to confirm", r.data.toCheck);
r = await call("/api/orders/update", { token: asha.token, body: { businessId: asha.id, id: r.data.toCheck[0].id, action: "confirm" } });
r = await call(`/api/orders?businessId=${asha.id}`, { token: asha.token });
ok(r.data.summary.today.paise === 1625000 && r.data.toCheck.length === 0, "once confirmed it counts");

console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
