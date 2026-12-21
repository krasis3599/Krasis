// End-to-end check of terms acceptance, plans (features per brand), staff accounts and the
// owner's device limit — against a running server and a THROWAWAY Supabase. It wipes the
// database it runs against, so never point it at the live project.
//
//   API=… SUPABASE_URL=… SUPABASE_ANON_KEY=… SUPABASE_SERVICE_ROLE_KEY=… ADMIN_SETUP_CODE=… node scripts/e2e-team.mjs
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const E = process.env;
for (const k of ["API", "SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "ADMIN_SETUP_CODE"]) if (!E[k]) throw new Error(`set ${k}`);
if (/supabase\.co/.test(E.SUPABASE_URL)) throw new Error("refusing to run against a hosted Supabase project");

const LEGAL = "2026-12-21";
const LIMIT = 9;
let failed = 0;
const ok = (cond, what, extra) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${what}${!cond && extra !== undefined ? `  → ${JSON.stringify(extra).slice(0, 300)}` : ""}`);
  if (!cond) failed++;
};
const call = async (path, { token, body, ua } = {}) => {
  const r = await fetch(`${E.API}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }), ...(ua ? { "user-agent": ua } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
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
const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";

// 0. Clean slate.
const { data: users } = await svc.auth.admin.listUsers({ perPage: 1000 });
for (const u of users.users) await svc.auth.admin.deleteUser(u.id);
await svc.from("businesses").delete().not("id", "is", null);
await svc.from("sign_in_attempts").delete().neq("username", "");
await svc.from("rate_limits").delete().neq("key", "");
await svc.from("audit_log").delete().not("id", "is", null);
await svc.from("legal_versions").update({ version: LEGAL }).in("doc", ["terms", "privacy"]);

// 1. Admin with two-step.
const adminPw = pw();
let r = await call("/api/admin/setup", { body: { code: E.ADMIN_SETUP_CODE, username: "krasis", password: adminPw, brand: "Krasis" } });
ok(r.status === 201, "admin set up");
r = await call("/api/auth/sign-in", { body: { username: "krasis", password: adminPw } });
const adminSb = await as(r.data.session);
const enr = await adminSb.auth.mfa.enroll({ factorType: "totp", friendlyName: "admin" });
await adminSb.auth.mfa.challengeAndVerify({ factorId: enr.data.id, code: totp(enr.data.totp.secret) });
const admin = (await adminSb.auth.getSession()).data.session.access_token;

/* ── Terms ─────────────────────────────────────────────────────────────────────── */
const oneTime = pw();
r = await call("/api/admin/accounts", { token: admin, body: { username: "maya", password: oneTime, newBusiness: { name: "Maya Florals" }, activate: true, features: ["email"] } });
ok(r.status === 201, "admin creates a Starter brand (email only)", r);
const maya = { id: r.data.businessId, userId: r.data.userId };
r = await call("/api/auth/sign-in", { body: { username: "maya", password: oneTime }, ua: MAC });
let tok = r.data.session?.access_token;
r = await call("/api/auth/me", { token: tok });
ok(r.status === 200 && r.data.legal?.accepted === false && r.data.legal.versions.terms === LEGAL, "first sign-in: terms not accepted yet", r.data.legal);
r = await call("/api/auth/password", { token: tok, body: { next: pw() } });
ok(r.status === 403 && r.data.error === "needs_terms", "can't set a password before accepting the terms", r);
r = await call("/api/auth/accept", { token: tok, body: { terms: "2020-01-01", privacy: LEGAL } });
ok(r.status === 409, "accepting an old version is refused");
r = await call("/api/auth/accept", { token: tok, body: { terms: LEGAL, privacy: LEGAL } });
ok(r.status === 200, "accepts the current terms and privacy policy");
const { data: acc } = await svc.from("legal_acceptances").select("doc, version, accepted_at").eq("user_id", maya.userId);
ok(acc?.length === 2 && acc.every((a) => a.version === LEGAL && a.accepted_at), "acceptance recorded with version and time", acc);
maya.password = pw();
r = await call("/api/auth/password", { token: tok, body: { next: maya.password } });
ok(r.status === 200, "then sets own password", r);
maya.session = r.data.session;
maya.token = r.data.session.access_token;
let sb = await as(maya.session);
let q = await sb.from("businesses").select("id");
ok(q.data?.length === 1, "owner reads their brand");

// A new version of the terms: everyone must accept again before seeing data.
await svc.from("legal_versions").update({ version: "2027-01-01" }).eq("doc", "terms");
q = await sb.from("businesses").select("id");
ok(q.data?.length === 0, "after a terms update the database shows nothing until accepted");
r = await call("/api/contacts", { token: maya.token, body: { businessId: maya.id, name: "Test", email: "t@example.com" } });
ok(r.status === 403 && r.data.error === "needs_terms", "and the API asks for the new terms", r);
r = await call("/api/auth/me", { token: maya.token });
ok(r.data.legal?.accepted === false && r.data.legal.versions.terms === "2027-01-01", "app is told which new version to show");
r = await call("/api/auth/accept", { token: maya.token, body: { terms: "2027-01-01", privacy: LEGAL } });
q = await sb.from("businesses").select("id");
ok(r.status === 200 && q.data?.length === 1, "accepting the new version opens it again");
await svc.from("legal_versions").update({ version: LEGAL }).eq("doc", "terms");
await call("/api/auth/accept", { token: maya.token, body: { terms: LEGAL, privacy: LEGAL } });

/* ── Plans ─────────────────────────────────────────────────────────────────────── */
r = await call("/api/automations", { token: maya.token, body: { businessId: maya.id, name: "Hi", trigger: "new_contact", channel: "email", subject: "Hi", body: "Hello {name}" } });
ok(r.status === 403, "Starter plan: automations locked on the server", r);
r = await call("/api/messages/send", { token: maya.token, body: { businessId: maya.id, requestId: randomUUID(), channel: "whatsapp", to: { phone: "+919822000001" }, body: "hi" } });
ok(r.status === 403 && r.data.error === "not_in_plan", "Starter plan: WhatsApp send locked", r);
r = await call("/api/team/invite", { token: maya.token, body: { businessId: maya.id } });
ok(r.status === 403 && r.data.error === "not_in_plan", "Starter plan: staff accounts locked", r);
await svc.from("automations").insert({ business_id: maya.id, name: "Sneaky", trigger: "new_contact", channel: "email", body: "x" });
q = await sb.from("automations").select("id");
ok(q.data?.length === 0, "Starter plan: database hides automations too");
r = await call("/api/admin/brands", { token: admin, body: { id: maya.id, name: "Maya Florals", features: ["email", "team"] } });
ok(r.status === 200, "admin adds staff accounts to the plan", r);

/* ── Team ──────────────────────────────────────────────────────────────────────── */
r = await call("/api/team/invite", { token: maya.token, body: { businessId: maya.id, access: { inbox: "view", customers: "edit", automations: "edit", settings: "none" }, hours: 24, note: "Front desk" } });
ok(r.status === 201 && /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/.test(r.data.code), "owner makes a staff invite code", r.data);
ok(r.data.access?.automations === "none", "access the plan doesn't include is dropped", r.data.access);
const code = r.data.code;
const { data: inv } = await svc.from("staff_invites").select("code_hash").limit(5);
ok(inv.every((i) => !i.code_hash.includes(code.replace(/-/g, "")) && i.code_hash.length === 64), "only a hash of the code is stored");

const staffPw = pw();
const join = (c, username, password = staffPw, extra = {}) => call("/api/team/join", { body: { code: c, username, displayName: "Ravi", password, terms: LEGAL, privacy: LEGAL, ...extra }, ua: PHONE });
r = await join("AAAA-BBBB-CCCC-DDDD", "ravi");
ok(r.status === 404, "a made-up code is refused");
r = await join(code, "ravi", "short");
ok(r.status === 422, "a weak password is refused…");
r = await join(code, "ravi", staffPw, { terms: "2000-01-01" });
ok(r.status === 409, "…and so are old terms");
r = await join(code, "maya");
ok(r.status === 409 && r.data.error === "taken", "a taken username is refused");
r = await join(code, "ravi");
ok(r.status === 201 && r.data.session?.access_token, "staff member joins with the code (code still worked after the failed tries)", r);
const ravi = { session: r.data.session, token: r.data.session?.access_token };
r = await join(code, "ravi2");
ok(r.status === 404, "the code works only once");

r = await call("/api/auth/me", { token: ravi.token });
ok(r.data.role === "staff" && r.data.access?.inbox === "view" && r.data.legal?.accepted === true && r.data.deviceLimit === null, "staff: role, access, terms accepted, no device limit", r.data);
const staffId = (await svc.from("accounts").select("user_id").eq("username", "ravi").single()).data.user_id;

// What staff can and can't do.
const conv = await svc.from("contacts").insert({ business_id: maya.id, name: "Kiran", email: "kiran@example.com" }).select("id").single();
const c1 = await svc.from("conversations").insert({ business_id: maya.id, contact_id: conv.data.id, channel: "email" }).select("id").single();
r = await call("/api/messages/send", { token: ravi.token, body: { businessId: maya.id, requestId: randomUUID(), channel: "email", conversationId: c1.data.id, body: "hello" } });
ok(r.status === 403 && r.data.error === "view_only", "inbox view-only staff can't send", r);
r = await call("/api/messages/read", { token: ravi.token, body: { businessId: maya.id, conversationId: c1.data.id } });
ok(r.status === 200, "but can open conversations", r);
r = await call("/api/contacts", { token: ravi.token, body: { businessId: maya.id, name: "Neha", email: "neha@example.com" } });
ok(r.status === 201 || r.status === 200, "customers-edit staff can add a customer", r);
r = await call("/api/team", { token: ravi.token });
r = await call(`/api/team?businessId=${maya.id}`, { token: ravi.token });
ok(r.status === 403 && r.data.error === "owner_only", "staff can't see or manage the team", r);
r = await call("/api/channels", { token: ravi.token, body: { businessId: maya.id, kind: "email" } });
ok(r.status === 403, "staff can't change channels");
const rsb = await as(ravi.session);
q = await rsb.from("conversations").select("id");
ok(q.data?.length === 1, "database: staff with inbox access read conversations");
q = await rsb.from("audit_log").select("id");
ok(q.data?.length === 0, "database: staff can't read the activity log");
q = await rsb.from("members").select("user_id");
ok(q.data?.length === 1, "database: staff see only their own membership");
q = await sb.from("members").select("user_id");
ok(q.data?.length === 2, "database: the owner sees the whole team");

r = await call("/api/team/update", { token: maya.token, body: { action: "access", businessId: maya.id, userId: staffId, access: { inbox: "none", customers: "view" } } });
q = await rsb.from("conversations").select("id");
ok(r.status === 200 && q.data?.length === 0, "owner takes inbox away: staff's database reads stop at once");
q = await rsb.from("contacts").select("id");
ok(q.data?.length >= 1, "…while customers (view) still work");
r = await call(`/api/team?businessId=${maya.id}`, { token: maya.token });
ok(r.status === 200 && r.data.staff?.[0]?.username === "ravi" && r.data.staff[0].devices >= 1 && r.data.invites?.[0]?.state === "used", "owner's team list shows staff, devices and the used invite", r.data);

r = await call("/api/team/update", { token: maya.token, body: { action: "pause", businessId: maya.id, userId: staffId } });
ok(r.status === 200, "owner pauses the staff member");
r = await call("/api/auth/sign-in", { body: { username: "ravi", password: staffPw } });
ok(r.status === 403 && r.data.error === "suspended", "paused staff are told their access is paused", r);
q = await rsb.from("contacts").select("id");
ok((q.data ?? []).length === 0, "paused staff's old session reads nothing");
r = await call("/api/team/update", { token: maya.token, body: { action: "resume", businessId: maya.id, userId: staffId } });
r = await call("/api/auth/sign-in", { body: { username: "ravi", password: staffPw }, ua: PHONE });
ok(r.status === 200, "resumed staff sign in again");
ravi.token = r.data.session?.access_token;

// Invites can be revoked and expire.
r = await call("/api/team/invite", { token: maya.token, body: { businessId: maya.id } });
const revokeMe = r.data;
await call("/api/team/invite/revoke", { token: maya.token, body: { businessId: maya.id, id: revokeMe.id } });
r = await join(revokeMe.code, "late1");
ok(r.status === 404, "a revoked code doesn't work");
r = await call("/api/team/invite", { token: maya.token, body: { businessId: maya.id } });
await svc.from("staff_invites").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("id", r.data.id);
const expired = r.data.code;
r = await join(expired, "late2");
ok(r.status === 404, "an expired code doesn't work");

// Staff have no device limit.
await svc.from("rate_limits").delete().neq("key", "");
let staffOk = 0;
for (let i = 0; i < LIMIT + 3; i++) if ((await call("/api/auth/sign-in", { body: { username: "ravi", password: staffPw } })).status === 200) staffOk++;
ok(staffOk === LIMIT + 3, `staff can sign in on more than ${LIMIT} devices`);

// Admin sees and controls staff.
r = await call("/api/admin/overview", { token: admin });
const st = r.data.accounts?.find((a) => a.username === "ravi");
ok(st?.role === "staff" && st.access?.customers === "view" && (r.data.devices?.[st.user_id]?.length ?? 0) >= LIMIT, "admin sees the staff account, its access and its devices", st);
r = await call("/api/admin/accounts/update", { token: admin, body: { action: "pause", userId: staffId } });
const p1 = await call("/api/auth/sign-in", { body: { username: "ravi", password: staffPw } });
await call("/api/admin/accounts/update", { token: admin, body: { action: "resume", userId: staffId } });
ok(r.status === 200 && p1.status === 403, "admin can pause and resume staff");
r = await call("/api/admin/accounts/update", { token: admin, body: { action: "access", userId: staffId, access: { inbox: "edit", customers: "edit" } } });
const { data: mrow } = await svc.from("members").select("access").eq("user_id", staffId).single();
ok(r.status === 200 && mrow.access.inbox === "edit", "admin can change staff access");
const newPw = pw();
r = await call("/api/admin/accounts/update", { token: admin, body: { action: "reset_password", userId: staffId, password: newPw } });
const s2 = await call("/api/auth/sign-in", { body: { username: "ravi", password: newPw } });
ok(r.status === 200 && s2.status === 200 && s2.data.mustChangePassword === true, "admin resets a staff password to a new one-time password");

/* ── Owner's device limit ──────────────────────────────────────────────────────── */
await svc.from("rate_limits").delete().neq("key", "");
await svc.rpc("revoke_sessions", { p_user: maya.userId });
const sessions = [];
for (let i = 0; i < LIMIT; i++) {
  r = await call("/api/auth/sign-in", { body: { username: "maya", password: maya.password }, ua: i % 2 ? PHONE : MAC });
  if (r.status === 200) sessions.push(r.data.session);
}
ok(sessions.length === LIMIT, `owner signs in on ${LIMIT} devices`);
r = await call("/api/auth/sign-in", { body: { username: "maya", password: maya.password } });
ok(r.status === 409 && r.data.error === "device_limit" && /9 devices/.test(r.data.message), `device ${LIMIT + 1} is refused with a clear message`, r.data);
const { count: sc } = await svc.rpc("list_sessions", { p_user: maya.userId }, { count: "exact" });
const listed = await svc.rpc("list_sessions", { p_user: maya.userId });
ok(listed.data?.length === LIMIT, "the refused device didn't leave a session behind", listed.data?.length ?? sc);
r = await call("/api/auth/devices", { token: sessions[0].access_token });
ok(r.status === 200 && r.data.devices?.length === LIMIT && r.data.limit === LIMIT && r.data.devices.filter((d) => d.current).length === 1, "owner sees their devices (this one marked)", r.data);
ok(r.data.devices?.some((d) => d.device === "Safari on iPhone") && r.data.devices.some((d) => d.device === "Chrome on Mac"), "devices have friendly names", r.data.devices?.map((d) => d.device));
const victim = r.data.devices.find((d) => !d.current);
r = await call("/api/auth/devices/remove", { token: sessions[0].access_token, body: { id: victim.id } });
ok(r.status === 200, "owner removes one device");
const victimSession = sessions.find((s) => JSON.parse(Buffer.from(s.access_token.split(".")[1], "base64url")).session_id === victim.id);
const vsb = await as(victimSession);
q = await vsb.from("businesses").select("id");
ok((q.data ?? []).length === 0, "the removed device reads nothing right away (even with an unexpired token)");
r = await call("/api/auth/sign-in", { body: { username: "maya", password: maya.password } });
ok(r.status === 200, "a slot is free again");
r = await call("/api/admin/overview", { token: admin });
const dev = r.data.devices?.[maya.userId]?.[0];
r = await call("/api/admin/accounts/update", { token: admin, body: { action: "remove_device", userId: maya.userId, sessionId: dev.id } });
const after = await svc.rpc("list_sessions", { p_user: maya.userId });
ok(r.status === 200 && after.data.length === LIMIT - 1, "admin removes a device from the dashboard");
r = await call("/api/admin/overview", { token: admin });
const hist = r.data.log?.filter((l) => l.user_id === maya.userId && l.action === "signed_in");
ok(hist?.length >= LIMIT && hist[0].detail?.device, "admin sees the owner's sign-in history with devices");

// Owner removes the staff member. (This test signs in far more than a person would from one
// address, so clear the per-address limit first.)
await svc.from("rate_limits").delete().neq("key", "");
const own = (await call("/api/auth/sign-in", { body: { username: "maya", password: maya.password } })).data.session;
r = await call("/api/team/update", { token: own?.access_token ?? sessions[1].access_token, body: { action: "remove", businessId: maya.id, userId: staffId } });
const gone = await call("/api/auth/sign-in", { body: { username: "ravi", password: newPw } });
ok(r.status === 200 && gone.status === 401, "owner removes staff: they can't sign in", { r, gone });

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
