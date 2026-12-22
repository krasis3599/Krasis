// End-to-end check of invite-only sign-in and the admin API, against a running server and a
// THROWAWAY Supabase (e.g. `supabase start` locally). It creates and deletes accounts, so
// never point it at the live project.
//
//   API=http://localhost:3312 SUPABASE_URL=… SUPABASE_ANON_KEY=… ADMIN_SETUP_CODE=… node scripts/e2e-auth.mjs
import { createHmac, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const { API, SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_SETUP_CODE } = process.env;
if (!API || !SUPABASE_URL || !SUPABASE_ANON_KEY || !ADMIN_SETUP_CODE) throw new Error("set API, SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_SETUP_CODE");
if (/supabase\.co/.test(SUPABASE_URL)) throw new Error("refusing to run against a hosted Supabase project");

let failed = 0;
const ok = (cond, what) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${what}`);
  if (!cond) failed++;
};
const call = async (path, { token, body, method } = {}) => {
  const r = await fetch(`${API}${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const out = { status: r.status, data: await r.json().catch(() => ({})) };
  // These checks aren't about the terms: accept them as soon as a session appears
  // (e2e-team.mjs tests the acceptance gate itself).
  const tok = out.data?.session?.access_token;
  if (tok && (path === "/api/auth/sign-in" || path === "/api/auth/password"))
    await fetch(`${API}/api/auth/accept`, { method: "POST", headers: { authorization: `Bearer ${tok}`, "content-type": "application/json" }, body: JSON.stringify({ terms: LEGAL, privacy: LEGAL }) });
  return out;
};
const LEGAL = "2026-12-21";
const totp = (secret, t = Date.now()) => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of secret.replace(/=+$/, "")) bits += alphabet.indexOf(c).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const ctr = Buffer.alloc(8);
  ctr.writeBigUInt64BE(BigInt(Math.floor(t / 30000)));
  const h = createHmac("sha1", key).update(ctr).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
};
const sb = () => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const pw = () => `Tide-${randomBytes(9).toString("base64url")}-lamp`;

// 1. First admin
const adminPw = pw();
let r = await call("/api/admin/setup", { body: { code: "wrong-code-wrong-code-wrong", username: "krasis-admin", password: adminPw } });
ok(r.status === 403, "setup refuses a wrong code");
r = await call("/api/admin/setup", { body: { code: ADMIN_SETUP_CODE, username: "krasis-admin", password: "password12345" } });
ok(r.status === 422, "setup refuses a weak password");
r = await call("/api/admin/setup", { body: { code: ADMIN_SETUP_CODE, username: "krasis-admin", password: adminPw } });
ok(r.status === 201, "setup creates the first admin");
r = await call("/api/admin/setup", { body: { code: ADMIN_SETUP_CODE, username: "second-admin", password: pw() } });
ok(r.status === 409, "setup can't run again");

// 2. Admin signs in, but must pass two-step verification before any admin action
r = await call("/api/auth/sign-in", { body: { username: "krasis-admin", password: adminPw } });
ok(r.status === 200 && r.data.isAdmin && !r.data.mustChangePassword, "admin signs in");
const admin = sb();
await admin.auth.setSession(r.data.session);
let token = r.data.session.access_token;
r = await call("/api/admin/overview", { token });
ok(r.status === 403 && r.data.error === "needs_2fa", "admin API needs two-step verification");
const enr = await admin.auth.mfa.enroll({ factorType: "totp", friendlyName: "test" });
ok(!enr.error, "authenticator app enrolment starts");
const v = await admin.auth.mfa.challengeAndVerify({ factorId: enr.data.id, code: totp(enr.data.totp.secret) });
ok(!v.error, "authenticator code accepted");
token = (await admin.auth.getSession()).data.session.access_token;
r = await call("/api/admin/overview", { token });
ok(r.status === 200 && Array.isArray(r.data.accounts), "admin overview opens after two-step");
ok(r.data.checks?.signupsOff === true, "Supabase sign-ups are off");

