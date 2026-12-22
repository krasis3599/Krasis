"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Activity,
  LifeBuoy,
  Building2,
  Check,
  CircleAlert,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Unlock,
  UserPlus,
  Users,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Glass } from "@/components/glass/Glass";
import { GlassButton } from "@/components/glass/GlassButton";
import { Popover } from "@/components/glass/Popover";
import { Segmented } from "@/components/glass/Segmented";
import { AdminSupport, needsYou, useSupportTickets } from "@/components/admin/AdminSupport";
import { Sheet } from "@/components/glass/Sheet";
import { Switch } from "@/components/glass/Switch";
import { TextArea, TextField } from "@/components/glass/Field";
import { useToast } from "@/components/glass/Toast";
import { AcceptStep, AuthFrame, CodeBoxes, CodeStep, NoteStep, SetPasswordStep, SignInStep, Step } from "@/components/account/AuthScreens";
import { api, ApiError, call, supabase } from "@/lib/live/client";
import { passwordHints, strength, useAdminAccount } from "@/lib/live/account";
import { usePrefs } from "@/lib/store/prefs";
import { spring } from "@/lib/motion";
import { AccessChips, AccessPicker } from "@/components/account/TeamSettings";
import { DEFAULT_STAFF_ACCESS, FEATURES, featureInfo, PRESETS, type Access, type Feature } from "@/lib/plans";
import { cn } from "@/lib/cn";

/**
 * The Krasis admin panel: a separate page (/admin) with its own session, never linked from
 * the app. Only a Krasis admin who has set their password and confirmed an authenticator
 * code this session gets in; the server checks the same on every request.
 */
const AS = "k1-admin-auth" as const;
const IDLE_MS = 15 * 60_000;
const adminApi = <T,>(path: string, body?: unknown) => api<T>(path, body, AS);

type Account = {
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
  role: "owner" | "staff" | null;
  access: Access;
  paused: boolean;
};
type Device = { id: string; device: string; signedInAt: string; lastUsedAt: string | null };
type Brand = { id: string; name: string; city: string | null; plan: string; features: string[]; contact_email: string | null; contact_phone: string | null; created_at: string };
type ChannelRow = { business_id: string; kind: "email" | "whatsapp"; display_phone: string | null; email_inbound: string | null; active: boolean };
type Overview = {
  accounts: Account[];
  devices: Record<string, Device[]>;
  businesses: Brand[];
  channels: ChannelRow[];
  twoStep: string[];
  locks: { username: string; failures: number; locked_until: string }[];
  log: { action: string; business_id: string | null; user_id: string | null; created_at: string; detail: Record<string, unknown> }[];
  mainAdminId: string | null;
  checks: { signupsOff: boolean | null; pepper: boolean; cron: boolean; email: boolean; emailTestMode: boolean; emailInbound: boolean; whatsapp: boolean };
};

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "Never";

/* ── Gate ──────────────────────────────────────────────────────────────────────────── */

