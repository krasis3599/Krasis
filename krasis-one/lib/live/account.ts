"use client";

import { create } from "zustand";
import { ApiError, call, loadConfig, supabase } from "./client";

/**
 * The signed-in account, for the app and (separately) the admin panel.
 *
 * Sign-in only happens through the server (username + password, counted and rate limited);
 * the browser never talks to Supabase Auth with a password. The server hands back a session,
 * which supabase-js keeps and refreshes. Two-step codes (TOTP) are checked by Supabase Auth.
 */
export type Who = "k1-auth" | "k1-admin-auth";

export type AccountInfo = {
  username: string;
  displayName: string | null;
  isAdmin: boolean;
  mustChangePassword: boolean;
  lastSignInAt: string | null;
  passwordChangedAt: string | null;
};
export type BrandInfo = { id: string; name: string; city: string | null; plan: string; features: string[] };
export type Role = "owner" | "staff" | null;
/** Who this person is inside their brand: owner (everything in the plan) or staff (per area). */
export type Seat = { role: Role; access: Record<string, string>; session: string | null; deviceLimit: number | null };
type Me = { account: AccountInfo; business: BrandInfo | null; aal: string; role: Role; access: Record<string, string>; session: string | null; deviceLimit: number | null; legal: { accepted: boolean; versions: { terms: string; privacy: string } } };

export type AccountState =
  | { phase: "loading" }
  | { phase: "off"; reason: string }
  | { phase: "signed_out"; notice?: string }
  | { phase: "needs_code" }
  | { phase: "accept"; versions: { terms: string; privacy: string }; again: boolean }
  | { phase: "set_password"; account: AccountInfo; business: BrandInfo | null }
  | { phase: "ready"; account: AccountInfo; business: BrandInfo | null; aal: string; twoStep: boolean; seat: Seat };

type Store = {
  state: AccountState;
  refresh: () => Promise<void>;
  signIn: (username: string, password: string) => Promise<void>;
  verifyCode: (code: string) => Promise<void>;
  setPassword: (next: string, current?: string) => Promise<void>;
  accept: (versions: { terms: string; privacy: string }) => Promise<void>;
  join: (b: { code: string; username: string; displayName: string; password: string; terms: string; privacy: string }) => Promise<void>;
  signOut: (notice?: string) => Promise<void>;
};

type SessionOut = { access_token: string; refresh_token: string; expires_at: number | null };

async function token(who: Who) {
  const sb = await supabase(who);
  return sb ? (await sb.auth.getSession()).data.session?.access_token : undefined;
}