// 3. Register a client (not yet active)
const oneTime = pw();
r = await call("/api/admin/accounts", { token, body: { username: "meher", password: oneTime, newBusiness: { name: "Meher Interiors", city: "Pune" }, displayName: "Meher" } });
ok(r.status === 201, "admin registers a client with a new brand");
const clientId = r.data.userId;
r = await call("/api/admin/accounts", { token, body: { username: "meher", password: pw(), businessId: r.data.businessId } });
ok(r.status === 409, "duplicate username refused");
r = await call("/api/auth/sign-in", { body: { username: "meher", password: oneTime } });
ok(r.status === 401, "inactive account can't sign in (same answer as a wrong password)");
r = await call("/api/admin/accounts/update", { token, body: { action: "activate", userId: clientId } });
ok(r.status === 200, "admin activates the account");

// 4. First sign-in: one-time password works, but nothing opens until a new password is set
r = await call("/api/auth/sign-in", { body: { username: "Meher ", password: oneTime } });
ok(r.status === 200 && r.data.mustChangePassword === true && !r.data.isAdmin, "client signs in with the one-time password (username trimmed, any case)");
let ctok = r.data.session.access_token;
const client = sb();
await client.auth.setSession(r.data.session);
r = await call("/api/me", { token: ctok });
ok(r.status === 403 && r.data.error === "set_password", "server API blocked until the password is changed");
let rows = await client.from("businesses").select("id");
ok(!rows.error && rows.data.length === 0, "database shows nothing until the password is changed");
r = await call("/api/auth/password", { token: ctok, body: { next: "meher-interiors-2027" } });
ok(r.status === 422, "new password containing the username is refused");
r = await call("/api/auth/password", { token: ctok, body: { next: "short" } });
ok(r.status === 422, "short password refused");
const own = pw();
r = await call("/api/auth/password", { token: ctok, body: { next: own } });
ok(r.status === 200 && r.data.session, "client sets their own password");
r = await call("/api/me", { token: ctok });
ok(r.status === 401, "the session from the one-time password is ended");
await client.auth.setSession(r.data?.session ?? (await call("/api/auth/sign-in", { body: { username: "meher", password: own } })).data.session);
ctok = (await client.auth.getSession()).data.session.access_token;
r = await call("/api/me", { token: ctok });
ok(r.status === 200 && r.data.businesses?.[0]?.name === "Meher Interiors", "client sees their own brand");
rows = await client.from("businesses").select("name");
ok(rows.data?.length === 1 && rows.data[0].name === "Meher Interiors", "database shows only the client's brand");
r = await call("/api/auth/sign-in", { body: { username: "meher", password: oneTime } });
ok(r.status === 401, "the one-time password no longer works");
r = await call("/api/admin/overview", { token: ctok });
ok(r.status === 403, "a client can't open the admin API");
r = await call("/api/auth/password", { token: ctok, body: { next: pw() } });
ok(r.status === 422 && r.data.error === "need_current", "changing again needs the current password");

// 5. No way round the server
const su = await sb().auth.signUp({ email: `x${Date.now()}@example.com`, password: pw() });
ok(Boolean(su.error), "Supabase sign-up is refused");
const direct = await sb().auth.signInWithPassword({ email: "meher@accounts.invalid", password: own });
ok(Boolean(direct.error), "guessing the hidden sign-in address directly fails");
r = await call("/api/me", { body: { name: "Sneaky Cafe" }, token: ctok });
ok(r.status === 403, "clients can't create brands");

// 6. Lockout
for (let i = 0; i < 5; i++) r = await call("/api/auth/sign-in", { body: { username: "meher", password: `wrong-${i}-password` } });
ok(r.status === 429 && r.data.error === "locked", "5 wrong passwords lock the username");
r = await call("/api/auth/sign-in", { body: { username: "meher", password: own } });
ok(r.status === 429, "even the right password waits out the lock");
for (let i = 0; i < 5; i++) r = await call("/api/auth/sign-in", { body: { username: "nobody-here", password: `wrong-${i}-password` } });
ok(r.status === 429, "unknown usernames lock the same way (doesn't reveal which exist)");
r = await call("/api/admin/accounts/update", { token, body: { action: "unlock", userId: clientId } });
r = await call("/api/auth/sign-in", { body: { username: "meher", password: own } });
ok(r.status === 200, "admin unlock lets the client back in");