export function AdminApp() {
  const state = useAdminAccount((s) => s.state);
  const refresh = useAdminAccount((s) => s.refresh);
  const signIn = useAdminAccount((s) => s.signIn);
  const verifyCode = useAdminAccount((s) => s.verifyCode);
  const setPassword = useAdminAccount((s) => s.setPassword);
  const signOut = useAdminAccount((s) => s.signOut);
  const accept = useAdminAccount((s) => s.accept);
  const [setup, setSetup] = useState<{ needsSetup: boolean; setupEnabled: boolean } | null>(null);

  const load = useCallback(async () => {
    try {
      setSetup(await call<{ needsSetup: boolean; setupEnabled: boolean }>("/api/admin/state"));
    } catch {
      setSetup({ needsSetup: false, setupEnabled: false });
    }
    await refresh();
  }, [refresh]);

  useEffect(() => {
    void Promise.resolve(usePrefs.persist.rehydrate());
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // Anyone who isn't an admin is signed straight back out of this page.
  useEffect(() => {
    if ((state.phase === "ready" || state.phase === "set_password") && !state.account.isAdmin) void signOut("This page is for Krasis admins only.");
  }, [state, signOut]);

  const signedIn = state.phase === "ready" || state.phase === "needs_code" || state.phase === "set_password" || state.phase === "accept";
  useIdle(signedIn, () => void signOut("Signed out after 15 minutes without activity."));

  if (state.phase === "ready" && state.account.isAdmin && state.aal === "aal2") return <Console username={state.account.username} />;

  return (
    <AuthFrame badge="Admin" footer={<><Lock className="mr-1 inline size-3 align-[-1px]" />Krasis staff only. Every action here is logged.</>}>
      {(state.phase === "loading" || !setup) && <NoteStep key="loading" id="loading" title="One moment…" />}
      {setup && state.phase === "off" && <NoteStep key="off" id="off" title="Can't reach the server" text={state.reason} action={<GlassButton variant="primary" size="md" onClick={() => void load()}>Try again</GlassButton>} />}
      {setup && state.phase === "signed_out" && setup.needsSetup && <SetupStep key="setup" enabled={setup.setupEnabled} onDone={() => void load()} />}
      {setup && state.phase === "signed_out" && !setup.needsSetup && <SignInStep key="sign-in" onSignIn={signIn} notice={state.notice} title="Krasis admin" sub="Sign in with your admin username and password." />}
      {state.phase === "accept" && <AcceptStep key="accept" versions={state.versions} again={state.again} onAccept={accept} onCancel={() => void signOut()} />}
      {state.phase === "needs_code" && <CodeStep key="code" onVerify={verifyCode} onCancel={() => void signOut()} />}
      {state.phase === "set_password" && state.account.isAdmin && <SetPasswordStep key="set" account={state.account} business={state.business} onSave={(n) => setPassword(n)} onCancel={() => void signOut()} />}
      {state.phase === "ready" && state.account.isAdmin && state.aal !== "aal2" && <EnrollStep key="enroll" onDone={() => void refresh()} onCancel={() => void signOut()} />}
    </AuthFrame>
  );
}

function useIdle(on: boolean, onIdle: () => void) {
  const last = useRef(0);
  const cb = useRef(onIdle);
  useEffect(() => {
    cb.current = onIdle;
  });
  useEffect(() => {
    if (!on) return;
    last.current = Date.now();
    const bump = () => (last.current = Date.now());
    const evs = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    for (const e of evs) window.addEventListener(e, bump, { passive: true });
    const t = setInterval(() => Date.now() - last.current > IDLE_MS && cb.current(), 20_000);
    return () => {
      for (const e of evs) window.removeEventListener(e, bump);
      clearInterval(t);
    };
  }, [on]);
}

/** First run only: create the Krasis admin with the setup code kept in Vercel. */
function SetupStep({ enabled, onDone }: { enabled: boolean; onDone: () => void }) {
  const [f, setF] = useState({ code: "", username: "krasis", password: "", again: "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const hints = passwordHints(f.password, [f.username, "krasis"]);
  if (!enabled)
    return (
      <NoteStep
        id="setup-off"
        title="Admin setup is locked"
        text="Add ADMIN_SETUP_CODE to the server's environment in Vercel, redeploy, then reload this page."
      />
    );
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (f.password !== f.again) return setProblem("The two passwords don't match.");
    if (!hints.every((h) => h.ok)) return setProblem("The password doesn't meet the rules yet.");
    setBusy(true);
    setProblem(null);
    try {
      await call("/api/admin/setup", { code: f.code.trim(), username: f.username.trim().toLowerCase(), password: f.password, brand: "Krasis" });
      onDone();
    } catch (err) {
      setProblem(err instanceof ApiError ? err.message : "Something went wrong.");
    }
    setBusy(false);
  };
  return (
    <Step id="setup">
      <form onSubmit={submit} className="space-y-3.5" noValidate>
        <div>
          <h1 className="k1-serif text-[32px] leading-[1.05] text-ink">Set up Krasis admin</h1>
          <p className="mt-2 text-13 text-ink-2">This works once. Use the setup code from Vercel → krasis-one-agent → Settings → Environment Variables → ADMIN_SETUP_CODE.</p>
        </div>
        <TextField label="Setup code" type="password" autoComplete="off" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
        <TextField label="Admin username" autoComplete="username" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} />
        <TextField label="Your password" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <TextField label="Type it again" type="password" autoComplete="new-password" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} />
        <ul className="grid gap-1 text-12">
          {hints.map((h) => (
            <li key={h.label} className={h.ok ? "text-ink" : "text-ink-3"}>
              {h.ok ? "✓" : "·"} {h.label}
            </li>
          ))}
        </ul>
        {problem && <p role="status" className="text-13 text-danger">{problem}</p>}
        <GlassButton type="submit" variant="primary" size="lg" wide className="w-full" loading={busy}>
          Create admin
        </GlassButton>
        <p className="text-12 text-ink-3">Next you&apos;ll link an authenticator app. The admin panel always needs both.</p>
      </form>
    </Step>
  );
}

/** Admins must use an authenticator app: link one now. */
function EnrollStep({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [factor, setFactor] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      const sb = await supabase(AS);
      if (!sb) return;
      const list = await sb.auth.mfa.listFactors();
      for (const f of list.data?.all ?? []) if (f.status !== "verified") await sb.auth.mfa.unenroll({ factorId: f.id });
      const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: `Krasis admin ${new Date().toISOString().slice(0, 10)}` });
      if (error || !data) return setProblem("Couldn't start. Reload the page.");
      setFactor({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    })();
  }, []);
  const verify = async (v: string) => {
    if (!factor) return;
    const sb = await supabase(AS);
    const { error } = (await sb?.auth.mfa.challengeAndVerify({ factorId: factor.id, code: v })) ?? { error: true };
    if (error) {
      setCode("");
      return setProblem("That code didn't match. Use the newest one.");
    }
    onDone();
  };
  return (
    <Step id="enroll">
      <span className="mb-4 grid size-11 place-items-center rounded-full bg-accent/15 text-accent-text">
        <ShieldCheck className="size-5" />
      </span>
      <h1 className="k1-serif text-[30px] leading-[1.05] text-ink">Link your authenticator</h1>
      <p className="mt-2 text-13 text-ink-2">The admin panel needs a code from an authenticator app every time. Scan this with Google Authenticator, Microsoft Authenticator, 1Password or the iPhone Passwords app.</p>
      {factor ? (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={factor.qr} alt="QR code for your authenticator app" className="size-36 rounded-[12px] bg-paper p-2" />
            <div className="min-w-0">
              <p className="k1-label">Or type this key</p>
              <p className="mt-1 font-mono text-12 break-all text-ink">{factor.secret}</p>
            </div>
          </div>
          <CodeBoxes
            value={code}
            onChange={(v) => {
              setCode(v);
              setProblem(null);
              if (v.length === 6) void verify(v);
            }}
            error={Boolean(problem)}
          />
        </div>
      ) : (
        !problem && <p className="mt-5 text-12 text-ink-3">Preparing…</p>
      )}
      {problem && <p className="mt-3 text-13 text-danger">{problem}</p>}
      <GlassButton variant="ghost" size="md" className="mt-5" onClick={onCancel}>
        Sign out
      </GlassButton>
    </Step>
  );
}

/* ── Console ───────────────────────────────────────────────────────────────────────── */

function StatusChip({ a, locked }: { a: Account; locked: boolean }) {
  const [label, tone] = locked
    ? ["Locked", "bg-danger-tint text-danger"]
    : a.status === "active"
      ? a.must_change_password
        ? ["Waiting for first sign-in", "bg-warning-tint text-warning"]
        : ["Active", "bg-success-tint text-success"]
      : a.status === "inactive"
        ? ["Not activated", "bg-white/[0.07] text-ink-2"]
        : ["Switched off", "bg-white/[0.07] text-ink-3"];
  return <span className={cn("inline-flex h-5 items-center rounded-full px-2 text-11 font-medium whitespace-nowrap", tone)}>{label}</span>;
}

function Check2({ ok, label, hint }: { ok: boolean | null; label: string; hint?: string }) {
  return (
    <span className="flex items-center gap-1.5 text-12" title={hint}>
      {ok ? <Check className="size-3.5 text-success" /> : <CircleAlert className={cn("size-3.5", ok === null ? "text-ink-3" : "text-warning")} />}
      <span className={ok ? "text-ink-2" : "text-ink"}>{label}</span>
    </span>
  );
}

