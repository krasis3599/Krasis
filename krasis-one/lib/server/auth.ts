import "server-only";
import type { User } from "@supabase/supabase-js";
import { check, db } from "./db";
import { HttpError } from "./http";
import { atLeast, levelFor, type Access, type Area, type Feature, type Level } from "@/lib/plans";

/** The signed-in user from the `Authorization: Bearer <access token>` header, checked with Supabase Auth. */
export async function requireUser(req: Request): Promise<User> {
  const h = req.headers.get("authorization") ?? "";
  const m = /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(h);
  if (!m) throw new HttpError(401, "signed_out", "Sign in first.");
  const { data, error } = await db().auth.getUser(m[1]);
  if (error || !data.user) throw new HttpError(401, "signed_out", "Your session has ended. Sign in again.");
  await assertSecondStep(data.user.id, aalOf(m[1]!));
  await assertSession(data.user.id, m[1]!);
  // Invite-only accounts: switched-off accounts, and ones still on their one-time password, get nothing.
  const acct = check(await db().from("accounts").select("status, must_change_password").eq("user_id", data.user.id).maybeSingle(), "account") as { status: string; must_change_password: boolean } | null;
  if (!acct || acct.status !== "active") throw new HttpError(403, "account_off", "This account isn't active. Ask Krasis.");
  if (acct.must_change_password) throw new HttpError(403, "set_password", "Set your own password first.");
  await assertAccepted(data.user.id);
  return data.user;
}

/** The session must still exist and, for an owner, be one of their newest 9 (the device limit),
 *  even if it was made straight against Supabase Auth rather than through this server. */
export async function assertSession(userId: string, token: string) {
  let sid: string | null = null;
  try {
    sid = (JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { session_id?: string }).session_id ?? null;
  } catch {}
  if (!sid || !/^[0-9a-f-]{36}$/i.test(sid)) throw new HttpError(401, "signed_out", "Your session has ended. Sign in again.");
  const { data, error } = await db().rpc("session_allowed", { p_user: userId, p_session: sid });
  if (error) {
    console.error("session check failed:", error.code ?? "");
    throw new HttpError(503, "busy", "Please try again in a moment.");
  }
  if (data !== true) throw new HttpError(401, "device_limit", "This device was signed out. Sign in again (an owner can use up to 9 devices at once).");
}

/** The assurance level in an access token Supabase has already verified ("aal1" or "aal2"). */
export function aalOf(token: string): string {
  try {
    return (JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { aal?: string }).aal ?? "aal1";
  } catch {
    return "aal1";
  }
}

/** Accounts with two-step sign-in switched on must have used it for this session. */
export async function assertSecondStep(userId: string, aal: string) {
  if (aal === "aal2") return;
  const { data, error } = await db().auth.admin.mfa.listFactors({ userId });
  if (error) {
    console.error("factor check failed:", error.status ?? "");
    throw new HttpError(503, "busy", "Please try again in a moment.");
  }
  if (data.factors.some((f) => f.status === "verified")) throw new HttpError(403, "needs_code", "Enter the code from your authenticator app.");
}

export type Role = "owner" | "staff";
export type Membership = { role: Role; access: Access; features: string[] };

/** The terms and privacy policy in force must be accepted before anything opens. */
export async function assertAccepted(userId: string) {
  const { data, error } = await db().rpc("accepted_legal", { p_user: userId });
  if (error) {
    console.error("terms check failed:", error.code ?? "");
    throw new HttpError(503, "busy", "Please try again in a moment.");
  }
  if (data !== true) throw new HttpError(403, "needs_terms", "Please read and accept the terms and privacy policy first.");
}

/** The user's membership of the business (active only), with the brand's features. */
export async function membership(userId: string, businessId: string): Promise<Membership> {
  const row = check(
    await db().from("members").select("role, access, status, businesses!inner(features)").eq("business_id", businessId).eq("user_id", userId).maybeSingle(),
    "membership",
  ) as { role: Role; access: Access | null; status: string; businesses: { features: string[] } | { features: string[] }[] } | null;
  if (!row) throw new HttpError(403, "forbidden", "You don't have access to that business.");
  if (row.status !== "active") throw new HttpError(403, "suspended", "Your access to this brand is paused. Ask the owner.");
  const b = Array.isArray(row.businesses) ? row.businesses[0] : row.businesses;
  return { role: row.role, access: row.access ?? {}, features: b?.features ?? [] };
}

/** Needs at least `level` on `area` (owners have every area their plan includes). */
export async function requireArea(userId: string, businessId: string, area: Area, level: Level): Promise<Membership> {
  const m = await membership(userId, businessId);
  if (!atLeast(levelFor(m.role, m.access, m.features, area), level))
    throw new HttpError(403, level === "view" ? "no_access" : "view_only", level === "view" ? "You don't have access to this part of the app." : "You can look but not change this. Ask the owner.");
  return m;
}

export async function requireOwner(userId: string, businessId: string): Promise<Membership> {
  const m = await membership(userId, businessId);
  if (m.role !== "owner") throw new HttpError(403, "owner_only", "Only the owner can change this.");
  return m;
}

/** The brand's plan must include the feature. */
export function requireFeature(m: { features: string[] }, f: Feature) {
  if (!m.features.includes(f)) throw new HttpError(403, "not_in_plan", "That isn't in your plan. Contact Krasis to add it.");
}

/** Brand features without a member check (webhooks, schedule). */
export async function brandFeatures(businessId: string): Promise<string[]> {
  const r = check(await db().from("businesses").select("features").eq("id", businessId).maybeSingle(), "business") as { features: string[] } | null;
  return r?.features ?? [];
}

/** @deprecated use requireArea / requireOwner */
export async function requireMember(userId: string, businessId: string, need?: Role): Promise<Role> {
  const m = need === "owner" ? await requireOwner(userId, businessId) : await membership(userId, businessId);
  return m.role;
}

/** Fixed-window rate limit kept in the database, so it holds across server instances. */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const { data, error } = await db().rpc("hit_rate_limit", { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
  if (error) {
    console.error("rate limit check failed:", error.code ?? "");
    throw new HttpError(503, "busy", "Please try again in a moment.");
  }
  if (data !== true) throw new HttpError(429, "slow_down", "Too many requests. Wait a minute and try again.");
}

/** Append to the audit log. Never put message bodies, tokens or keys in `detail`. */
export async function audit(businessId: string | null, userId: string | null, action: string, detail: Record<string, unknown> = {}) {
  const { error } = await db().from("audit_log").insert({ business_id: businessId, user_id: userId, action, detail });
  if (error) console.error("audit write failed:", error.code ?? "");
}
