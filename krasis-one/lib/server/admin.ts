import "server-only";
import { z } from "zod";
import { ACCOUNT_COLS, USERNAME, assertGoodPassword, getAccount, loginEmail, safeEqual, sessionsOf, tokenUser, type Account } from "./accounts";
import { AREAS, DEFAULT_STAFF_ACCESS, FEATURES, cleanAccess } from "@/lib/plans";
import { deviceLabel } from "@/lib/ua";
import { audit, rateLimit } from "./auth";
import { check, db } from "./db";
import { env, ready } from "./env";
import { HttpError, json, parseJson, readBody } from "./http";
import { safeLine } from "./phone";
import { lookupNumber } from "./whatsapp";
import { switchOnEmail } from "./handlers";

/**
 * The Krasis admin panel's API. Only an admin account that is active, has set its own
 * password and has passed two-step verification (an authenticator app code, `aal2`) in
 * this session gets through. Every change is audited.
 */

const BAN = "876000h"; // ~100 years: Supabase's way of switching a login off
const uuid = z.uuid();
const username = z.string().trim().toLowerCase().regex(USERNAME, "3–32 letters, numbers, dots, dashes or underscores");
const oneTime = z.string().min(12).max(128);
const features = z.array(z.enum(FEATURES)).max(FEATURES.length).transform((f) => [...new Set(f)]);

/** Remove every lock on a username: its own row and its per-address rows ("name#hash"). */
async function clearLocks(name: string) {
  const rows = check(await db().from("sign_in_attempts").select("username").like("username", `${name}#%`), "attempts") as { username: string }[];
  const keys = [name, ...rows.map((r) => r.username).filter((u) => u.startsWith(`${name}#`))];
  await db().from("sign_in_attempts").delete().in("username", keys);
}

export async function requireAdmin(req: Request): Promise<Account> {
  const t = await tokenUser(req);
  const acct = await getAccount(t.user.id);
  if (!acct?.is_admin || acct.status !== "active") throw new HttpError(403, "not_admin", "This page is for Krasis admins only.");
  if (acct.must_change_password) throw new HttpError(403, "set_password", "Set your own password first.");
  if (t.aal !== "aal2") throw new HttpError(403, "needs_2fa", "Confirm with your authenticator app first.");
  await rateLimit(`admin:${acct.user_id}`, 120, 60);
  return acct;
}

/** The main admin: the one made at setup (the oldest admin). Only they add or change other admins. */
async function mainAdminId(): Promise<string | null> {
  const row = check(await db().from("accounts").select("user_id").eq("is_admin", true).order("created_at", { ascending: true }).limit(1).maybeSingle(), "account") as { user_id: string } | null;
  return row?.user_id ?? null;
}

/* ── GET /api/admin/state: can the one-time setup still run? ─────────────────────── */
export async function adminState(req: Request) {
  const { count } = await db().from("accounts").select("user_id", { count: "exact", head: true }).eq("is_admin", true);
  return json(req, { needsSetup: (count ?? 0) === 0, setupEnabled: Boolean(env().ADMIN_SETUP_CODE) });
}

/* ── POST /api/admin/setup: create the first admin (only while there is none) ────── */
const setupBody = z.object({ code: z.string().min(1).max(200), username, password: z.string().min(1).max(128), brand: z.string().trim().min(1).max(120).default("Krasis") });
export async function adminSetup(req: Request) {
  await rateLimit(`setup-ip:${req.headers.get("x-real-ip") ?? "x"}`, 5, 3600);
  const b = setupBody.parse(parseJson(await readBody(req, 2048)));
  const code = env().ADMIN_SETUP_CODE;
  if (!code || !safeEqual(b.code, code)) throw new HttpError(403, "bad_code", "That setup code isn't right.");
  const { count } = await db().from("accounts").select("user_id", { count: "exact", head: true }).eq("is_admin", true);
  if ((count ?? 0) > 0) throw new HttpError(409, "done", "Setup has already been done. Sign in instead.");
  await assertGoodPassword(b.password, [b.username, b.brand]);
  const made = await db().auth.admin.createUser({ email: loginEmail(b.username), password: b.password, email_confirm: true, app_metadata: { krasis_admin: true } });
  if (made.error || !made.data.user) throw new HttpError(500, "server_error", "Couldn't create the admin login.");
  const biz = check(await db().from("businesses").insert({ name: safeLine(b.brand, 120) }).select("id").single(), "business") as { id: string };
  check(await db().from("accounts").insert({ user_id: made.data.user.id, username: b.username, display_name: b.brand, business_id: biz.id, is_admin: true, status: "active", must_change_password: false, password_changed_at: new Date().toISOString() }), "account");
  check(await db().from("members").insert({ business_id: biz.id, user_id: made.data.user.id, role: "owner" }), "membership");
  await audit(biz.id, made.data.user.id, "admin_created");
  return json(req, { ok: true }, 201);
}

