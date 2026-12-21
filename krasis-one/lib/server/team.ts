import "server-only";
import { createHmac, randomInt } from "node:crypto";
import { z } from "zod";
import { DEFAULT_STAFF_ACCESS, cleanAccess } from "@/lib/plans";
import { deviceLabel } from "@/lib/ua";
import { USERNAME, assertGoodPassword, authClient, currentLegal, loginEmail, sessionsOf } from "./accounts";
import { audit, rateLimit, requireFeature, requireOwner, requireUser } from "./auth";
import { check, db } from "./db";
import { env } from "./env";
import { HttpError, json, parseJson, readBody } from "./http";
import { safeLine } from "./phone";

/**
 * Staff accounts. The only way anyone other than Krasis gets an account: the brand's owner
 * makes an invite code (single use, expires, tied to the brand, can be revoked) and the
 * staff member uses it to choose their own username and password. The owner decides what
 * each staff member can see or change, within the brand's plan, and can pause or remove
 * them at any time. Codes are stored only as a keyed hash.
 */

const uuid = z.uuid();
const MAX_STAFF = 50;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I

function newCode(): string {
  let s = "";
  for (let i = 0; i < 16; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s.match(/.{4}/g)!.join("-");
}
function normCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
function hashCode(raw: string): string {
  const pepper = env().AUTH_PEPPER;
  if (!pepper) throw new HttpError(503, "not_configured", "Sign-in isn't set up on the server yet.");
  return createHmac("sha256", pepper).update(`krasis-one:invite:${normCode(raw)}`).digest("hex");
}

async function ownerOf(req: Request, businessId: string) {
  const user = await requireUser(req);
  const m = await requireOwner(user.id, businessId);
  requireFeature(m, "team");
  return { user, m };
}

/* ── GET /api/team?businessId=… ──────────────────────────────────────────────────── */
export async function teamList(req: Request) {
  const businessId = uuid.parse(new URL(req.url).searchParams.get("businessId"));
  await ownerOf(req, businessId);
  const rows = check(await db().from("members").select("user_id, access, status, created_at").eq("business_id", businessId).eq("role", "staff"), "team") as {
    user_id: string;
    access: Record<string, string>;
    status: string;
    created_at: string;
  }[];
  const accts = rows.length
    ? (check(await db().from("accounts").select("user_id, username, display_name, status, last_sign_in_at").in("user_id", rows.map((r) => r.user_id)), "accounts") as {
        user_id: string;
        username: string;
        display_name: string | null;
        status: string;
        last_sign_in_at: string | null;
      }[])
    : [];
  const byId = new Map(accts.map((a) => [a.user_id, a]));
  const staff = (
    await Promise.all(
      rows.map(async (r) => {
        const a = byId.get(r.user_id);
        if (!a) return null;
        const devices = await sessionsOf(r.user_id).catch(() => []);
        return { userId: r.user_id, username: a.username, displayName: a.display_name, access: r.access, paused: r.status === "suspended", accountOff: a.status !== "active", lastSignInAt: a.last_sign_in_at, devices: devices.length, joinedAt: r.created_at };
      }),
    )
  ).filter((x) => x !== null);
  const invites = check(
    await db().from("staff_invites").select("id, note, access, created_at, expires_at, used_at, revoked_at").eq("business_id", businessId).order("created_at", { ascending: false }).limit(30),
    "invites",
  ) as { id: string; note: string | null; access: Record<string, string>; created_at: string; expires_at: string; used_at: string | null; revoked_at: string | null }[];
  const now = Date.now();
  return json(req, {
    staff: staff.sort((x, y) => x.username.localeCompare(y.username)),
    invites: invites.map((i) => ({ id: i.id, note: i.note, access: i.access, createdAt: i.created_at, expiresAt: i.expires_at, state: i.used_at ? "used" : i.revoked_at ? "revoked" : new Date(i.expires_at).getTime() < now ? "expired" : "open" })),
    max: MAX_STAFF,
  });
}

/* ── POST /api/team/invite ───────────────────────────────────────────────────────── */
const inviteBody = z.object({ businessId: uuid, access: z.record(z.string(), z.string()).optional(), hours: z.union([z.literal(24), z.literal(72), z.literal(168)]).default(72), note: z.string().trim().max(120).optional() });

export async function teamInvite(req: Request) {
  const b = inviteBody.parse(parseJson(await readBody(req, 2048)));
  const { user, m } = await ownerOf(req, b.businessId);
  await rateLimit(`invite:${user.id}`, 30, 3600);
  const { count } = await db().from("members").select("user_id", { count: "exact", head: true }).eq("business_id", b.businessId).eq("role", "staff");
  if ((count ?? 0) >= MAX_STAFF) throw new HttpError(422, "team_full", `A brand can have up to ${MAX_STAFF} staff accounts.`);
  const access = cleanAccess(b.access ?? DEFAULT_STAFF_ACCESS, m.features);
  const code = newCode();
  const expires = new Date(Date.now() + b.hours * 3_600_000).toISOString();
  const row = check(
    await db().from("staff_invites").insert({ business_id: b.businessId, code_hash: hashCode(code), access, note: b.note ? safeLine(b.note, 120) : null, created_by: user.id, expires_at: expires }).select("id").single(),
    "invite",
  ) as { id: string };
  await audit(b.businessId, user.id, "staff_invite_created", { invite: row.id, hours: b.hours });
  // The code is shown this once; only its hash is kept.
  return json(req, { id: row.id, code, expiresAt: expires, access }, 201);
}

const revokeBody = z.object({ businessId: uuid, id: uuid });
export async function teamRevoke(req: Request) {
  const b = revokeBody.parse(parseJson(await readBody(req, 512)));
  const { user } = await ownerOf(req, b.businessId);
  check(await db().from("staff_invites").update({ revoked_at: new Date().toISOString() }).eq("id", b.id).eq("business_id", b.businessId).is("used_at", null), "invite");
  await audit(b.businessId, user.id, "staff_invite_revoked", { invite: b.id });
  return json(req, { ok: true });
}

/* ── POST /api/team/update ───────────────────────────────────────────────────────── */
const updateBody = z.discriminatedUnion("action", [
  z.object({ action: z.literal("access"), businessId: uuid, userId: uuid, access: z.record(z.string(), z.string()) }),
  z.object({ action: z.literal("pause"), businessId: uuid, userId: uuid }),
  z.object({ action: z.literal("resume"), businessId: uuid, userId: uuid }),
  z.object({ action: z.literal("sign_out"), businessId: uuid, userId: uuid }),
  z.object({ action: z.literal("remove"), businessId: uuid, userId: uuid }),
]);

export async function teamUpdate(req: Request) {
  const b = updateBody.parse(parseJson(await readBody(req, 2048)));
  const { user, m } = await ownerOf(req, b.businessId);
  await rateLimit(`team:${user.id}`, 60, 3600);
  const target = check(await db().from("members").select("role").eq("business_id", b.businessId).eq("user_id", b.userId).maybeSingle(), "membership") as { role: string } | null;
  if (!target || target.role !== "staff") throw new HttpError(404, "no_staff", "That person isn't on your team.");
  const done = async (action: string) => {
    await audit(b.businessId, user.id, action, { staff: b.userId });
    return json(req, { ok: true });
  };
  switch (b.action) {
    case "access": {
      const access = cleanAccess(b.access, m.features);
      check(await db().from("members").update({ access }).eq("business_id", b.businessId).eq("user_id", b.userId), "membership");
      return done("staff_access_changed");
    }
    case "pause":
      check(await db().from("members").update({ status: "suspended" }).eq("business_id", b.businessId).eq("user_id", b.userId), "membership");
      await db().rpc("revoke_sessions", { p_user: b.userId });
      return done("staff_paused");
    case "resume":
      check(await db().from("members").update({ status: "active" }).eq("business_id", b.businessId).eq("user_id", b.userId), "membership");
      return done("staff_resumed");
    case "sign_out":
      await db().rpc("revoke_sessions", { p_user: b.userId });
      return done("staff_signed_out");
    case "remove": {
      await db().rpc("revoke_sessions", { p_user: b.userId });
      const r = await db().auth.admin.deleteUser(b.userId);
      if (r.error) throw new HttpError(500, "server_error", "Couldn't remove them. Try again.");
      return done("staff_removed");
    }
  }
}

/* ── POST /api/team/join: a staff member uses their invite code ──────────────────── */
const joinBody = z.object({
  code: z.string().trim().min(16).max(40),
  username: z.string().trim().toLowerCase().regex(USERNAME, "3–32 letters, numbers, dots, dashes or underscores"),
  displayName: z.string().trim().min(1).max(120),
  password: z.string().min(1).max(256),
  terms: z.string().max(20),
  privacy: z.string().max(20),
});

const BAD_CODE = () => new HttpError(404, "bad_code", "That invite code isn't valid. It may have expired or been used. Ask the owner for a new one.");

export async function teamJoin(req: Request) {
  const ip = (req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim().slice(0, 64);
  await rateLimit(`join-ip:${ip}`, 10, 3600);
  const b = joinBody.parse(parseJson(await readBody(req, 2048)));
  const legal = await currentLegal();
  if (b.terms !== legal.terms || b.privacy !== legal.privacy) throw new HttpError(409, "legal_changed", "The terms were just updated. Reload and read the new version.");
  const now = new Date().toISOString();
  // Claim the code first (atomically), so it can only ever be used once.
  const claimed = check(
    await db().from("staff_invites").update({ used_at: now }).eq("code_hash", hashCode(b.code)).is("used_at", null).is("revoked_at", null).gt("expires_at", now).select("id, business_id, access").maybeSingle(),
    "invite",
  ) as { id: string; business_id: string; access: Record<string, string> } | null;
  if (!claimed) throw BAD_CODE();
  const release = () => db().from("staff_invites").update({ used_at: null }).eq("id", claimed.id);
  try {
    const biz = check(await db().from("businesses").select("name, features").eq("id", claimed.business_id).single(), "business") as { name: string; features: string[] };
    if (!biz.features.includes("team")) throw BAD_CODE();
    const taken = check(await db().from("accounts").select("user_id").eq("username", b.username).maybeSingle(), "account");
    if (taken) throw new HttpError(409, "taken", "That username is taken. Try another.");
    await assertGoodPassword(b.password, [b.username, biz.name, ...biz.name.split(/\s+/)]);
    const made = await db().auth.admin.createUser({ email: loginEmail(b.username), password: b.password, email_confirm: true });
    if (made.error || !made.data.user) throw new HttpError(500, "server_error", "Couldn't create your login. Try again.");
    const uid = made.data.user.id;
    try {
      check(await db().from("accounts").insert({ user_id: uid, username: b.username, display_name: safeLine(b.displayName, 120), business_id: claimed.business_id, status: "active", must_change_password: false, password_changed_at: now, last_sign_in_at: now }), "account");
      check(await db().from("members").insert({ business_id: claimed.business_id, user_id: uid, role: "staff", access: cleanAccess(claimed.access, biz.features) }), "membership");
      check(await db().from("legal_acceptances").insert([{ user_id: uid, doc: "terms", version: b.terms }, { user_id: uid, doc: "privacy", version: b.privacy }]), "acceptance");
    } catch (e) {
      await db().auth.admin.deleteUser(uid);
      throw e;
    }
    await db().from("staff_invites").update({ used_by: uid }).eq("id", claimed.id);
    const ua = req.headers.get("user-agent");
    const s = await authClient(ua).auth.signInWithPassword({ email: loginEmail(b.username), password: b.password });
    await audit(claimed.business_id, uid, "staff_joined", { invite: claimed.id, device: deviceLabel(ua) });
    await audit(claimed.business_id, uid, "signed_in", { device: deviceLabel(ua) });
    return json(req, { ok: true, session: s.data.session ? { access_token: s.data.session.access_token, refresh_token: s.data.session.refresh_token, expires_at: s.data.session.expires_at ?? null } : null }, 201);
  } catch (e) {
    await release();
    throw e;
  }
}