// 7. Disable, reset, delete
r = await call("/api/admin/accounts/update", { token, body: { action: "disable", userId: clientId } });
ok(r.status === 200, "admin disables the account");
r = await call("/api/me", { token: ctok });
ok(r.status === 401 || r.status === 403, "a disabled account's session stops working");
rows = await client.from("businesses").select("name");
ok((rows.data?.length ?? 0) === 0, "a disabled account sees no data");
r = await call("/api/auth/sign-in", { body: { username: "meher", password: own } });
ok(r.status === 401, "a disabled account can't sign in");
const reset = pw();
r = await call("/api/admin/accounts/update", { token, body: { action: "activate", userId: clientId } });
r = await call("/api/admin/accounts/update", { token, body: { action: "reset_password", userId: clientId, password: reset } });
ok(r.status === 200, "admin sets a new one-time password");
r = await call("/api/auth/sign-in", { body: { username: "meher", password: reset } });
ok(r.status === 200 && r.data.mustChangePassword, "after a reset the client must choose a new password again");
r = await call("/api/admin/accounts/update", { token, body: { action: "edit", userId: clientId, displayName: "Meher S.", username: "meher-interiors" } });
ok(r.status === 200, "admin edits name and username");
r = await call("/api/auth/sign-in", { body: { username: "meher-interiors", password: reset } });
ok(r.status === 200, "the renamed username signs in");
r = await call("/api/admin/accounts/update", { token, body: { action: "delete", userId: clientId, confirm: "nope" } });
ok(r.status === 422, "delete needs the username typed");
r = await call("/api/admin/accounts/update", { token, body: { action: "delete", userId: clientId, confirm: "meher-interiors" } });
ok(r.status === 200, "admin deletes the account");
r = await call("/api/admin/accounts/update", { token, body: { action: "disable", userId: (await admin.auth.getUser()).data.user.id } });
ok(r.status === 422 || r.status === 403, "admin can't switch off their own account");

// 8. A second admin (e.g. a partner): added by the main admin, own password and own authenticator
const mainId = (await admin.auth.getUser()).data.user.id;
r = await call("/api/admin/admins", { token, body: { username: "partner-admin", password: "password12345" } });
ok(r.status === 422, "a second admin needs a strong one-time password");
const partnerOneTime = pw();
r = await call("/api/admin/admins", { token, body: { username: "partner-admin", password: partnerOneTime, displayName: "Partner" } });
ok(r.status === 201, "the main admin adds a second admin");
const partnerId = r.data.userId;
r = await call("/api/admin/admins", { token, body: { username: "partner-admin", password: pw() } });
ok(r.status === 409, "that admin username can't be used twice");
r = await call("/api/auth/sign-in", { body: { username: "partner-admin", password: partnerOneTime } });
ok(r.status === 200 && r.data.isAdmin && r.data.mustChangePassword, "the new admin signs in and must choose their own password");
const partner = sb();
await partner.auth.setSession(r.data.session);
let ptok = r.data.session.access_token;
r = await call("/api/admin/overview", { token: ptok });
ok(r.status === 403, "the new admin can't use the panel before setting a password");
const partnerPw = pw();
r = await call("/api/auth/password", { token: ptok, body: { next: partnerPw } });
ok(r.status === 200, "the new admin sets their own password");
r = await call("/api/auth/sign-in", { body: { username: "partner-admin", password: partnerPw } });
await partner.auth.setSession(r.data.session);
ptok = r.data.session.access_token;
r = await call("/api/admin/overview", { token: ptok });
ok(r.status === 403 && r.data.error === "needs_2fa", "the new admin needs their own authenticator app");
const penr = await partner.auth.mfa.enroll({ factorType: "totp", friendlyName: "partner" });
const pv = await partner.auth.mfa.challengeAndVerify({ factorId: penr.data.id, code: totp(penr.data.totp.secret) });
ok(!pv.error, "the new admin links their own authenticator app");
ptok = (await partner.auth.getSession()).data.session.access_token;
r = await call("/api/admin/overview", { token: ptok });
ok(r.status === 200 && r.data.mainAdminId === mainId, "the new admin opens the panel; the main admin is marked");
r = await call("/api/admin/admins", { token: ptok, body: { username: "third-admin", password: pw() } });
ok(r.status === 403, "only the main admin can add admins");
r = await call("/api/admin/accounts/update", { token: ptok, body: { action: "disable", userId: mainId } });
ok(r.status === 403, "a second admin can't switch off the main admin");
r = await call("/api/admin/accounts/update", { token: ptok, body: { action: "reset_2fa", userId: mainId } });
ok(r.status === 403, "a second admin can't reset the main admin's authenticator");
r = await call("/api/admin/accounts/update", { token, body: { action: "disable", userId: partnerId } });
ok(r.status === 200, "the main admin can switch the second admin off");
r = await call("/api/admin/overview", { token: ptok });
ok(r.status === 401 || r.status === 403, "a switched-off admin is locked out at once");
r = await call("/api/admin/accounts/update", { token, body: { action: "delete", userId: partnerId, confirm: "partner-admin" } });
ok(r.status === 200, "the main admin can remove the second admin");

