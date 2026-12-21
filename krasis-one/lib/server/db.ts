import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env, ready } from "./env";
import { HttpError } from "./http";

let admin: SupabaseClient | null = null;

/**
 * The server's database client. It uses the service role, so it bypasses row-level
 * security: every caller must check membership first (see auth.ts). Never import this
 * from browser code — `server-only` makes that a build error.
 */
export function db(): SupabaseClient {
  if (!ready.db()) throw new HttpError(503, "not_configured", "The server isn't connected to its database yet.");
  admin ??= createClient(env().SUPABASE_URL!, env().SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { "x-client-info": "krasis-one-server" } },
  });
  return admin;
}

/** Throw on a database error without echoing its text to the caller. */
export function check<T>(res: { data: T; error: { code?: string; message: string } | null }, what: string): T {
  if (res.error) {
    if (res.error.code === "23505") throw new HttpError(409, "exists", `That ${what} already exists.`);
    console.error(`db error (${what}):`, res.error.code ?? "", res.error.message.slice(0, 160));
    throw new HttpError(500, "db_error", "Couldn't save that. Try again.");
  }
  return res.data;
}
