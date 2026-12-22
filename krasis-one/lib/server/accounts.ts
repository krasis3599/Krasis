import "server-only";
import { createHash, createHmac } from "node:crypto";
import { createClient, type Session, type User } from "@supabase/supabase-js";
import { z } from "zod";
import { aalOf, assertAccepted, assertSecondStep, assertSession, audit, rateLimit } from "./auth";
import { OWNER_DEVICE_LIMIT } from "@/lib/plans";
import { deviceLabel } from "@/lib/ua";
import { check, db } from "./db";
import { env } from "./env";
import { HttpError, json, parseJson, readBody } from "./http";
import { safeEqual } from "./whatsapp";

/**
 * Invite-only accounts: username + password, no sign-up anywhere.
 *
 * - Usernames map to a hidden sign-in address derived with a server-only key (AUTH_PEPPER),
 *   so nobody can skip this server and guess passwords against Supabase directly: they
 *   don't know which address to try. Every sign-in comes through here and is counted.
 * - Failed sign-ins are counted per username typed (real or not) and lock with growing
 *   waits; per-address limits stop one machine trying many usernames.
 * - Every failure gets the same answer and takes about the same time, so the answer
 *   never reveals whether a username exists or is switched off.
 * - A new account's password is one-time: until the owner sets their own, the server and
 *   the database's security rules (is_member) open nothing else.
 * - New passwords must be long, not the username or brand, not trivial, and not in a
 *   known breach (checked with Have I Been Pwned's k-anonymity range API: only the first
 *   5 characters of the password's SHA-1 hash ever leave the server).
 */

export const USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const usernameField = z
  .string()
  .trim()
  .toLowerCase()
  .max(64)
  .transform((s) => s.normalize("NFKC"));
const passwordField = z.string().min(1).max(256);

export type Account = {
  user_id: string;
  username: string;
  display_name: string | null;
  business_id: string | null;
  is_admin: boolean;
  status: "inactive" | "active" | "disabled";
  must_change_password: boolean;
  password_changed_at: string | null;
  last_sign_in_at: string | null;
  note: string | null;
  created_at: string;
};
export const ACCOUNT_COLS = "user_id, username, display_name, business_id, is_admin, status, must_change_password, password_changed_at, last_sign_in_at, note, created_at";

/** The hidden sign-in address for a username. Changing AUTH_PEPPER would lock everyone out. */
export function loginEmail(username: string): string {
  const pepper = env().AUTH_PEPPER;
  if (!pepper) throw new HttpError(503, "not_configured", "Sign-in isn't set up on the server yet.");
  const h = createHmac("sha256", pepper).update(`krasis-one:login:${username}`).digest("hex").slice(0, 40);
  return `u${h}@accounts.invalid`;
}

/** A Supabase client with the public key, used only to check a password and mint a session.
 *  The caller's user agent is passed on so the session shows the right device. */
export function authClient(ua?: string | null) {
  const e = env();
  if (!e.SUPABASE_URL || !e.SUPABASE_ANON_KEY) throw new HttpError(503, "not_configured", "Sign-in isn't set up on the server yet.");
  return createClient(e.SUPABASE_URL, e.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: ua ? { headers: { "user-agent": ua.slice(0, 300) } } : undefined,
  });
}

/** The session id inside an access token Supabase has issued or verified. */
export function sessionIdOf(token: string): string | null {
  try {
    return (JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { session_id?: string }).session_id ?? null;
  } catch {
    return null;
  }
}

type SessionRow = { id: string; created_at: string; last_used_at: string; user_agent: string | null };
export async function sessionsOf(userId: string): Promise<SessionRow[]> {
  const { data, error } = await db().rpc("list_sessions", { p_user: userId });
  if (error) throw new HttpError(500, "server_error", "Couldn't load devices.");
  return (data ?? []) as SessionRow[];
}