function makeStore(who: Who) {
  return create<Store>((set, get) => ({
    state: { phase: "loading" },

    async refresh() {
      const cfg = await loadConfig();
      const sb = await supabase(who);
      if (!cfg.live || !sb) return set({ state: { phase: "off", reason: "Sign-in isn't available right now. Check your connection and try again." } });
      const { data } = await sb.auth.getSession();
      if (!data.session) return set({ state: { phase: "signed_out", notice: get().state.phase === "signed_out" ? (get().state as { notice?: string }).notice : undefined } });
      const lvl = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (lvl.data && lvl.data.nextLevel === "aal2" && lvl.data.currentLevel !== "aal2") return set({ state: { phase: "needs_code" } });
      try {
        const me = await call<Me>("/api/auth/me", undefined, data.session.access_token);
        // Terms first: nothing else happens until the current versions are accepted.
        if (!me.legal.accepted) return set({ state: { phase: "accept", versions: me.legal.versions, again: !me.account.mustChangePassword } });
        if (me.account.mustChangePassword) return set({ state: { phase: "set_password", account: me.account, business: me.business } });
        const f = await sb.auth.mfa.listFactors();
        const twoStep = Boolean(f.data?.totp.some((x) => x.status === "verified"));
        set({ state: { phase: "ready", account: me.account, business: me.business, aal: me.aal, twoStep, seat: { role: me.role, access: me.access ?? {}, session: me.session, deviceLimit: me.deviceLimit } } });
      } catch (e) {
        if (e instanceof ApiError && e.code === "needs_code") return set({ state: { phase: "needs_code" } });
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return get().signOut(e.status === 403 ? e.message : "Your session ended. Sign in again.");
        set({ state: { phase: "off", reason: e instanceof Error ? e.message : "Couldn't reach the server." } });
      }
    },

    async signIn(username, password) {
      const sb = await supabase(who);
      if (!sb) throw new ApiError(503, "off", "Sign-in isn't available right now.");
      const r = await call<{ session: SessionOut }>("/api/auth/sign-in", { username, password });
      const { error } = await sb.auth.setSession({ access_token: r.session.access_token, refresh_token: r.session.refresh_token });
      if (error) throw new ApiError(500, "session", "Couldn't start your session. Try again.");
      await get().refresh();
    },

    async verifyCode(code) {
      const sb = await supabase(who);
      if (!sb) throw new ApiError(503, "off", "Sign-in isn't available right now.");
      const f = await sb.auth.mfa.listFactors();
      const factor = f.data?.totp.find((x) => x.status === "verified");
      if (!factor) return get().refresh();
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
      if (error) throw new ApiError(401, "bad_code", "That code didn't work. Codes change every 30 seconds — try the newest one.");
      await get().refresh();
    },

    async setPassword(next, current) {
      const sb = await supabase(who);
      const t = await token(who);
      if (!sb || !t) throw new ApiError(401, "signed_out", "Sign in first.");
      const r = await call<{ session: SessionOut | null }>("/api/auth/password", { next, ...(current ? { current } : {}) }, t);
      // The server signed every device out and handed this one a fresh session.
      if (r.session) await sb.auth.setSession({ access_token: r.session.access_token, refresh_token: r.session.refresh_token });
      else await sb.auth.signOut({ scope: "local" });
      await get().refresh();
    },

    async accept(versions) {
      const t = await token(who);
      if (!t) throw new ApiError(401, "signed_out", "Sign in first.");
      await call("/api/auth/accept", versions, t);
      await get().refresh();
    },

    async join(b) {
      const sb = await supabase(who);
      if (!sb) throw new ApiError(503, "off", "Sign-in isn't available right now.");
      const r = await call<{ session: SessionOut }>("/api/team/join", b);
      const { error } = await sb.auth.setSession({ access_token: r.session.access_token, refresh_token: r.session.refresh_token });
      if (error) throw new ApiError(500, "session", "Couldn't start your session. Try again.");
      await get().refresh();
    },

    async signOut(notice) {
      const sb = await supabase(who);
      if (sb) await sb.auth.signOut({ scope: "local" }).catch(() => undefined);
      set({ state: { phase: "signed_out", notice } });
    },
  }));
}

export const useAccount = makeStore("k1-auth");
export const useAdminAccount = makeStore("k1-admin-auth");

/** Sign out of every device (the server revokes all sessions), then this one. */
export async function signOutEverywhere(who: Who = "k1-auth") {
  const sb = await supabase(who);
  if (sb) await sb.auth.signOut({ scope: "global" }).catch(() => undefined);
}

/** Simple, local strength hints shown while typing (the server has the final say). */
export function passwordHints(pw: string, avoid: string[]): { ok: boolean; label: string }[] {
  const low = pw.toLowerCase();
  return [
    { ok: pw.length >= 12, label: "At least 12 characters" },
    { ok: new Set(pw).size >= 5 && !/^(.)\1+$/.test(pw), label: "Not one repeated character" },
    { ok: pw.length > 0 && !avoid.some((a) => a.length >= 3 && low.includes(a.toLowerCase())), label: "Not your username or brand" },
    { ok: pw.length > 0 && !/^\s|\s$/.test(pw), label: "No space at the start or end" },
  ];
}

/** A rough 0–4 score for the meter: length and variety. */
export function strength(pw: string): number {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 12) s++;
  if (pw.length >= 16) s++;
  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (kinds >= 2) s++;
  if (kinds >= 3 || pw.length >= 20) s++;
  return pw.length < 12 ? Math.min(s, 1) : s;
}
