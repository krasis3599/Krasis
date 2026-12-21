"use client";

import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { BASE } from "@/lib/base";

/**
 * Live messaging: real email and WhatsApp through the Krasis One server.
 *
 * The browser only ever holds public values (the Supabase URL and anon key, fetched from
 * the server's /api/config) and the signed-in user's own session. Row-level security lets
 * it read that user's businesses only; every write goes through the server, which checks
 * the session again. With no server or no Supabase set up, the app stays on demo data.
 */
export const API_BASE = process.env.NEXT_PUBLIC_AGENT_URL ?? "";

export type LiveConfig = {
  live: boolean;
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  server: { email: boolean; emailTestMode?: boolean; emailInbound: boolean; whatsapp: boolean };
};

const OFF: LiveConfig = { live: false, supabaseUrl: null, supabaseAnonKey: null, server: { email: false, emailInbound: false, whatsapp: false } };
let configPromise: Promise<LiveConfig> | null = null;
let client: SupabaseClient | null = null;

export function loadConfig(): Promise<LiveConfig> {
  configPromise ??= (async () => {
    if (typeof window === "undefined" || (!API_BASE && BASE)) return OFF;
    try {
      const r = await fetch(`${API_BASE}/api/config`, { cache: "no-store", credentials: "omit" });
      if (!r.ok) return OFF;
      const c = (await r.json()) as LiveConfig;
      return c && typeof c.live === "boolean" ? c : OFF;
    } catch {
      return OFF;
    }
  })();
  return configPromise;
}

export async function supabase(): Promise<SupabaseClient | null> {
  if (client) return client;
  const c = await loadConfig();
  if (!c.live || !c.supabaseUrl || !c.supabaseAnonKey) return null;
  client = createClient(c.supabaseUrl, c.supabaseAnonKey, {
    // PKCE: a sign-in link only works in the browser that asked for it.
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce", storageKey: "k1-auth" },
  });
  return client;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Call the Krasis One server as the signed-in user. */
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const sb = await supabase();
  const token = sb ? (await sb.auth.getSession()).data.session?.access_token : undefined;
  if (!token) throw new ApiError(401, "signed_out", "Sign in first (Settings → Live messaging).");
  let r: Response;
  try {
    r = await fetch(`${API_BASE}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      credentials: "omit",
    });
  } catch {
    throw new ApiError(0, "offline", "Couldn't reach the server. Check your connection.");
  }
  const data = (await r.json().catch(() => ({}))) as { error?: string; message?: string };
  if (!r.ok) throw new ApiError(r.status, data.error ?? "error", data.message ?? "Something went wrong. Try again.");
  return data as T;
}

/** The live config (null while loading). */
export function useLiveConfig(): LiveConfig | null {
  const [c, setC] = useState<LiveConfig | null>(null);
  useEffect(() => {
    let on = true;
    loadConfig().then((v) => on && setC(v));
    return () => {
      on = false;
    };
  }, []);
  return c;
}

/** The signed-in session: undefined while loading, null when signed out. */
export function useSession(): Session | null | undefined {
  const [s, setS] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    let on = true;
    let unsub: (() => void) | undefined;
    supabase().then(async (sb) => {
      if (!on) return;
      if (!sb) return setS(null);
      const { data } = await sb.auth.getSession();
      if (on) setS(data.session);
      const sub = sb.auth.onAuthStateChange((_e, session) => on && setS(session));
      unsub = () => sub.data.subscription.unsubscribe();
    });
    return () => {
      on = false;
      unsub?.();
    };
  }, []);
  return s;
}