/* ── GET /api/admin/overview ─────────────────────────────────────────────────────── */
export async function adminOverview(req: Request) {
  await requireAdmin(req);
  const accounts = check(await db().from("accounts").select(ACCOUNT_COLS).order("created_at", { ascending: false }).limit(1000), "accounts") as Account[];
  const businesses = check(await db().from("businesses").select("id, name, city, plan, features, contact_email, contact_phone, created_at").order("created_at", { ascending: false }).limit(1000), "businesses") as { id: string; name: string }[];
  // Lock rows are per username and address ("name#hash") or per name; the panel shows the name.
  const locks = (check(await db().from("sign_in_attempts").select("username, failures, locked_until").gt("locked_until", new Date().toISOString()), "attempts") as { username: string; failures: number; locked_until: string }[]).map((l) => ({ ...l, username: l.username.split("#")[0]! }));
  const log = check(await db().from("audit_log").select("action, business_id, user_id, created_at, detail").order("created_at", { ascending: false }).limit(400), "audit") as unknown[];
  // Settings in Supabase that this setup relies on (read from its public settings endpoint).
  let signupsOff: boolean | null = null;
  try {
    const r = await fetch(`${env().SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: env().SUPABASE_ANON_KEY ?? "" }, signal: AbortSignal.timeout(3000) });
    signupsOff = r.ok ? Boolean(((await r.json()) as { disable_signup?: boolean }).disable_signup) : null;
  } catch {
    signupsOff = null;
  }
  const channels = check(await db().from("channels").select("business_id, kind, display_phone, email_inbound, active"), "channels") as unknown[];
  const twoStep = ((await db().rpc("two_step_users")).data ?? []) as string[];
  const members = check(await db().from("members").select("user_id, business_id, role, access, status"), "members") as { user_id: string; business_id: string; role: string; access: Record<string, string>; status: string }[];
  const byUser = new Map(members.map((m) => [m.user_id, m]));
  const devices = Object.fromEntries(
    await Promise.all(
      accounts
        .filter((a) => a.status === "active")
        .map(async (a) => [a.user_id, (await sessionsOf(a.user_id).catch(() => [])).map((s) => ({ id: s.id, device: deviceLabel(s.user_agent), signedInAt: s.created_at, lastUsedAt: s.last_used_at }))] as const),
    ),
  );
  return json(req, {
    accounts: accounts.map((a) => {
      const m = byUser.get(a.user_id);
      return { ...a, role: m?.role ?? null, access: m?.access ?? {}, paused: m?.status === "suspended" };
    }),
    devices,
    mainAdminId: await mainAdminId(),
    businesses,
    channels,
    twoStep,
    locks,
    log,
    checks: { signupsOff, pepper: Boolean(env().AUTH_PEPPER), cron: Boolean(env().CRON_SECRET), email: ready.email(), emailTestMode: ready.email() && ready.emailTestMode(), emailInbound: ready.emailInbound(), whatsapp: ready.whatsapp() },
  });
}

/* ── POST /api/admin/accounts: register a client ─────────────────────────────────── */
const registerBody = z
  .object({
    username,
    password: oneTime,
    displayName: z.string().trim().max(120).optional(),
    businessId: uuid.optional(),
    newBusiness: z.object({ name: z.string().trim().min(1).max(120), city: z.string().trim().max(80).optional(), contactEmail: z.string().trim().max(254).optional(), contactPhone: z.string().trim().max(24).optional() }).optional(),
    activate: z.boolean().default(false),
    note: z.string().trim().max(500).optional(),
    features: features.optional(),
    role: z.enum(["owner", "staff"]).default("owner"),
    access: z.record(z.string(), z.string()).optional(),
  })
  .refine((b) => Boolean(b.businessId) !== Boolean(b.newBusiness), "Pick a brand or add a new one.");

export async function adminRegister(req: Request) {
  const admin = await requireAdmin(req);
  const b = registerBody.parse(parseJson(await readBody(req, 4096)));
  const taken = check(await db().from("accounts").select("user_id").eq("username", b.username).maybeSingle(), "account");
  if (taken) throw new HttpError(409, "taken", "That username is already used.");
  let businessId = b.businessId;
  let plan: string[] = b.features ?? [...FEATURES];
  if (businessId) {
    const ok = check(await db().from("businesses").select("id, features").eq("id", businessId).maybeSingle(), "business") as { id: string; features: string[] } | null;
    if (!ok) throw new HttpError(404, "no_brand", "That brand doesn't exist.");
    plan = ok.features;
    if (b.role === "owner") {
      const owner = check(await db().from("members").select("user_id").eq("business_id", businessId).eq("role", "owner").maybeSingle(), "membership");
      if (owner) throw new HttpError(409, "has_owner", "That brand already has an owner. Add this person as staff instead.");
    }
  } else if (b.role === "staff") throw new HttpError(422, "staff_needs_brand", "Staff join an existing brand.");
  const brandName = b.newBusiness?.name ?? "";
  // The one-time password still has to be strong: it travels to the client once.
  await assertGoodPassword(b.password, [b.username, brandName]);
  if (b.newBusiness) {
    const email = b.newBusiness.contactEmail || null;
    if (email && !/^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(email)) throw new HttpError(422, "bad_email", "That contact email doesn't look right.");
    const biz = check(
      await db().from("businesses").insert({ features: plan, name: safeLine(b.newBusiness.name, 120), city: b.newBusiness.city ? safeLine(b.newBusiness.city, 80) : null, contact_email: email, contact_phone: b.newBusiness.contactPhone ? safeLine(b.newBusiness.contactPhone, 24) : null }).select("id").single(),
      "brand",
    ) as { id: string };
    businessId = biz.id;
  }
  const made = await db().auth.admin.createUser({ email: loginEmail(b.username), password: b.password, email_confirm: true, ban_duration: b.activate ? "none" : BAN });
  if (made.error || !made.data.user) {
    console.error("create user failed:", made.error?.status ?? "");
    throw new HttpError(500, "server_error", "Couldn't create that login. Try again.");
  }
  const uid = made.data.user.id;
  check(await db().from("accounts").insert({ user_id: uid, username: b.username, display_name: b.displayName ? safeLine(b.displayName, 120) : null, business_id: businessId, status: b.activate ? "active" : "inactive", must_change_password: true, note: b.note ? safeLine(b.note, 500) : null }), "account");
  check(
    await db().from("members").insert({ business_id: businessId, user_id: uid, role: b.role, access: b.role === "staff" ? cleanAccess(b.access ?? DEFAULT_STAFF_ACCESS, plan) : {} }),
    "membership",
  );
  await audit(businessId ?? null, admin.user_id, "account_registered", { username: b.username, active: b.activate, role: b.role });
  return json(req, { ok: true, userId: uid, businessId }, 201);
}

/* ── POST /api/admin/admins: the main admin adds another Krasis admin ─────────────── */
const addAdminBody = z.object({ username, password: oneTime, displayName: z.string().trim().max(120).optional() });

export async function adminAddAdmin(req: Request) {
  const admin = await requireAdmin(req);
  if ((await mainAdminId()) !== admin.user_id) throw new HttpError(403, "not_main_admin", "Only the main admin can add admins.");
  const b = addAdminBody.parse(parseJson(await readBody(req, 2048)));
  const taken = check(await db().from("accounts").select("user_id").eq("username", b.username).maybeSingle(), "account");
  if (taken) throw new HttpError(409, "taken", "That username is already used.");
  await assertGoodPassword(b.password, [b.username]);
  const made = await db().auth.admin.createUser({ email: loginEmail(b.username), password: b.password, email_confirm: true, app_metadata: { krasis_admin: true } });
  if (made.error || !made.data.user) {
    console.error("create admin failed:", made.error?.status ?? "");
    throw new HttpError(500, "server_error", "Couldn't create that login. Try again.");
  }
  const uid = made.data.user.id;
  // A new admin signs in with the one-time password, sets their own, then links an authenticator app.
  check(
    await db().from("accounts").insert({ user_id: uid, username: b.username, display_name: b.displayName ? safeLine(b.displayName, 120) : null, business_id: admin.business_id, is_admin: true, status: "active", must_change_password: true }),
    "account",
  );
  if (admin.business_id) {
    const biz = check(await db().from("businesses").select("features").eq("id", admin.business_id).maybeSingle(), "business") as { features: string[] } | null;
    const all = Object.fromEntries(AREAS.map((a) => [a, "edit"]));
    check(await db().from("members").insert({ business_id: admin.business_id, user_id: uid, role: "staff", access: cleanAccess(all, biz?.features ?? [...FEATURES]) }), "membership");
  }
  await audit(admin.business_id ?? null, admin.user_id, "admin_added", { username: b.username });
  return json(req, { ok: true, userId: uid }, 201);
}

/* ── POST /api/admin/accounts/update ─────────────────────────────────────────────── */
const updateBody = z.discriminatedUnion("action", [
  z.object({ action: z.literal("activate"), userId: uuid }),
  z.object({ action: z.literal("disable"), userId: uuid }),
  z.object({ action: z.literal("unlock"), userId: uuid }),
  z.object({ action: z.literal("sign_out"), userId: uuid }),
  z.object({ action: z.literal("reset_2fa"), userId: uuid }),
  z.object({ action: z.literal("reset_password"), userId: uuid, password: oneTime }),
  z.object({ action: z.literal("edit"), userId: uuid, displayName: z.string().trim().max(120).optional(), note: z.string().trim().max(500).optional(), businessId: uuid.optional(), username: username.optional() }),
  z.object({ action: z.literal("delete"), userId: uuid, confirm: z.string() }),
  z.object({ action: z.literal("remove_device"), userId: uuid, sessionId: uuid }),
  z.object({ action: z.literal("access"), userId: uuid, access: z.record(z.string(), z.string()) }),
  z.object({ action: z.literal("pause"), userId: uuid }),
  z.object({ action: z.literal("resume"), userId: uuid }),
]);

export async function adminUpdate(req: Request) {
  const admin = await requireAdmin(req);
  const b = updateBody.parse(parseJson(await readBody(req, 4096)));
  const acct = await getAccount(b.userId);
  if (!acct) throw new HttpError(404, "no_account", "That account doesn't exist.");
  if (acct.is_admin && acct.user_id !== admin.user_id && b.action !== "edit") {
    // Only the main admin may change another admin, and nobody can change the main admin.
    const main = await mainAdminId();
    if (admin.user_id !== main || acct.user_id === main) throw new HttpError(403, "admin_account", "Only the main admin can change other admin accounts.");
  }
  if (acct.user_id === admin.user_id && ["disable", "delete", "reset_password", "reset_2fa"].includes(b.action)) throw new HttpError(422, "self", "You can't do that to your own admin account.");
  const now = new Date().toISOString();
  const done = async (action: string, detail: Record<string, unknown> = {}) => {
    await audit(acct.business_id, admin.user_id, action, { username: acct.username, ...detail });
    return json(req, { ok: true });
  };

  switch (b.action) {
    case "activate": {
      if (!acct.business_id && !acct.is_admin) throw new HttpError(422, "no_brand", "Give this account a brand first.");
      const r = await db().auth.admin.updateUserById(acct.user_id, { ban_duration: "none" });
      if (r.error) throw new HttpError(500, "server_error", "Couldn't activate it. Try again.");
      check(await db().from("accounts").update({ status: "active", updated_at: now }).eq("user_id", acct.user_id), "account");
      return done("account_activated");
    }
    case "disable": {
      const r = await db().auth.admin.updateUserById(acct.user_id, { ban_duration: BAN });
      if (r.error) throw new HttpError(500, "server_error", "Couldn't switch it off. Try again.");
      check(await db().from("accounts").update({ status: "disabled", updated_at: now }).eq("user_id", acct.user_id), "account");
      await db().rpc("revoke_sessions", { p_user: acct.user_id });
      return done("account_disabled");
    }
    case "unlock":
      await clearLocks(acct.username);
      return done("account_unlocked");
    case "sign_out":
      await db().rpc("revoke_sessions", { p_user: acct.user_id });
      return done("account_signed_out");
    case "reset_2fa": {
      // For a client who lost their phone: removes their authenticator so they can sign in with the password alone.
      const f = await db().auth.admin.mfa.listFactors({ userId: acct.user_id });
      if (f.error) throw new HttpError(500, "server_error", "Couldn't read their two-step settings. Try again.");
      for (const factor of f.data.factors) await db().auth.admin.mfa.deleteFactor({ id: factor.id, userId: acct.user_id });
      await db().rpc("revoke_sessions", { p_user: acct.user_id });
      return done("two_step_reset", { removed: f.data.factors.length });
    }
    case "reset_password": {
      await assertGoodPassword(b.password, [acct.username]);
      const r = await db().auth.admin.updateUserById(acct.user_id, { password: b.password });
      if (r.error) throw new HttpError(500, "server_error", "Couldn't reset it. Try again.");
      check(await db().from("accounts").update({ must_change_password: true, updated_at: now }).eq("user_id", acct.user_id), "account");
      await db().rpc("revoke_sessions", { p_user: acct.user_id });
      await clearLocks(acct.username);
      return done("password_reset");
    }
    case "edit": {
      const patch: Record<string, unknown> = { updated_at: now };
      if (b.displayName !== undefined) patch.display_name = b.displayName ? safeLine(b.displayName, 120) : null;
      if (b.note !== undefined) patch.note = b.note ? safeLine(b.note, 500) : null;
      if (b.username && b.username !== acct.username) {
        if (acct.is_admin) throw new HttpError(422, "admin_username", "The admin username can't be changed here.");
        const taken = check(await db().from("accounts").select("user_id").eq("username", b.username).maybeSingle(), "account");
        if (taken) throw new HttpError(409, "taken", "That username is already used.");
        const r = await db().auth.admin.updateUserById(acct.user_id, { email: loginEmail(b.username), email_confirm: true });
        if (r.error) throw new HttpError(500, "server_error", "Couldn't rename it. Try again.");
        patch.username = b.username;
      }
      if (b.businessId && b.businessId !== acct.business_id) {
        const ok = check(await db().from("businesses").select("id").eq("id", b.businessId).maybeSingle(), "business");
        if (!ok) throw new HttpError(404, "no_brand", "That brand doesn't exist.");
        const cur = acct.business_id ? (check(await db().from("members").select("role").eq("business_id", acct.business_id).eq("user_id", acct.user_id).maybeSingle(), "membership") as { role: string } | null) : null;
        const role = cur?.role ?? "owner";
        if (role === "owner") {
          const owner = check(await db().from("members").select("user_id").eq("business_id", b.businessId).eq("role", "owner").maybeSingle(), "membership");
          if (owner) throw new HttpError(409, "has_owner", "That brand already has an owner.");
        }
        if (acct.business_id) check(await db().from("members").delete().eq("business_id", acct.business_id).eq("user_id", acct.user_id), "membership");
        check(await db().from("members").upsert({ business_id: b.businessId, user_id: acct.user_id, role, access: {} }), "membership");
        patch.business_id = b.businessId;
      }
      check(await db().from("accounts").update(patch).eq("user_id", acct.user_id), "account");
      return done("account_edited", { fields: Object.keys(patch).filter((k) => k !== "updated_at") });
    }
    case "remove_device": {
      const { data } = await db().rpc("end_session", { p_user: acct.user_id, p_session: b.sessionId });
      if (!data) throw new HttpError(404, "no_device", "That device is already signed out.");
      return done("device_removed_by_admin");
    }
    case "access":
    case "pause":
    case "resume": {
      if (!acct.business_id) throw new HttpError(422, "no_brand", "This account has no brand.");
      const m = check(await db().from("members").select("role, businesses!inner(features)").eq("business_id", acct.business_id).eq("user_id", acct.user_id).maybeSingle(), "membership") as {
        role: string;
        businesses: { features: string[] } | { features: string[] }[];
      } | null;
      if (m?.role !== "staff") throw new HttpError(422, "not_staff", "Only staff accounts have these settings.");
      if (b.action === "access") {
        const f = Array.isArray(m.businesses) ? m.businesses[0]!.features : m.businesses.features;
        check(await db().from("members").update({ access: cleanAccess(b.access, f) }).eq("business_id", acct.business_id).eq("user_id", acct.user_id), "membership");
        return done("staff_access_changed_by_admin");
      }
      check(await db().from("members").update({ status: b.action === "pause" ? "suspended" : "active" }).eq("business_id", acct.business_id).eq("user_id", acct.user_id), "membership");
      if (b.action === "pause") await db().rpc("revoke_sessions", { p_user: acct.user_id });
      return done(b.action === "pause" ? "staff_paused_by_admin" : "staff_resumed_by_admin");
    }
    case "delete": {
      if (b.confirm !== acct.username) throw new HttpError(422, "confirm", "Type the username to confirm.");
      await db().rpc("revoke_sessions", { p_user: acct.user_id });
      const r = await db().auth.admin.deleteUser(acct.user_id);
      if (r.error) throw new HttpError(500, "server_error", "Couldn't delete it. Try again.");
      return done("account_deleted");
    }
  }
}

/* ── POST /api/admin/brands: add or edit a brand ─────────────────────────────────── */
const brandBody = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1).max(120),
  city: z.string().trim().max(80).optional(),
  contactEmail: z.string().trim().max(254).optional(),
  contactPhone: z.string().trim().max(24).optional(),
  plan: z.enum(["standard", "premium"]).optional(),
  features: features.optional(),
});
export async function adminBrand(req: Request) {
  const admin = await requireAdmin(req);
  const b = brandBody.parse(parseJson(await readBody(req, 4096)));
  const email = b.contactEmail || null;
  if (email && !/^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(email)) throw new HttpError(422, "bad_email", "That contact email doesn't look right.");
  const row = { name: safeLine(b.name, 120), city: b.city ? safeLine(b.city, 80) : null, contact_email: email, contact_phone: b.contactPhone ? safeLine(b.contactPhone, 24) : null, ...(b.plan ? { plan: b.plan } : {}), ...(b.features ? { features: b.features } : {}) };
  const res = b.id ? await db().from("businesses").update(row).eq("id", b.id).select("id").single() : await db().from("businesses").insert(row).select("id").single();
  const out = check(res, "brand") as { id: string };
  // A feature taken away is taken from staff access too.
  if (b.id && b.features) {
    const staff = check(await db().from("members").select("user_id, access").eq("business_id", b.id).eq("role", "staff"), "members") as { user_id: string; access: Record<string, string> }[];
    for (const m of staff) await db().from("members").update({ access: cleanAccess(m.access, b.features) }).eq("business_id", b.id).eq("user_id", m.user_id);
  }
  await audit(out.id, admin.user_id, b.id ? "brand_edited" : "brand_added", b.features ? { features: b.features } : {});
  return json(req, { ok: true, id: out.id }, b.id ? 200 : 201);
}

/* ── POST /api/admin/channels: Krasis connects a brand's WhatsApp number or email ─ */
const channelBody = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("whatsapp"), businessId: uuid, phoneNumberId: z.string().regex(/^[0-9]{5,30}$/) }),
  z.object({ kind: z.literal("whatsapp_off"), businessId: uuid }),
  z.object({ kind: z.literal("email"), businessId: uuid, on: z.boolean() }),
]);
export async function adminChannel(req: Request) {
  const admin = await requireAdmin(req);
  const b = channelBody.parse(parseJson(await readBody(req, 2048)));
  const ok = check(await db().from("businesses").select("id").eq("id", b.businessId).maybeSingle(), "business");
  if (!ok) throw new HttpError(404, "no_brand", "That brand doesn't exist.");
  const now = new Date().toISOString();
  if (b.kind === "whatsapp") {
    const n = await lookupNumber(b.phoneNumberId);
    const res = await db().from("channels").upsert({ business_id: b.businessId, kind: "whatsapp", whatsapp_phone_number_id: b.phoneNumberId, display_phone: safeLine(n.display, 40), active: true, updated_at: now });
    if (res.error?.code === "23505") throw new HttpError(409, "taken", "That WhatsApp number is already connected to another brand.");
    check(res, "channel");
    await audit(b.businessId, admin.user_id, "whatsapp_connected", { display: n.display, by: "krasis" });
    return json(req, { ok: true, display: n.display });
  }
  if (b.kind === "whatsapp_off") {
    check(await db().from("channels").update({ active: false, updated_at: now }).eq("business_id", b.businessId).eq("kind", "whatsapp"), "channel");
    await audit(b.businessId, admin.user_id, "whatsapp_disconnected", { by: "krasis" });
    return json(req, { ok: true });
  }
  if (!b.on) {
    check(await db().from("channels").update({ active: false, updated_at: now }).eq("business_id", b.businessId).eq("kind", "email"), "channel");
    await audit(b.businessId, admin.user_id, "email_switched_off", { by: "krasis" });
    return json(req, { ok: true });
  }
  const inbound = await switchOnEmail(b.businessId, null);
  await audit(b.businessId, admin.user_id, "email_configured", { by: "krasis" });
  return json(req, { ok: true, inbound });
}