function Console({ username }: { username: string }) {
  const toast = useToast();
  const signOut = useAdminAccount((s) => s.signOut);
  const [data, setData] = useState<Overview | null>(null);
  const [tab, setTab] = useState<"accounts" | "brands" | "support" | "activity">("accounts");
  const support = useSupportTickets();
  const supportWaiting = (support.rows ?? []).filter(needsYou).length;
  const [creating, setCreating] = useState(false);
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await adminApi<Overview>("/api/admin/overview"));
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return void signOut(e.message);
      toast.show({ title: "Couldn't load", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
  }, [signOut, toast]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const brands = useMemo(() => new Map((data?.businesses ?? []).map((b) => [b.id, b])), [data]);
  const locked = useMemo(() => new Set((data?.locks ?? []).map((l) => l.username)), [data]);
  const accounts = (data?.accounts ?? []).filter((a) => {
    const s = q.trim().toLowerCase();
    return !s || a.username.includes(s) || (a.display_name ?? "").toLowerCase().includes(s) || (brands.get(a.business_id ?? "")?.name ?? "").toLowerCase().includes(s);
  });
  const c = data?.checks;
  const me = data?.accounts.find((a) => a.username === username);
  const isMain = Boolean(me && data?.mainAdminId === me.user_id);

  return (
    <div className="k1-scroll fixed inset-0 overflow-y-auto">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring.gentle} className="mx-auto max-w-[1180px] px-4 pt-[max(16px,env(safe-area-inset-top))] pb-16 sm:px-6">
        <header className="flex flex-wrap items-center gap-3 py-3">
          <Logo className="h-8" priority />
          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-11 font-semibold tracking-[0.06em] text-accent-text uppercase">Admin</span>
          <span className="ml-auto flex items-center gap-2 text-12 text-ink-2">
            <ShieldCheck className="size-3.5 text-success" />@{username}
          </span>
          <GlassButton size="sm" variant="ghost" leading={<RefreshCw />} onClick={() => void load()}>
            Refresh
          </GlassButton>
          <GlassButton size="sm" variant="secondary" leading={<LogOut />} onClick={() => void signOut()}>
            Sign out
          </GlassButton>
        </header>

        {c && (
          <Glass variant="panel" radius={14} className="mt-2 flex flex-wrap gap-x-5 gap-y-2 px-4 py-3">
            <Check2 ok={c.signupsOff} label={c.signupsOff ? "Public sign-ups off" : "Turn off sign-ups in Supabase"} hint="Supabase → Authentication → Sign In / Providers → Allow new users to sign up: off" />
            <Check2 ok={c.pepper} label="Sign-in key set" />
            <Check2 ok={c.email} label={c.email ? (c.emailTestMode ? "Email on (test mode)" : "Email ready") : "Email not set up"} />
            <Check2 ok={c.emailInbound} label={c.emailInbound ? "Inbound email ready" : "Inbound email not set up"} />
            <Check2 ok={c.whatsapp} label={c.whatsapp ? "WhatsApp ready" : "WhatsApp not set up"} />
            <Check2 ok={c.cron} label={c.cron ? "Daily automations scheduled" : "Scheduler secret missing"} />
          </Glass>
        )}

        <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="k1-serif text-[40px] leading-none text-ink">Accounts &amp; brands</h1>
            <p className="mt-2 text-13 text-ink-2">Register clients, choose their features, hand them a one-time password, and look after their access.</p>
            <p className="mt-1 text-12 text-ink-3">Passwords are never stored in a readable form, so nobody (you included) can see them. You can always set a new one-time password.</p>
          </div>
          <span className="flex flex-wrap gap-2">
            {isMain && (
              <GlassButton variant="secondary" size="md" leading={<ShieldCheck />} onClick={() => setAddingAdmin(true)}>
                Add admin
              </GlassButton>
            )}
            <GlassButton variant="primary" size="md" leading={<UserPlus />} onClick={() => setCreating(true)}>
              New account
            </GlassButton>
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <div className="-mx-1 max-w-full overflow-x-auto px-1 pb-1">
          <Segmented
            ariaLabel="Section"
            value={tab}
            onChange={setTab}
            options={[
              { value: "accounts", label: <span className="flex items-center gap-1.5"><Users className="size-3.5" /> Accounts {data ? `· ${data.accounts.length}` : ""}</span> },
              { value: "brands", label: <span className="flex items-center gap-1.5"><Building2 className="size-3.5" /> Brands {data ? `· ${data.businesses.length}` : ""}</span> },
              { value: "support", label: <span className="flex items-center gap-1.5"><LifeBuoy className="size-3.5" /> Support {supportWaiting ? <span className="rounded-full bg-accent px-1.5 text-[10px] font-semibold text-accent-ink">{supportWaiting}</span> : null}</span> },
              { value: "activity", label: <span className="flex items-center gap-1.5"><Activity className="size-3.5" /> Activity</span> },
            ]}
          />
          </div>
          {tab === "accounts" && (
            <label className="flex h-8 min-w-[220px] flex-1 items-center gap-2 rounded-[10px] bg-white/[0.05] px-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] sm:max-w-xs">
              <Search className="size-3.5 text-ink-3" />
              <span className="sr-only">Search accounts</span>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="h-full flex-1 bg-transparent text-13 text-ink outline-none placeholder:text-ink-3" />
            </label>
          )}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring.soft} className="mt-4">
            {!data ? (
              <div className="k1-surface py-12 text-center text-12 text-ink-3">Loading…</div>
            ) : tab === "accounts" ? (
              <div className="k1-surface overflow-hidden p-0">
                {accounts.length === 0 ? (
                  <p className="py-12 text-center text-13 text-ink-2">No accounts match.</p>
                ) : (
                  <ul className="divide-y divide-white/[0.06]">
                    {accounts.map((a) => (
                      <AccountRow
                        key={a.user_id}
                        a={a}
                        brand={brands.get(a.business_id ?? "")}
                        brands={data.businesses}
                        twoStep={data.twoStep.includes(a.user_id)}
                        locked={locked.has(a.username)}
                        self={a.username === username}
                        manageable={isMain && a.user_id !== data.mainAdminId}
                        main={a.user_id === data.mainAdminId}
                        devices={data.devices[a.user_id] ?? []}
                        history={data.log.filter((l) => l.user_id === a.user_id && (l.action === "signed_in" || l.action === "device_limit_reached"))}
                        onChanged={load}
                      />
                    ))}
                  </ul>
                )}
              </div>
            ) : tab === "brands" ? (
              <Brands data={data} onChanged={load} />
            ) : tab === "support" ? (
              <AdminSupport rows={support.rows} error={support.error} reload={support.reload} />
            ) : (
              <div className="k1-surface p-0">
                <ul className="divide-y divide-white/[0.06]">
                  {data.log.map((l, i) => (
                    <li key={i} className="flex flex-wrap items-baseline gap-x-3 px-4 py-2.5 text-12">
                      <span className="w-32 shrink-0 text-ink-3">{when(l.created_at)}</span>
                      <span className="font-medium text-ink">{l.action.replace(/_/g, " ")}</span>
                      <span className="text-ink-2">{brands.get(l.business_id ?? "")?.name ?? ""}</span>
                      <span className="truncate text-ink-3">{typeof l.detail?.username === "string" ? `@${l.detail.username}` : ""}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
      <NewAccount open={creating} onOpenChange={setCreating} brands={data?.businesses ?? []} onDone={load} />
      <NewAdmin open={addingAdmin} onOpenChange={setAddingAdmin} onDone={load} />
    </div>
  );
}

/* ── One account ───────────────────────────────────────────────────────────────────── */

function AccountRow({
  a,
  brand,
  brands,
  twoStep,
  locked,
  self,
  manageable,
  main,
  devices,
  history,
  onChanged,
}: {
  a: Account;
  brand?: Brand;
  brands: Brand[];
  twoStep: boolean;
  locked: boolean;
  self: boolean;
  manageable: boolean;
  main: boolean;
  devices: Device[];
  history: Overview["log"];
  onChanged: () => Promise<void>;
}) {
  const toast = useToast();
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState<null | "reset" | "edit" | "delete" | "devices" | "access">(null);
  const act = async (body: Record<string, unknown>, done: string) => {
    setMenu(false);
    try {
      await adminApi("/api/admin/accounts/update", { userId: a.user_id, ...body });
      toast.show({ title: done, tone: "success" });
      await onChanged();
      return true;
    } catch (e) {
      toast.show({ title: "Didn't work", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
      return false;
    }
  };
  const item = "flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-1.5 text-left text-13 text-ink hover:bg-white/[0.07] disabled:opacity-40";
  const locked2 = a.is_admin && !self && !manageable;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <span className="min-w-[200px] flex-1">
        <span className="flex items-center gap-2">
          <span className="text-13 font-medium text-ink">@{a.username}</span>
          {a.is_admin && !main && <span className="rounded-full bg-accent/15 px-1.5 text-[10px] font-semibold text-accent-text uppercase">Admin</span>}
          {!a.is_admin && a.role && <span className={cn("rounded-full px-1.5 text-[10px] font-semibold uppercase", a.role === "owner" ? "bg-white/[0.08] text-ink" : "bg-white/[0.05] text-ink-2")}>{a.role}</span>}
          {a.paused && <span className="rounded-full bg-warning/15 px-1.5 text-[10px] font-semibold text-warning uppercase">Paused</span>}
          {twoStep && <ShieldCheck className="size-3.5 text-success" aria-label="Two-step on" />}
        </span>
        <span className="block text-12 text-ink-2">
          {a.display_name ?? "—"} · {brand?.name ?? "No brand"}
        </span>
        {a.role === "staff" && (
          <span className="mt-1 block">
            <AccessChips access={a.access} features={brand?.features ?? []} />
          </span>
        )}
        {a.note && <span className="block truncate text-12 text-ink-3">{a.note}</span>}
      </span>
      <button type="button" onClick={() => setSheet("devices")} className="flex items-center gap-1.5 rounded-full bg-white/[0.04] px-2 py-1 text-12 text-ink-2 hover:bg-white/[0.08] hover:text-ink">
        <Laptop className="size-3.5" />
        {a.role === "owner" ? `${devices.length} of 9 devices` : `${devices.length} ${devices.length === 1 ? "device" : "devices"}`}
      </button>
      <StatusChip a={a} locked={locked} />
      <span className="w-36 text-12 text-ink-3">Last in: {when(a.last_sign_in_at)}</span>
      <Popover
        open={menu}
        onOpenChange={setMenu}
        align="end"
        className="w-60 p-1.5"
        trigger={
          <button type="button" className="ml-auto grid size-8 place-items-center rounded-full text-ink-2 hover:bg-white/[0.07] hover:text-ink" aria-label={`Actions for ${a.username}`} disabled={locked2}>
            <MoreHorizontal className="size-4" />
          </button>
        }
      >
        <div className="grid">
          {a.status !== "active" ? (
            <button type="button" className={item} onClick={() => void act({ action: "activate" }, `@${a.username} activated`)}>
              <Check className="size-4 text-success" /> Activate
            </button>
          ) : (
            !self && (
              <button type="button" className={item} onClick={() => confirm(`Switch off @${a.username}? They're signed out at once.`) && void act({ action: "disable" }, `@${a.username} switched off`)}>
                <Lock className="size-4" /> Switch off
              </button>
            )
          )}
          {!self && (
            <button type="button" className={item} onClick={() => (setMenu(false), setSheet("reset"))}>
              <KeyRound className="size-4" /> New one-time password
            </button>
          )}
          {locked && (
            <button type="button" className={item} onClick={() => void act({ action: "unlock" }, `@${a.username} unlocked`)}>
              <Unlock className="size-4" /> Unlock
            </button>
          )}
          {twoStep && !self && (
            <button type="button" className={item} onClick={() => confirm(`Remove @${a.username}'s authenticator? Do this only if they lost their phone and you've confirmed it's them.`) && void act({ action: "reset_2fa" }, "Two-step reset")}>
              <ShieldCheck className="size-4" /> Reset two-step (lost phone)
            </button>
          )}
          <button type="button" className={item} onClick={() => (setMenu(false), setSheet("devices"))}>
            <Laptop className="size-4" /> Devices &amp; sign-ins
          </button>
          {a.role === "staff" && (
            <>
              <button type="button" className={item} onClick={() => (setMenu(false), setSheet("access"))}>
                <SlidersHorizontal className="size-4" /> Staff access
              </button>
              {a.paused ? (
                <button type="button" className={item} onClick={() => void act({ action: "resume" }, `@${a.username} resumed`)}>
                  <Play className="size-4" /> Resume
                </button>
              ) : (
                <button type="button" className={item} onClick={() => void act({ action: "pause" }, `@${a.username} paused`)}>
                  <Pause className="size-4" /> Pause
                </button>
              )}
            </>
          )}
          <button type="button" className={item} onClick={() => void act({ action: "sign_out" }, `@${a.username} signed out everywhere`)}>
            <LogOut className="size-4" /> Sign out everywhere
          </button>
          <button type="button" className={item} onClick={() => (setMenu(false), setSheet("edit"))}>
            <Pencil className="size-4" /> Edit details
          </button>
          {!self && (
            <button type="button" className={cn(item, "text-danger")} onClick={() => (setMenu(false), setSheet("delete"))}>
              <Trash2 className="size-4" /> Delete
            </button>
          )}
        </div>
      </Popover>
      <ResetSheet open={sheet === "reset"} onOpenChange={(o) => setSheet(o ? "reset" : null)} a={a} onSave={(password) => act({ action: "reset_password", password }, "New one-time password set")} />
      <EditSheet open={sheet === "edit"} onOpenChange={(o) => setSheet(o ? "edit" : null)} a={a} brands={brands} onSave={(patch) => act({ action: "edit", ...patch }, "Saved")} />
      <DevicesSheet open={sheet === "devices"} onOpenChange={(o) => setSheet(o ? "devices" : null)} a={a} devices={devices} history={history} onRemove={(sessionId) => act({ action: "remove_device", sessionId }, "Device signed out")} />
      {a.role === "staff" && (
        <StaffAccessSheet open={sheet === "access"} onOpenChange={(o) => setSheet(o ? "access" : null)} a={a} features={brand?.features ?? []} onSave={(access) => act({ action: "access", access }, "Access saved")} />
      )}
      <DeleteSheet open={sheet === "delete"} onOpenChange={(o) => setSheet(o ? "delete" : null)} a={a} onSave={(confirmText) => act({ action: "delete", confirm: confirmText }, `@${a.username} deleted`)} />
    </li>
  );
}

/** A password field Krasis types the one-time password into (never generated, never shown back). */
function OneTimeField({ value, onChange, avoid }: { value: string; onChange: (v: string) => void; avoid: string[] }) {
  const [show, setShow] = useState(false);
  const hints = passwordHints(value, avoid);
  const s = strength(value);
  return (
    <div>
      <TextField
        label="One-time password"
        type={show ? "text" : "password"}
        autoComplete="off"
        value={value}
        maxLength={128}
        onChange={(e) => onChange(e.target.value)}
        hint="You make this up and give it to the client privately (in person or a call). It only works for their first sign-in."
      />
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-12">
        {hints.map((h) => (
          <span key={h.label} className={h.ok ? "text-success" : "text-ink-3"}>
            {h.ok ? "✓" : "·"} {h.label}
          </span>
        ))}
        <span className="ml-auto text-ink-2">{value ? ["Too short", "Weak", "Okay", "Strong", "Very strong"][s] : ""}</span>
        <button type="button" className="text-accent-text hover:underline" onClick={() => setShow((x) => !x)}>
          {show ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}

function NewAccount({ open, onOpenChange, brands, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; brands: Brand[]; onDone: () => Promise<void> }) {
  const toast = useToast();
  const blank = {
    username: "",
    displayName: "",
    password: "",
    brandMode: "new" as "new" | "existing",
    businessId: "",
    brandName: "",
    city: "",
    contactEmail: "",
    contactPhone: "",
    activate: true,
    note: "",
    role: "owner" as "owner" | "staff",
    features: [...PRESETS[1]!.features] as Feature[],
    access: DEFAULT_STAFF_ACCESS as Access,
  };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const up = (p: Partial<typeof blank>) => setF({ ...f, ...p });
  const ok = /^[a-z0-9][a-z0-9._-]{2,31}$/.test(f.username) && passwordHints(f.password, [f.username, f.brandName]).every((h) => h.ok) && (f.brandMode === "new" ? f.brandName.trim() : f.businessId);
  const save = async () => {
    setBusy(true);
    try {
      await adminApi("/api/admin/accounts", {
        username: f.username,
        password: f.password,
        displayName: f.displayName.trim() || undefined,
        note: f.note.trim() || undefined,
        activate: f.activate,
        role: f.brandMode === "new" ? "owner" : f.role,
        ...(f.brandMode === "existing" && f.role === "staff" ? { access: f.access } : {}),
        ...(f.brandMode === "new"
          ? { features: f.features, newBusiness: { name: f.brandName.trim(), city: f.city.trim() || undefined, contactEmail: f.contactEmail.trim() || undefined, contactPhone: f.contactPhone.trim() || undefined } }
          : { businessId: f.businessId }),
      });
      toast.show({ title: `@${f.username} created`, detail: f.activate ? "They can sign in now with the one-time password." : "Activate it when you're ready.", tone: "success" });
      setF(blank);
      onOpenChange(false);
      await onDone();
    } catch (e) {
      toast.show({ title: "Couldn't create it", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(false);
  };
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="New client account"
      description="The client signs in with this username and the one-time password, then must choose their own password straight away."
      footer={
        <GlassButton variant="primary" size="lg" wide className="w-full" loading={busy} disabled={!ok} onClick={() => void save()}>
          Create account
        </GlassButton>
      }
    >
      <div className="space-y-3.5">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="Username" value={f.username} maxLength={32} autoComplete="off" onChange={(e) => up({ username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "") })} hint="3–32: letters, numbers, . _ -" />
          <TextField label="Person's name" value={f.displayName} maxLength={120} onChange={(e) => up({ displayName: e.target.value })} />
        </div>
        <OneTimeField value={f.password} onChange={(v) => up({ password: v })} avoid={[f.username, f.brandName]} />
        <div>
          <p className="k1-label mb-1.5">Brand</p>
          <Segmented ariaLabel="Brand" size="sm" fullWidth value={f.brandMode} onChange={(v) => up({ brandMode: v })} options={[{ value: "new", label: "New brand" }, { value: "existing", label: "Existing brand" }]} />
        </div>
        {f.brandMode === "new" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Brand name" value={f.brandName} maxLength={120} onChange={(e) => up({ brandName: e.target.value })} />
            <TextField label="City" value={f.city} maxLength={80} onChange={(e) => up({ city: e.target.value })} />
            <TextField label="Contact email" type="email" value={f.contactEmail} onChange={(e) => up({ contactEmail: e.target.value })} />
            <TextField label="Contact phone" inputMode="tel" value={f.contactPhone} onChange={(e) => up({ contactPhone: e.target.value })} />
          </div>
        ) : (
          <label className="block">
            <span className="k1-label mb-1.5 block">Pick the brand</span>
            <select value={f.businessId} onChange={(e) => up({ businessId: e.target.value })} className="h-9 w-full rounded-[10px] bg-white/[0.06] px-3 text-13 text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1)] outline-none">
              <option value="">Choose…</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {b.city ? ` · ${b.city}` : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        {f.brandMode === "new" ? (
          <FeaturePicker value={f.features} onChange={(features) => up({ features })} />
        ) : (
          <>
            <div>
              <p className="k1-label mb-1.5">Their role</p>
              <Segmented ariaLabel="Role" size="sm" fullWidth value={f.role} onChange={(v) => up({ role: v })} options={[{ value: "owner", label: "Owner" }, { value: "staff", label: "Staff" }]} />
              <p className="mt-1.5 text-12 text-ink-3">{f.role === "owner" ? "One owner per brand: full access to everything in the plan, up to 9 devices." : "Staff only see what's allowed below. Owners can also invite staff themselves."}</p>
            </div>
            {f.role === "staff" && <AccessPicker value={f.access} onChange={(access) => up({ access })} features={brands.find((b) => b.id === f.businessId)?.features ?? []} />}
          </>
        )}
        <TextArea label="Private note (only admins see it)" rows={2} maxLength={500} value={f.note} onChange={(e) => up({ note: e.target.value })} />
        <Switch checked={f.activate} onCheckedChange={(v) => up({ activate: v })} label="Activate now" description="Off: the account exists but can't sign in until you activate it." />
      </div>
    </Sheet>
  );
}

function NewAdmin({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: () => Promise<void> }) {
  const toast = useToast();
  const blank = { username: "", displayName: "", password: "" };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const ok = /^[a-z0-9][a-z0-9._-]{2,31}$/.test(f.username) && passwordHints(f.password, [f.username]).every((h) => h.ok);
  const save = async () => {
    setBusy(true);
    try {
      await adminApi("/api/admin/admins", { username: f.username, password: f.password, displayName: f.displayName.trim() || undefined });
      toast.show({ title: `@${f.username} is now an admin`, detail: "Give them the username and one-time password in person.", tone: "success" });
      setF(blank);
      onOpenChange(false);
      await onDone();
    } catch (e) {
      toast.show({ title: "Couldn't add the admin", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(false);
  };
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => (onOpenChange(o), !o && setF(blank))}
      title="Add an admin"
      description="They get the full admin panel. At their first sign-in at /admin they choose their own password and link their own authenticator app. Only you, the main admin, can switch them off or reset them."
      footer={
        <GlassButton variant="primary" size="lg" wide className="w-full" loading={busy} disabled={!ok} onClick={() => void save()}>
          Add admin
        </GlassButton>
      }
    >
      <div className="space-y-3.5">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="Username" value={f.username} maxLength={32} autoComplete="off" onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "") })} hint="3–32: letters, numbers, . _ -" />
          <TextField label="Person's name" value={f.displayName} maxLength={120} onChange={(e) => setF({ ...f, displayName: e.target.value })} />
        </div>
        <OneTimeField value={f.password} onChange={(v) => setF({ ...f, password: v })} avoid={[f.username]} />
      </div>
    </Sheet>
  );
}

function ResetSheet({ open, onOpenChange, a, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; a: Account; onSave: (pw: string) => Promise<boolean> }) {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = passwordHints(pw, [a.username]).every((h) => h.ok);
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => (onOpenChange(o), !o && setPw(""))}
      title={`New one-time password for @${a.username}`}
      description="Their current password stops working and they're signed out everywhere. At their next sign-in they must choose a new password. (Nobody can see their current password, only replace it.)"
      footer={
        <GlassButton variant="primary" size="lg" wide className="w-full" loading={busy} disabled={!ok} onClick={async () => (setBusy(true), (await onSave(pw)) && (setPw(""), onOpenChange(false)), setBusy(false))}>
          Set one-time password
        </GlassButton>
      }
    >
      <OneTimeField value={pw} onChange={setPw} avoid={[a.username]} />
    </Sheet>
  );
}

function EditSheet({ open, onOpenChange, a, brands, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; a: Account; brands: Brand[]; onSave: (p: Record<string, unknown>) => Promise<boolean> }) {
  const [f, setF] = useState({ username: a.username, displayName: a.display_name ?? "", note: a.note ?? "", businessId: a.business_id ?? "" });
  const [busy, setBusy] = useState(false);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Edit @${a.username}`}
      footer={
        <GlassButton
          variant="primary"
          size="lg"
          wide
          className="w-full"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            const patch: Record<string, unknown> = { displayName: f.displayName, note: f.note };
            if (f.username !== a.username) patch.username = f.username;
            if (f.businessId && f.businessId !== a.business_id) patch.businessId = f.businessId;
            if (await onSave(patch)) onOpenChange(false);
            setBusy(false);
          }}
        >
          Save
        </GlassButton>
      }
    >
      <div className="space-y-3">
        {!a.is_admin && <TextField label="Username" value={f.username} maxLength={32} onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "") })} hint="Changing it changes what they type to sign in. Tell them." />}
        <TextField label="Person's name" value={f.displayName} maxLength={120} onChange={(e) => setF({ ...f, displayName: e.target.value })} />
        {!a.is_admin && (
          <label className="block">
            <span className="k1-label mb-1.5 block">Brand</span>
            <select value={f.businessId} onChange={(e) => setF({ ...f, businessId: e.target.value })} className="h-9 w-full rounded-[10px] bg-white/[0.06] px-3 text-13 text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1)] outline-none">
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <TextArea label="Private note" rows={3} maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      </div>
    </Sheet>
  );
}

const shortWhen = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function DevicesSheet({ open, onOpenChange, a, devices, history, onRemove }: { open: boolean; onOpenChange: (o: boolean) => void; a: Account; devices: Device[]; history: Overview["log"]; onRemove: (id: string) => Promise<boolean> }) {
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={`@${a.username}: devices and sign-ins`} description={a.role === "owner" ? "Owners can be signed in on up to 9 devices. Staff have no limit." : undefined}>
      <div className="space-y-5">
        <section>
          <p className="k1-label mb-2">Signed in now · {devices.length}</p>
          {devices.length === 0 ? (
            <p className="text-13 text-ink-3">Not signed in anywhere.</p>
          ) : (
            <ul className="divide-y divide-white/[0.06] rounded-[12px] bg-white/[0.03] px-3">
              <AnimatePresence initial={false}>
                {devices.map((d) => (
                  <motion.li key={d.id} layout exit={{ opacity: 0, x: -16 }} transition={spring.soft} className="flex items-center gap-3 py-2.5">
                    {/iPhone|Android/.test(d.device) ? <Smartphone className="size-4 text-ink-2" /> : <Laptop className="size-4 text-ink-2" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-13 text-ink">{d.device}</span>
                      <span className="block text-11 text-ink-3">Since {shortWhen(d.signedInAt)}{d.lastUsedAt ? ` · last used ${shortWhen(d.lastUsedAt)}` : ""}</span>
                    </span>
                    <GlassButton size="sm" variant="ghost" loading={busy === d.id} onClick={async () => (setBusy(d.id), await onRemove(d.id), setBusy(null))}>
                      Sign out
                    </GlassButton>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>
        <section>
          <p className="k1-label mb-2">Recent sign-ins</p>
          {history.length === 0 ? (
            <p className="text-13 text-ink-3">No sign-ins recorded yet.</p>
          ) : (
            <ul className="grid gap-1 text-12">
              {history.slice(0, 25).map((h, i) => (
                <li key={i} className="flex items-baseline gap-3">
                  <span className="w-32 shrink-0 text-ink-3">{shortWhen(h.created_at)}</span>
                  <span className={h.action === "signed_in" ? "text-ink" : "text-warning"}>{h.action === "signed_in" ? "Signed in" : "Refused: device limit"}</span>
                  <span className="truncate text-ink-2">{typeof h.detail?.device === "string" ? h.detail.device : ""}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-11 text-ink-3">Passwords are never visible to anyone. To get someone back in, use New one-time password.</p>
        </section>
      </div>
    </Sheet>
  );
}

function StaffAccessSheet({ open, onOpenChange, a, features, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; a: Account; features: string[]; onSave: (access: Access) => Promise<boolean> }) {
  const [access, setAccess] = useState<Access>(a.access);
  const [busy, setBusy] = useState(false);
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) setAccess(a.access);
  }
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Access for @${a.username}`}
      description="The brand owner usually manages this. Changes apply straight away."
      footer={
        <GlassButton variant="primary" size="lg" wide className="w-full" loading={busy} onClick={async () => (setBusy(true), (await onSave(access)) && onOpenChange(false), setBusy(false))}>
          Save access
        </GlassButton>
      }
    >
      <AccessPicker value={access} onChange={setAccess} features={features} />
    </Sheet>
  );
}

/** Choose what a brand pays for. Presets fill it in; each feature can still be switched alone. */
function FeaturePicker({ value, onChange }: { value: Feature[]; onChange: (f: Feature[]) => void }) {
  const preset = PRESETS.find((p) => p.features.length === value.length && p.features.every((f) => value.includes(f)))?.id ?? "custom";
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="k1-label">Features</p>
        <Segmented
          size="sm"
          ariaLabel="Preset"
          value={preset}
          onChange={(id) => {
            const p = PRESETS.find((x) => x.id === id);
            if (p) onChange([...p.features]);
          }}
          options={[...PRESETS.map((p) => ({ value: p.id, label: p.label })), { value: "custom", label: "Custom" }]}
        />
      </div>
      <div className="grid gap-1.5">
        {FEATURES.map((f) => (
          <Switch
            key={f}
            checked={value.includes(f)}
            onCheckedChange={(on) => onChange(on ? [...value, f] : value.filter((x) => x !== f))}
            label={featureInfo[f].label}
            description={featureInfo[f].detail}
          />
        ))}
      </div>
    </div>
  );
}

function DeleteSheet({ open, onOpenChange, a, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; a: Account; onSave: (c: string) => Promise<boolean> }) {
  const [c, setC] = useState("");
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete @${a.username}?`}
      description="The login is deleted for good. The brand and its messages stay. Type the username to confirm."
      footer={
        <GlassButton variant="destructive" size="lg" wide className="w-full" disabled={c !== a.username} onClick={async () => (await onSave(c)) && onOpenChange(false)}>
          Delete account
        </GlassButton>
      }
    >
      <TextField label="Username" value={c} onChange={(e) => setC(e.target.value)} autoComplete="off" />
    </Sheet>
  );
}

/* ── Brands ────────────────────────────────────────────────────────────────────────── */

function Brands({ data, onChanged }: { data: Overview; onChanged: () => Promise<void> }) {
  const [editing, setEditing] = useState<Brand | "new" | null>(null);
  const people = (id: string) => data.accounts.filter((a) => a.business_id === id).map((a) => `@${a.username}${a.role === "staff" ? " (staff)" : ""}`);
  return (
    <>
      <div className="mb-3 flex justify-end">
        <GlassButton size="sm" leading={<Plus />} onClick={() => setEditing("new")}>
          Add brand
        </GlassButton>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {data.businesses.map((b) => (
          <BrandCard key={b.id} b={b} channels={data.channels.filter((c) => c.business_id === b.id)} people={people(b.id)} server={data.checks} onEdit={() => setEditing(b)} onChanged={onChanged} />
        ))}
      </div>
      <BrandSheet brand={editing} onClose={() => setEditing(null)} onDone={onChanged} />
    </>
  );
}

function BrandCard({ b, channels, people, server, onEdit, onChanged }: { b: Brand; channels: ChannelRow[]; people: string[]; server: Overview["checks"]; onEdit: () => void; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const email = channels.find((c) => c.kind === "email");
  const wa = channels.find((c) => c.kind === "whatsapp");
  const [pid, setPid] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (body: Record<string, unknown>, done: string) => {
    setBusy(true);
    try {
      await adminApi("/api/admin/channels", { businessId: b.id, ...body });
      toast.show({ title: done, tone: "success" });
      setPid("");
      await onChanged();
    } catch (e) {
      toast.show({ title: "Didn't work", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(false);
  };
  return (
    <div className="k1-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-14 font-medium text-ink">{b.name}</p>
          <p className="text-12 text-ink-2">
            {[b.city, b.plan === "premium" ? "Premium" : "Standard"].filter(Boolean).join(" · ")}
            {people.length ? ` · ${people.join(", ")}` : " · no accounts"}
          </p>
          {(b.contact_email || b.contact_phone) && <p className="text-12 text-ink-3">{[b.contact_email, b.contact_phone].filter(Boolean).join(" · ")}</p>}
          <p className="mt-2 flex flex-wrap gap-1">
            {FEATURES.map((f) => (
              <span key={f} className={cn("rounded-full px-2 py-0.5 text-11", b.features?.includes(f) ? "bg-accent/12 text-accent-text" : "bg-white/[0.03] text-ink-3 line-through decoration-white/20")}>
                {featureInfo[f].label}
              </span>
            ))}
          </p>
        </div>
        <GlassButton size="sm" variant="ghost" leading={<Pencil />} onClick={onEdit}>
          Edit
        </GlassButton>
      </div>
      <div className="mt-3 space-y-2.5 border-t border-white/[0.06] pt-3">
        <div className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2 text-13 text-ink">
            <Mail className="size-4 shrink-0 text-ink-2" />
            <span className="min-w-0">
              Email
              <span className="block truncate font-mono text-11 text-ink-3">{email?.active ? (email.email_inbound ?? "on") : "off"}</span>
            </span>
          </span>
          <Switch hideLabel label={`Email for ${b.name}`} checked={Boolean(email?.active)} disabled={busy || !server.email} onCheckedChange={(v) => void run({ kind: "email", on: v }, v ? "Email on" : "Email off")} />
        </div>
        <div>
          <span className="flex items-center gap-2 text-13 text-ink">
            <MessageCircle className="size-4 text-ink-2" /> WhatsApp
            <span className={cn("ml-auto text-12", wa?.active ? "text-success" : "text-ink-3")}>{wa?.active ? wa.display_phone : "Not connected"}</span>
          </span>
          {server.whatsapp ? (
            <form className="mt-2 flex items-end gap-2" onSubmit={(e) => (e.preventDefault(), void run({ kind: "whatsapp", phoneNumberId: pid }, "WhatsApp connected"))}>
              <TextField className="flex-1" label="Phone number ID (Meta)" inputMode="numeric" value={pid} onChange={(e) => setPid(e.target.value.replace(/\D/g, ""))} />
              <GlassButton type="submit" size="md" shape="rounded" className="h-9" disabled={busy || pid.length < 5}>
                {wa?.active ? "Change" : "Connect"}
              </GlassButton>
              {wa?.active && (
                <GlassButton size="md" variant="ghost" className="h-9" disabled={busy} onClick={() => confirm(`Disconnect ${b.name}'s WhatsApp?`) && void run({ kind: "whatsapp_off" }, "WhatsApp disconnected")}>
                  Off
                </GlassButton>
              )}
            </form>
          ) : (
            <p className="mt-1 text-12 text-ink-3">Set up the WhatsApp keys on the server first (see the setup guide).</p>
          )}
        </div>
      </div>
    </div>
  );
}