// 9. Earnings: orders from the website, Shopify, Razorpay and by hand; only the owner sees them
const ashaOne = pw();
r = await call("/api/admin/accounts", { token, body: { username: "asha", password: ashaOne, newBusiness: { name: "Asha Bakes", city: "Pune" } } });
const ashaId = r.data.userId, ashaBiz = r.data.businessId;
await call("/api/admin/accounts/update", { token, body: { action: "activate", userId: ashaId } });
r = await call("/api/auth/sign-in", { body: { username: "asha", password: ashaOne } });
r = await call("/api/auth/password", { token: r.data.session.access_token, body: { next: pw() } });
const atok = r.data.session.access_token;
r = await call(`/api/orders?businessId=${ashaBiz}`, { token: atok });
ok(r.status === 200 && r.data.summary.month.paise === 0 && r.data.summary.days.length === 30, "owner opens an empty earnings dashboard");
r = await call(`/api/orders?businessId=${ashaBiz}`, { token });
ok(r.status === 403, "someone outside the brand (even an admin) can't read its earnings");
r = await call("/api/orders/hooks", { token: atok, body: { businessId: ashaBiz, action: "website" } });
ok(r.status === 201 && r.data.token?.startsWith("k1o_") && r.data.url.includes("/api/orders/hook?h="), "owner connects their website and gets a link and token");
const site = { url: r.data.url.replace(/^https?:\/\/[^/]+/, API), token: r.data.token };
const post = (url, raw, headers) => fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: raw }).then(async (x) => ({ status: x.status, data: await x.json().catch(() => ({})) }));
r = await post(site.url, JSON.stringify({ id: "W-1", amount: 1250.5, customer: { name: "Riya" }, summary: "2× sourdough" }), { authorization: `Bearer ${site.token}` });
ok(r.status === 200 && r.data.result === "added", "website order with the token is counted");
r = await post(site.url, JSON.stringify({ id: "W-1", amount: 1250.5 }), { authorization: `Bearer ${site.token}` });
ok(r.data.result === "same", "the same website order sent twice is counted once");
r = await post(site.url, JSON.stringify({ id: "W-2", amount: 99 }), { authorization: "Bearer k1o_wrongwrongwrongwrongwrongwrong" });
ok(r.status === 401, "website order with a wrong token is refused");
r = await post(site.url, JSON.stringify({ id: "W-3" }), { authorization: `Bearer ${site.token}` });
ok(r.status === 422, "website order without an amount is refused");
const shopSecret = `shpss_${randomBytes(12).toString("hex")}`;
r = await call("/api/orders/hooks", { token: atok, body: { businessId: ashaBiz, action: "shopify", secret: shopSecret } });
ok(r.status === 201 && r.data.token === null, "owner connects Shopify with its signing secret");
const shopUrl = r.data.url.replace(/^https?:\/\/[^/]+/, API);
const shopOrder = JSON.stringify({ id: 5524001, name: "#1042", total_price: "1899.00", currency: "INR", financial_status: "paid", customer: { first_name: "Kabir", last_name: "Mehta" }, line_items: [{ title: "Cake", quantity: 1 }], created_at: new Date().toISOString() });
r = await post(shopUrl, shopOrder, { "x-shopify-topic": "orders/create", "x-shopify-hmac-sha256": createHmac("sha256", shopSecret).update(shopOrder).digest("base64") });
ok(r.status === 200, "signed Shopify order is accepted");
r = await post(shopUrl, shopOrder.replace("1899.00", "18990.00"), { "x-shopify-topic": "orders/create", "x-shopify-hmac-sha256": createHmac("sha256", shopSecret).update(shopOrder).digest("base64") });
ok(r.status === 401, "a Shopify order changed after signing is refused");
const rzpSecret = `rzp_${randomBytes(12).toString("hex")}`;
r = await call("/api/orders/hooks", { token: atok, body: { businessId: ashaBiz, action: "razorpay", secret: rzpSecret } });
const rzpUrl = r.data.url.replace(/^https?:\/\/[^/]+/, API);
const cap = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_TEST12345678", amount: 50000, currency: "INR", email: "a@b.in", created_at: Math.floor(Date.now() / 1000) } } } });
r = await post(rzpUrl, cap, { "x-razorpay-signature": createHmac("sha256", rzpSecret).update(cap).digest("hex") });
ok(r.status === 200, "signed Razorpay payment is accepted");
r = await post(rzpUrl, cap, { "x-razorpay-signature": "0".repeat(64) });
ok(r.status === 401, "Razorpay payment with a bad signature is refused");
r = await call("/api/orders/add", { token: atok, body: { businessId: ashaBiz, amount: 400, channel: "Counter", customer: "Walk-in" } });
ok(r.status === 201, "owner adds a counter sale by hand");
r = await call(`/api/orders?businessId=${ashaBiz}`, { token: atok });
ok(r.data.summary.today.paise === 125050 + 189900 + 50000 + 40000 && r.data.summary.today.orders === 4, "today's earnings add up from all four sources");
ok(r.data.summary.channels.length === 4 && r.data.recent.some((o) => o.ref === "#1042" && o.customer === "Kabir Mehta"), "earnings split by channel; Shopify shows the order number and customer");
ok(r.data.hooks.length === 3 && !JSON.stringify(r.data).includes(shopSecret) && !JSON.stringify(r.data).includes(site.token), "connections listed without any secret or token");
const refund = JSON.stringify({ event: "refund.processed", payload: { refund: { entity: { payment_id: "pay_TEST12345678" } } } });
await post(rzpUrl, refund, { "x-razorpay-signature": createHmac("sha256", rzpSecret).update(refund).digest("hex") });
r = await call(`/api/orders?businessId=${ashaBiz}`, { token: atok });
ok(r.data.summary.today.paise === 125050 + 189900 + 40000, "a Razorpay refund takes the payment out of earnings");
const manual = r.data.recent.find((o) => o.source === "manual"), web = r.data.recent.find((o) => o.source === "website");
r = await call("/api/orders/update", { token: atok, body: { businessId: ashaBiz, id: web.id, action: "remove" } });
ok(r.status === 409, "orders from the website can't be deleted, only marked");
r = await call("/api/orders/update", { token: atok, body: { businessId: ashaBiz, id: manual.id, action: "remove" } });
ok(r.status === 200, "owner removes an order they added");
r = await call("/api/orders/hooks", { token: atok, body: { businessId: ashaBiz, action: "remove", kind: "website" } });
r = await post(site.url, JSON.stringify({ id: "W-9", amount: 10 }), { authorization: `Bearer ${site.token}` });
ok(r.status === 404, "after disconnecting, the old website link stops working");
r = await call("/api/admin/brands", { token, body: { id: ashaBiz, name: "Asha Bakes", features: ["email"] } });
r = await call(`/api/orders?businessId=${ashaBiz}`, { token: atok });
ok(r.status === 403 && r.data.error === "not_in_plan", "without Earnings in the plan the dashboard is closed");