/** The member's role in their brand and the membership state, for sign-in decisions. */
async function roleOf(acct: Account): Promise<{ role: "owner" | "staff" | null; status: string | null }> {
  if (!acct.business_id) return { role: null, status: null };
  const m = check(await db().from("members").select("role, status").eq("business_id", acct.business_id).eq("user_id", acct.user_id).maybeSingle(), "membership") as { role: "owner" | "staff"; status: string } | null;
  return { role: m?.role ?? null, status: m?.status ?? null };
}

export async function currentLegal(): Promise<Record<string, string>> {
  const rows = check(await db().from("legal_versions").select("doc, version"), "legal") as { doc: string; version: string }[];
  return Object.fromEntries(rows.map((r) => [r.doc, r.version]));
}

function clientIp(req: Request): string {
  const raw = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  return raw.trim().slice(0, 64);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Pad every sign-in answer to a similar time, so timing doesn't reveal anything either. */
async function evenly<T>(started: number, value: T): Promise<T> {
  const wait = 700 + Math.random() * 300 - (Date.now() - started);
  if (wait > 0) await sleep(wait);
  return value;
}

function sessionOut(s: Session) {
  return { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at ?? null };
}

export async function getAccount(userId: string): Promise<Account | null> {
  return check(await db().from("accounts").select(ACCOUNT_COLS).eq("user_id", userId).maybeSingle(), "account") as Account | null;
}

/* ── Password rules ──────────────────────────────────────────────────────────────── */

const COMMON = ["password", "krasis", "krasisone", "qwerty", "letmein", "welcome", "iloveyou", "admin", "123456", "abc123", "india", "pune"];

/** Returns a reason the password isn't good enough, or null. */
export function weakPassword(pw: string, avoid: string[]): string | null {
  if (pw.length < 12) return "Use at least 12 characters. A short sentence works well.";
  if (pw.length > 128) return "Use 128 characters or fewer.";
  if (/^\s|\s$/.test(pw)) return "Don't start or end with a space.";
  if (new Set(pw).size < 5) return "Use more different characters.";
  const low = pw.toLowerCase();
  for (const w of avoid.filter((a) => a && a.length >= 3)) if (low.includes(w.toLowerCase())) return "Don't use your username or brand name in it.";
  const stripped = low.replace(/[^a-z]/g, "");
  if (COMMON.some((c) => stripped === c || (stripped.length <= c.length + 3 && stripped.includes(c)))) return "That's too easy to guess.";
  if (/^(.)\1+$/.test(pw) || "0123456789abcdefghijklmnopqrstuvwxyz".includes(low) || "qwertyuiopasdfghjklzxcvbnm".includes(low)) return "That's too easy to guess.";
  return null;
}

/** True if the password appears in a known data breach. Fails open (with a log) if the service is down. */
export async function breached(pw: string): Promise<boolean> {
  const sha = createHash("sha1").update(pw, "utf8").digest("hex").toUpperCase();
  try {
    const r = await fetch(`https://api.pwnedpasswords.com/range/${sha.slice(0, 5)}`, { headers: { "add-padding": "true", "user-agent": "krasis-one-server" }, signal: AbortSignal.timeout(2500) });
    if (!r.ok) throw new Error(`status ${r.status}`);
    const tail = sha.slice(5);
    return (await r.text()).split("\n").some((l) => {
      const [h, n] = l.trim().split(":");
      return h === tail && Number(n) > 0;
    });
  } catch (e) {
    console.error("breach check unavailable:", e instanceof Error ? e.name : "unknown");
    return false;
  }
}

export async function assertGoodPassword(pw: string, avoid: string[]) {
  const why = weakPassword(pw, avoid);
  if (why) throw new HttpError(422, "weak_password", why);
  if (await breached(pw)) throw new HttpError(422, "breached_password", "That password has appeared in a data breach somewhere. Pick a different one.");
}

/* ── POST /api/auth/sign-in ──────────────────────────────────────────────────────── */

const signInBody = z.object({ username: usernameField, password: passwordField });
const WRONG = () => new HttpError(401, "wrong_credentials", "That username and password don't match.");

export async function signIn(req: Request) {
  const started = Date.now();
  const ip = clientIp(req);
  await rateLimit(`signin-ip:${ip}`, 30, 600);
  const b = signInBody.parse(parseJson(await readBody(req, 2048)));
  const name = b.username;

  // Locked out? Wrong tries are counted per name typed (whether or not it exists) together with
  // the address they come from, so a stranger can't lock the real owner out; a high backstop
  // per name alone (migration 0006) still stops guessing spread over many addresses.
  const pairKey = `${name.slice(0, 48)}#${createHash("sha256").update(ip).digest("hex").slice(0, 12)}`;
  const atts = check(await db().from("sign_in_attempts").select("locked_until").in("username", [pairKey, name]), "attempt") as { locked_until: string | null }[];
  const until = Math.max(0, ...atts.map((a) => (a.locked_until ? new Date(a.locked_until).getTime() : 0)));
  if (until > Date.now()) {
    const mins = Math.ceil((until - Date.now()) / 60000);
    throw await evenly(started, new HttpError(429, "locked", `Too many wrong tries. Try again in ${mins} minute${mins === 1 ? "" : "s"}, or ask Krasis to unlock it.`));
  }

  const fail = async () => {
    const { data: pairLock } = await db().rpc("note_sign_in_failure", { p_username: pairKey });
    const { data: nameLock } = await db().rpc("note_sign_in_failure_backstop", { p_username: name });
    const lock = [pairLock, nameLock].filter(Boolean).sort().at(-1);
    if (lock) {
      const mins = Math.ceil((new Date(lock as string).getTime() - Date.now()) / 60000);
      return evenly(started, new HttpError(429, "locked", `Too many wrong tries. Try again in ${mins} minute${mins === 1 ? "" : "s"}, or ask Krasis to unlock it.`));
    }
    return evenly(started, WRONG());
  };

  if (!USERNAME.test(name)) throw await fail();
  const acct = check(await db().from("accounts").select(ACCOUNT_COLS).eq("username", name).maybeSingle(), "account") as Account | null;
  // Always check a password, even for unknown names, so the work (and time) is the same.
  const ua = req.headers.get("user-agent");
  const { data, error } = await authClient(ua).auth.signInWithPassword({ email: loginEmail(name), password: b.password });
  if (error || !data.session || !acct || acct.user_id !== data.user?.id || acct.status !== "active") {
    if (data.session) await db().rpc("revoke_sessions", { p_user: data.user!.id });
    throw await fail();
  }

  // The password was right. Staff paused by their owner, and owners already on the most
  // devices allowed, are told why (only now, so this reveals nothing to a guesser).
  const newSession = sessionIdOf(data.session.access_token);
  const endNew = async () => {
    if (newSession) await db().rpc("end_session", { p_user: acct.user_id, p_session: newSession });
  };
  await db().from("sign_in_attempts").delete().eq("username", pairKey);
  const r = await roleOf(acct);
  if (r.status === "suspended") {
    await endNew();
    throw await evenly(started, new HttpError(403, "suspended", "Your access to this brand is paused. Ask the owner."));
  }
  if (r.role === "owner") {
    const others = (await sessionsOf(acct.user_id)).filter((s) => s.id !== newSession);
    if (others.length >= OWNER_DEVICE_LIMIT) {
      await endNew();
      await audit(acct.business_id, acct.user_id, "device_limit_reached", { device: deviceLabel(ua) });
      throw await evenly(
        started,
        new HttpError(409, "device_limit", `This account is already signed in on ${OWNER_DEVICE_LIMIT} devices, the most allowed. Sign out on one of them (Settings → Devices), or ask Krasis to remove one.`),
      );
    }
  }
  await db().from("accounts").update({ last_sign_in_at: new Date().toISOString() }).eq("user_id", acct.user_id);
  await audit(acct.business_id, acct.user_id, "signed_in", { ip_hash: createHash("sha256").update(ip).digest("hex").slice(0, 12), device: deviceLabel(ua) });
  return json(req, await evenly(started, { session: sessionOut(data.session), mustChangePassword: acct.must_change_password, isAdmin: acct.is_admin }));
}

/* ── POST /api/auth/password ─────────────────────────────────────────────────────── */

const passwordBody = z.object({ current: passwordField.optional(), next: passwordField });

/** The signed-in user (any account state), from the bearer token. */
export async function tokenUser(req: Request): Promise<{ user: User; token: string; aal: string }> {
  const h = req.headers.get("authorization") ?? "";
  const m = /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(h);
  if (!m) throw new HttpError(401, "signed_out", "Sign in first.");
  const { data, error } = await db().auth.getUser(m[1]);
  if (error || !data.user) throw new HttpError(401, "signed_out", "Your session has ended. Sign in again.");
  return { user: data.user, token: m[1]!, aal: aalOf(m[1]!) };
}

export async function changePassword(req: Request) {
  const { user, aal } = await tokenUser(req);
  await assertSecondStep(user.id, aal);
  await assertAccepted(user.id);
  await rateLimit(`pw:${user.id}`, 10, 3600);
  const b = passwordBody.parse(parseJson(await readBody(req, 2048)));
  const acct = await getAccount(user.id);
  if (!acct || acct.status !== "active") throw new HttpError(403, "account_off", "This account isn't active. Ask Krasis.");
  const email = loginEmail(acct.username);
  // After the first change, the current password is needed to set a new one.
  if (!acct.must_change_password) {
    if (!b.current) throw new HttpError(422, "need_current", "Enter your current password.");
    const ok = await authClient(req.headers.get("user-agent")).auth.signInWithPassword({ email, password: b.current });
    if (ok.error) throw new HttpError(401, "wrong_current", "Your current password isn't right.");
    await db().rpc("revoke_sessions", { p_user: user.id }); // the check above made a session; drop it with the rest below
  }
  if (b.current && b.current === b.next) throw new HttpError(422, "same_password", "Choose a password you haven't used here.");
  const biz = acct.business_id ? ((check(await db().from("businesses").select("name").eq("id", acct.business_id).maybeSingle(), "business") as { name: string } | null)?.name ?? "") : "";
  await assertGoodPassword(b.next, [acct.username, biz, ...biz.split(/\s+/)]);

  const upd = await db().auth.admin.updateUserById(user.id, { password: b.next });
  if (upd.error) {
    if (/same|different from the old/i.test(upd.error.message)) throw new HttpError(422, "same_password", "Choose a password you haven't used here.");
    console.error("password update failed:", upd.error.status ?? "");
    throw new HttpError(500, "server_error", "Couldn't change the password. Try again.");
  }
  check(await db().from("accounts").update({ must_change_password: false, password_changed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("user_id", user.id), "account");
  // Sign out everywhere else, then hand back a fresh session for this device.
  await db().rpc("revoke_sessions", { p_user: user.id });
  const fresh = await authClient(req.headers.get("user-agent")).auth.signInWithPassword({ email, password: b.next });
  await audit(acct.business_id, user.id, acct.must_change_password ? "password_set_first_time" : "password_changed");
  return json(req, { ok: true, session: fresh.data.session ? sessionOut(fresh.data.session) : null });
}

/* ── GET /api/auth/me ────────────────────────────────────────────────────────────── */

export async function whoAmI(req: Request) {
  const { user, aal, token } = await tokenUser(req);
  await assertSecondStep(user.id, aal);
  await assertSession(user.id, token);
  const acct = await getAccount(user.id);
  if (!acct || acct.status !== "active") throw new HttpError(403, "account_off", "This account isn't active. Ask Krasis.");
  const biz = acct.business_id
    ? (check(await db().from("businesses").select("id, name, city, plan, features").eq("id", acct.business_id).maybeSingle(), "business") as {
        id: string;
        name: string;
        city: string | null;
        plan: string;
        features: string[];
      } | null)
    : null;
  const mem = acct.business_id
    ? (check(await db().from("members").select("role, access, status").eq("business_id", acct.business_id).eq("user_id", user.id).maybeSingle(), "membership") as {
        role: "owner" | "staff";
        access: Record<string, string>;
        status: string;
      } | null)
    : null;
  if (mem?.status === "suspended") throw new HttpError(403, "suspended", "Your access to this brand is paused. Ask the owner.");
  const legal = await currentLegal();
  const { data: accepted } = await db().rpc("accepted_legal", { p_user: user.id });
  return json(req, {
    account: { username: acct.username, displayName: acct.display_name, isAdmin: acct.is_admin, mustChangePassword: acct.must_change_password, lastSignInAt: acct.last_sign_in_at, passwordChangedAt: acct.password_changed_at },
    business: biz,
    role: mem?.role ?? null,
    access: mem?.access ?? {},
    legal: { accepted: accepted === true, versions: legal },
    session: sessionIdOf(token),
    deviceLimit: mem?.role === "owner" ? OWNER_DEVICE_LIMIT : null,
    aal,
  });
}

/* ── POST /api/auth/accept: terms and privacy policy ──────────────────────────────── */

const acceptBody = z.object({ terms: z.string().max(20), privacy: z.string().max(20) });

export async function acceptLegal(req: Request) {
  const { user, aal } = await tokenUser(req);
  await assertSecondStep(user.id, aal);
  await rateLimit(`accept:${user.id}`, 20, 3600);
  const b = acceptBody.parse(parseJson(await readBody(req, 1024)));
  const acct = await getAccount(user.id);
  if (!acct || acct.status !== "active") throw new HttpError(403, "account_off", "This account isn't active. Ask Krasis.");
  const now = await currentLegal();
  if (b.terms !== now.terms || b.privacy !== now.privacy) throw new HttpError(409, "legal_changed", "The terms were just updated. Reload and read the new version.");
  check(
    await db().from("legal_acceptances").upsert(
      [
        { user_id: user.id, doc: "terms", version: b.terms },
        { user_id: user.id, doc: "privacy", version: b.privacy },
      ],
      { onConflict: "user_id,doc,version", ignoreDuplicates: true },
    ),
    "acceptance",
  );
  await audit(acct.business_id, user.id, "accepted_terms", { terms: b.terms, privacy: b.privacy });
  return json(req, { ok: true });
}

/* ── Devices: GET /api/auth/devices, POST /api/auth/devices/remove ────────────────── */

export async function myDevices(req: Request) {
  const { user, aal, token } = await tokenUser(req);
  await assertSecondStep(user.id, aal);
  const acct = await getAccount(user.id);
  if (!acct || acct.status !== "active") throw new HttpError(403, "account_off", "This account isn't active. Ask Krasis.");
  const current = sessionIdOf(token);
  const r = await roleOf(acct);
  const list = (await sessionsOf(user.id)).map((s) => ({ id: s.id, device: deviceLabel(s.user_agent), signedInAt: s.created_at, lastUsedAt: s.last_used_at, current: s.id === current }));
  return json(req, { devices: list, limit: r.role === "owner" ? OWNER_DEVICE_LIMIT : null });
}

const removeDeviceBody = z.object({ id: z.uuid() });

export async function removeMyDevice(req: Request) {
  const { user, aal } = await tokenUser(req);
  await assertSecondStep(user.id, aal);
  await rateLimit(`device:${user.id}`, 30, 3600);
  const b = removeDeviceBody.parse(parseJson(await readBody(req, 512)));
  const acct = await getAccount(user.id);
  const { data } = await db().rpc("end_session", { p_user: user.id, p_session: b.id });
  if (!data) throw new HttpError(404, "no_device", "That device is already signed out.");
  await audit(acct?.business_id ?? null, user.id, "device_removed");
  return json(req, { ok: true });
}

/** For the rest of the API: an active account that has set its own password. */
export async function requireAccount(req: Request): Promise<{ user: User; account: Account; aal: string }> {
  const t = await tokenUser(req);
  await assertSecondStep(t.user.id, t.aal);
  await assertSession(t.user.id, t.token);
  const account = await getAccount(t.user.id);
  if (!account || account.status !== "active") throw new HttpError(403, "account_off", "This account isn't active. Ask Krasis.");
  if (account.must_change_password) throw new HttpError(403, "set_password", "Set your own password first.");
  await assertAccepted(t.user.id);
  return { user: t.user, account, aal: t.aal };
}

export { safeEqual };
