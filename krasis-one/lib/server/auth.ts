import "server-only";
import type { User } from "@supabase/supabase-js";
import { check, db } from "./db";
import { HttpError } from "./http";

/** The signed-in user from the `Authorization: Bearer <access token>` header, checked with Supabase Auth. */
export async function requireUser(req: Request): Promise<User> {
  const h = req.headers.get("authorization") ?? "";
  const m = /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(h);
  if (!m) throw new HttpError(401, "signed_out", "Sign in first.");
  const { data, error } = await db().auth.getUser(m[1]);
  if (error || !data.user) throw new HttpError(401, "signed_out", "Your session has ended. Sign in again.");
  return data.user;
}

export type Role = "owner" | "staff";

/** The user's role in the business, or a 403 if they aren't a member. */
export async function requireMember(userId: string, businessId: string, need?: Role): Promise<Role> {
  const row = check(await db().from("members").select("role").eq("business_id", businessId).eq("user_id", userId).maybeSingle(), "membership") as { role: Role } | null;
  if (!row) throw new HttpError(403, "forbidden", "You don't have access to that business.");
  if (need === "owner" && row.role !== "owner") throw new HttpError(403, "owner_only", "Only the owner can change this.");
  return row.role;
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