// 10. Support tickets: a client raises one, Krasis accepts and replies; owners see the brand's, staff their own
r = await call("/api/admin/brands", { token, body: { id: ashaBiz, name: "Asha Bakes", features: ["email", "earnings"] } });
r = await call("/api/support", { token: atok, body: { businessId: ashaBiz, subject: "", body: "x" } });
ok(r.status === 422, "a ticket needs a subject");
r = await call("/api/support", { token: atok, body: { businessId: ashaBiz, subject: "WhatsApp not sending", body: "Messages stay grey since this morning." } });
ok(r.status === 201 && r.data.id, "owner raises a support ticket");
const ownerTicket = r.data.id;
const staffOne = pw();
r = await call("/api/admin/accounts", { token, body: { username: "asha-staff", password: staffOne, businessId: ashaBiz, role: "staff", activate: true } });
ok(r.status === 201, "admin adds a staff member to the brand");
r = await call("/api/auth/sign-in", { body: { username: "asha-staff", password: staffOne } });
r = await call("/api/auth/password", { token: r.data.session.access_token, body: { next: pw() } });
const stok = r.data.session.access_token;
r = await call("/api/support", { token: stok, body: { businessId: ashaBiz, subject: "How do I add a customer?", body: "Where is the button?" } });
ok(r.status === 201, "staff raise their own ticket");
const staffTicket = r.data.id;
r = await call(`/api/support?businessId=${ashaBiz}`, { token: stok });
ok(r.status === 200 && r.data.tickets.length === 1 && r.data.tickets[0].id === staffTicket && r.data.email === "contact@krasis.in", "staff see only their own tickets, plus the support email");
r = await call(`/api/support/thread?id=${ownerTicket}`, { token: stok });
ok(r.status === 404, "staff can't open the owner's ticket");
r = await call(`/api/support?businessId=${ashaBiz}`, { token: atok });
ok(r.data.tickets.length === 2 && r.data.tickets.every((t) => t.status === "open"), "the owner sees every ticket of the brand");
r = await call("/api/admin/support", { token: atok });
ok(r.status === 403, "a client can't open the admin ticket inbox");
r = await call("/api/support?businessId=" + ashaBiz);
ok(r.status === 401, "tickets need a signed-in user");
r = await call("/api/admin/support", { token });
ok(r.status === 200 && r.data.tickets.filter((t) => t.brand === "Asha Bakes" && t.status === "open").length === 2, "admin sees new tickets with the brand name");
r = await call("/api/admin/support/action", { token, body: { action: "reply", id: ownerTicket, body: "Looking" } });
ok(r.status === 409 && r.data.error === "not_accepted", "admin must accept a ticket before replying");
r = await call("/api/admin/support/action", { token, body: { action: "accept", id: ownerTicket } });
ok(r.status === 200, "admin accepts the ticket");
r = await call("/api/admin/support/action", { token, body: { action: "reply", id: ownerTicket, body: "On it. Can you send a screenshot?" } });
ok(r.status === 200, "admin replies on the accepted ticket");
r = await call(`/api/support?businessId=${ashaBiz}`, { token: atok });
ok(r.data.tickets.find((t) => t.id === ownerTicket)?.waiting === true && r.data.unread === 1, "the client sees one unread reply from Krasis");
r = await call(`/api/support/thread?id=${ownerTicket}`, { token: atok });
ok(r.status === 200 && r.data.ticket.status === "accepted" && r.data.messages.length === 2 && r.data.messages[1].author === "Krasis" && r.data.messages[1].fromKrasis, "the client sees Krasis's reply, signed as Krasis");
r = await call(`/api/support?businessId=${ashaBiz}`, { token: atok });
ok(r.data.unread === 0 && r.data.tickets.find((t) => t.id === ownerTicket)?.waiting === false, "opening the ticket marks the reply as read");
r = await call("/api/push/subscribe", { token: atok, body: { endpoint: "https://evil.example.com/hook", keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } } });
ok(r.status === 422 || r.status === 400, "notifications only go to browser push services");
r = await call("/api/push/subscribe", { token: atok, body: { endpoint: "https://fcm.googleapis.com/fcm/send/e2e-test-device", keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) }, device: "Chrome on Android" } });
ok(r.status === 200, "the client turns on notifications for a device");
r = await call("/api/push/subscribe", { body: { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } } });
ok(r.status === 401, "turning on notifications needs a sign-in");
r = await call("/api/push/unsubscribe", { token: atok, body: { endpoint: "https://fcm.googleapis.com/fcm/send/e2e-test-device" } });
ok(r.status === 200, "the client turns notifications off again");
r = await call("/api/support/reply", { token: atok, body: { id: ownerTicket, body: "Sent it to contact@krasis.in" } });
ok(r.status === 200, "the client replies");
r = await call("/api/admin/support", { token });
const seen = r.data.tickets.find((t) => t.id === ownerTicket);
ok(seen?.waiting === true && seen?.acceptedByMe === true, "admin sees the customer wrote back on their ticket");
r = await call("/api/support/close", { token: atok, body: { id: ownerTicket } });
ok(r.status === 200, "the client closes the ticket");
r = await call("/api/support/reply", { token: atok, body: { id: ownerTicket, body: "one more thing" } });
ok(r.status === 409, "a closed ticket takes no more replies");
r = await call("/api/admin/support/action", { token, body: { action: "reopen", id: ownerTicket } });
r = await call(`/api/support/thread?id=${ownerTicket}`, { token: atok });
ok(r.data.ticket.status === "accepted", "admin can reopen a closed ticket");

console.log(failed ? `\n${failed} check(s) FAILED` : "\nall checks passed");
process.exit(failed ? 1 : 0);