function BrandSheet({ brand, onClose, onDone }: { brand: Brand | "new" | null; onClose: () => void; onDone: () => Promise<void> }) {
  const toast = useToast();
  const b = brand && brand !== "new" ? brand : null;
  const [f, setF] = useState({ name: "", city: "", contactEmail: "", contactPhone: "", plan: "standard" as "standard" | "premium", features: [...PRESETS[1]!.features] as Feature[] });
  const [last, setLast] = useState<Brand | "new" | null>(null);
  if (brand !== last) {
    setLast(brand);
    setF({ name: b?.name ?? "", city: b?.city ?? "", contactEmail: b?.contact_email ?? "", contactPhone: b?.contact_phone ?? "", plan: (b?.plan as "standard" | "premium") ?? "standard", features: (b?.features as Feature[]) ?? [...PRESETS[1]!.features] });
  }
  const [busy, setBusy] = useState(false);
  return (
    <Sheet
      open={brand !== null}
      onOpenChange={(o) => !o && onClose()}
      title={b ? `Edit ${b.name}` : "Add brand"}
      footer={
        <GlassButton
          variant="primary"
          size="lg"
          wide
          className="w-full"
          loading={busy}
          disabled={!f.name.trim()}
          onClick={async () => {
            setBusy(true);
            try {
              await adminApi("/api/admin/brands", { id: b?.id, name: f.name, city: f.city || undefined, contactEmail: f.contactEmail || undefined, contactPhone: f.contactPhone || undefined, plan: f.plan, features: f.features });
              toast.show({ title: "Saved", tone: "success" });
              onClose();
              await onDone();
            } catch (e) {
              toast.show({ title: "Couldn't save", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
            }
            setBusy(false);
          }}
        >
          Save brand
        </GlassButton>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField className="sm:col-span-2" label="Brand name" value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <TextField label="City" value={f.city} maxLength={80} onChange={(e) => setF({ ...f, city: e.target.value })} />
        <div>
          <p className="k1-label mb-1.5">Plan</p>
          <Segmented ariaLabel="Plan" size="sm" fullWidth value={f.plan} onChange={(v) => setF({ ...f, plan: v })} options={[{ value: "standard", label: "Standard" }, { value: "premium", label: "Premium" }]} />
        </div>
        <TextField label="Contact email" type="email" value={f.contactEmail} onChange={(e) => setF({ ...f, contactEmail: e.target.value })} />
        <TextField label="Contact phone" inputMode="tel" value={f.contactPhone} onChange={(e) => setF({ ...f, contactPhone: e.target.value })} />
        <div className="sm:col-span-2">
          <FeaturePicker value={f.features} onChange={(features) => setF({ ...f, features })} />
          {b && <p className="mt-2 text-12 text-ink-3">Taking a feature away also takes it from every staff member straight away.</p>}
        </div>
      </div>
    </Sheet>
  );
}

