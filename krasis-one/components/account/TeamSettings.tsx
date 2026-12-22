"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Laptop, Lock, Pause, Play, Plus, Smartphone, Ticket, Trash2, UserMinus, LogOut } from "lucide-react";
import { Card, CardHead } from "@/components/app/ui";
import { GlassButton } from "@/components/glass/GlassButton";
import { Segmented } from "@/components/glass/Segmented";
import { Sheet } from "@/components/glass/Sheet";
import { TextField } from "@/components/glass/Field";
import { useToast } from "@/components/glass/Toast";
import { api } from "@/lib/live/client";
import { useAccount } from "@/lib/live/account";
import { usePerms } from "@/lib/live/seat";
import { AREAS, areaInfo, DEFAULT_STAFF_ACCESS, type Access, type Level } from "@/lib/plans";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "Never");
const levelWord: Record<Level, string> = { none: "No access", view: "View", edit: "Edit" };

/* ── Access picker (also used by the admin panel) ─────────────────────────────────── */

export function AccessPicker({ value, onChange, features }: { value: Access; onChange: (a: Access) => void; features: readonly string[] }) {
  return (
    <div className="grid gap-2">
      {AREAS.map((a) => {
        const needs = areaInfo[a].needs;
        const off = Boolean(needs && !features.includes(needs));
        const max: Level[] = a === "settings" ? ["none", "view"] : ["none", "view", "edit"];
        return (
          <div key={a} className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[12px] bg-white/[0.03] px-3 py-2.5 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]", off && "opacity-60")}>
            <span className="min-w-0">
              <span className="block text-13 text-ink">{areaInfo[a].label}</span>
              <span className="block text-11 text-ink-3">{off ? "Not in this brand's plan" : areaInfo[a].detail}</span>
            </span>
            {off ? (
              <Lock className="size-4 text-ink-3" aria-label="Not in plan" />
            ) : (
              <Segmented
                size="sm"
                ariaLabel={`${areaInfo[a].label} access`}
                value={value[a] ?? "none"}
                onChange={(v) => onChange({ ...value, [a]: v })}
                options={max.map((l) => ({ value: l, label: l === "none" ? "None" : levelWord[l] }))}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function AccessChips({ access, features }: { access: Access; features: readonly string[] }) {
  const shown = AREAS.filter((a) => {
    const n = areaInfo[a].needs;
    return (!n || features.includes(n)) && (access[a] ?? "none") !== "none";
  });
  if (!shown.length) return <span className="text-11 text-ink-3">No areas yet</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {shown.map((a) => (
        <span key={a} className="rounded-full bg-white/[0.06] px-2 py-0.5 text-11 text-ink-2">
          {areaInfo[a].label.split(" ")[0]} · {levelWord[access[a]!]}
        </span>
      ))}
    </span>
  );
}

/* ── Devices ──────────────────────────────────────────────────────────────────────── */

type Device = { id: string; device: string; signedInAt: string; lastUsedAt: string | null; current: boolean };

const DeviceIcon = ({ name }: { name: string }) => (/iPhone|Android|phone/i.test(name) ? <Smartphone className="size-4" /> : <Laptop className="size-4" />);

export function DevicesCard() {
  const toast = useToast();
  const signOut = useAccount((s) => s.signOut);
  const [data, setData] = useState<{ devices: Device[]; limit: number | null } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setData(await api<{ devices: Device[]; limit: number | null }>("/api/auth/devices"));
    } catch (e) {
      setData({ devices: [], limit: null });
      toast.show({ title: "Couldn't load your devices", detail: e instanceof Error ? e.message : "Try again in a moment.", tone: "warning" });
    }
  }, [toast]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const remove = async (d: Device) => {
    if (d.current) return signOut("You signed out of this device.");
    setBusy(d.id);
    try {
      await api("/api/auth/devices/remove", { id: d.id });
      toast.show({ title: `Signed out ${d.device}`, tone: "success" });
      await load();
    } catch (e) {
      toast.show({ title: "Couldn't sign that device out", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(null);
  };

  const n = data?.devices.length ?? 0;
  return (
    <Card id="devices" className="h-full">
      <CardHead title="Devices" meta={data?.limit ? `${n} of ${data.limit} allowed` : "Where you're signed in"} />
      {data?.limit && (
        <div className="mb-3 grid gap-1" style={{ gridTemplateColumns: `repeat(${data.limit}, minmax(0, 1fr))` }} aria-hidden="true">
          {Array.from({ length: data.limit }, (_, i) => (
            <span key={i} className="h-1 overflow-hidden rounded-full bg-white/[0.08]">
              <motion.span className={cn("block h-full rounded-full", n >= data.limit! ? "bg-warning" : "bg-accent")} initial={{ scaleX: 0 }} animate={{ scaleX: i < n ? 1 : 0 }} style={{ originX: 0 }} transition={{ ...spring.snappy, delay: i * 0.03 }} />
            </span>
          ))}
        </div>
      )}
      {!data ? (
        <p className="text-12 text-ink-3">Loading…</p>
      ) : (
        <ul className="divide-y divide-white/[0.06]">
          <AnimatePresence initial={false}>
            {data.devices.map((d) => (
              <motion.li key={d.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -16 }} transition={spring.soft} className="flex items-center gap-3 py-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-white/[0.05] text-ink-2">
                  <DeviceIcon name={d.device} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-13 text-ink">
                    {d.device}
                    {d.current && <span className="ml-2 rounded-full bg-success/15 px-1.5 py-px text-11 text-success">This device</span>}
                  </span>
                  <span className="block text-11 text-ink-3">Signed in {when(d.signedInAt)} · last used {when(d.lastUsedAt ?? d.signedInAt)}</span>
                </span>
                <GlassButton size="sm" variant="ghost" loading={busy === d.id} onClick={() => void remove(d)}>
                  Sign out
                </GlassButton>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      <p className="mt-3 text-12 text-ink-3">
        {data?.limit ? `An owner account can be signed in on up to ${data.limit} devices at once. Sign one out here to make room.` : "Don't recognise one? Sign it out, then change your password."}
      </p>
    </Card>
  );
}

/* ── Team ─────────────────────────────────────────────────────────────────────────── */

type Staff = { userId: string; username: string; displayName: string | null; access: Access; paused: boolean; accountOff: boolean; lastSignInAt: string | null; devices: number; joinedAt: string };
type Invite = { id: string; note: string | null; access: Access; createdAt: string; expiresAt: string; state: "open" | "used" | "revoked" | "expired" };

function NewInvite({ open, onOpenChange, businessId, features, onMade }: { open: boolean; onOpenChange: (o: boolean) => void; businessId: string; features: readonly string[]; onMade: () => void }) {
  const toast = useToast();
  const [access, setAccess] = useState<Access>(DEFAULT_STAFF_ACCESS);
  const [hours, setHours] = useState<"24" | "72" | "168">("72");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ code: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      const r = await api<{ code: string; expiresAt: string }>("/api/team/invite", { businessId, access, hours: Number(hours), note: note.trim() || undefined });
      setMade(r);
      onMade();
    } catch (e) {
      toast.show({ title: "Couldn't make an invite", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(false);
  };
  const close = (o: boolean) => {
    onOpenChange(o);
    if (!o) setTimeout(() => (setMade(null), setNote(""), setAccess(DEFAULT_STAFF_ACCESS), setCopied(false)), 300);
  };

  return (
    <Sheet open={open} onOpenChange={close} title={made ? "Invite code" : "Invite a staff member"} description={made ? undefined : "They'll use this one-time code to create their own login under your brand."}>
      <AnimatePresence mode="wait" initial={false}>
        {made ? (
          <motion.div key="code" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={spring.gentle} className="space-y-4">
            <div className="rounded-[14px] bg-white/[0.04] p-5 text-center shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1)]">
              <Ticket className="mx-auto size-5 text-accent-text" />
              <p className="mt-3 font-mono text-[22px] tracking-[0.12em] text-ink select-all" aria-label="Invite code">
                {made.code}
              </p>
              <p className="mt-2 text-12 text-ink-3">Works once · expires {when(made.expiresAt)}</p>
            </div>
            <GlassButton
              variant="primary"
              size="lg"
              wide
              className="w-full"
              leading={copied ? <Check /> : <Copy />}
              onClick={() => navigator.clipboard?.writeText(made.code).then(() => setCopied(true))}
            >
              {copied ? "Copied" : "Copy code"}
            </GlassButton>
            <p className="text-12 text-ink-2">
              This is the only time you&apos;ll see this code. Give it to them in person or by message. They open Krasis One, tap <span className="text-ink">Joining your team?</span> and choose their own username and password.
            </p>
          </motion.div>
        ) : (
          <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
            <div>
              <p className="k1-label mb-2">What they can use</p>
              <AccessPicker value={access} onChange={setAccess} features={features} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="k1-label">Code expires in</p>
              <Segmented size="sm" ariaLabel="Expiry" value={hours} onChange={setHours} options={[{ value: "24", label: "1 day" }, { value: "72", label: "3 days" }, { value: "168", label: "7 days" }]} />
            </div>
            <TextField label="Who is it for? (optional, only you see this)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="Riya, front desk" />
            <GlassButton variant="primary" size="lg" wide className="w-full" loading={busy} onClick={() => void create()}>
              Make invite code
            </GlassButton>
          </motion.div>
        )}
      </AnimatePresence>
    </Sheet>
  );
}

function EditAccess({ person, onClose, businessId, features, onSaved }: { person: Staff | null; onClose: () => void; businessId: string; features: readonly string[]; onSaved: () => void }) {
  const toast = useToast();
  const [access, setAccess] = useState<Access>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (person) setAccess(person.access);
  }, [person]);
  const save = async () => {
    if (!person) return;
    setBusy(true);
    try {
      await api("/api/team/update", { action: "access", businessId, userId: person.userId, access });
      toast.show({ title: "Access updated", detail: "It applies straight away.", tone: "success" });
      onSaved();
      onClose();
    } catch (e) {
      toast.show({ title: "Couldn't save", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(false);
  };
  return (
    <Sheet open={Boolean(person)} onOpenChange={(o) => !o && onClose()} title={person ? `Access for @${person.username}` : "Access"}>
      <div className="space-y-4">
        <AccessPicker value={access} onChange={setAccess} features={features} />
        <GlassButton variant="primary" size="lg" wide className="w-full" loading={busy} onClick={() => void save()}>
          Save access
        </GlassButton>
      </div>
    </Sheet>
  );
}

export function TeamCard({ businessId }: { businessId: string }) {
  const perms = usePerms();
  const toast = useToast();
  const [data, setData] = useState<{ staff: Staff[]; invites: Invite[]; max: number } | null>(null);
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const on = perms.owner && perms.has("team");

  const load = useCallback(async () => {
    try {
      setData(await api(`/api/team?businessId=${businessId}`));
    } catch (e) {
      setData({ staff: [], invites: [], max: 50 });
      toast.show({ title: "Couldn't load your team", detail: e instanceof Error ? e.message : "Try again in a moment.", tone: "warning" });
    }
  }, [businessId, toast]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (on) void load();
  }, [load, on]);

  if (!perms.owner) return null;
  if (!on)
    return (
      <Card id="team">
        <CardHead title="Team" />
        <p className="flex items-center gap-2 text-13 text-ink-2">
          <Lock className="size-4 text-ink-3" /> Staff accounts aren&apos;t in your plan. Ask Krasis to add them.
        </p>
      </Card>
    );

  const act = async (p: Staff, action: "pause" | "resume" | "sign_out" | "remove") => {
    if (action === "remove" && !confirm(`Remove @${p.username} from your team? Their login stops working and can't be undone.`)) return;
    setBusy(p.userId + action);
    try {
      await api("/api/team/update", { action, businessId, userId: p.userId });
      toast.show({ title: { pause: "Paused", resume: "Access restored", sign_out: "Signed out everywhere", remove: "Removed from your team" }[action], tone: "success" });
      await load();
    } catch (e) {
      toast.show({ title: "Couldn't do that", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(null);
  };
  const revoke = async (i: Invite) => {
    setBusy(i.id);
    try {
      await api("/api/team/invite/revoke", { businessId, id: i.id });
      await load();
    } catch (e) {
      toast.show({ title: "Couldn't cancel that invite", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(null);
  };

  const open = data?.invites.filter((i) => i.state === "open") ?? [];
  return (
    <Card id="team">
      <div className="mb-3 flex items-center justify-between gap-3">
        <CardHead title="Team" meta={data ? `${data.staff.length} staff · you control what each can open` : undefined} />
        <GlassButton size="sm" variant="primary" leading={<Plus />} onClick={() => setInviting(true)}>
          Invite
        </GlassButton>
      </div>
      {!data ? (
        <p className="text-12 text-ink-3">Loading…</p>
      ) : data.staff.length === 0 && open.length === 0 ? (
        <p className="rounded-[12px] bg-white/[0.03] px-4 py-5 text-center text-13 text-ink-2">No staff yet. Invite someone and choose exactly what they can see.</p>
      ) : (
        <ul className="divide-y divide-white/[0.06]">
          <AnimatePresence initial={false}>
            {data.staff.map((p) => (
              <motion.li key={p.userId} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -16 }} transition={spring.soft} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <span className="min-w-[180px] flex-1">
                  <span className="flex items-center gap-2 text-13 text-ink">
                    {p.displayName ?? p.username}
                    <span className="text-12 text-ink-3">@{p.username}</span>
                    {p.paused && <span className="rounded-full bg-warning/15 px-1.5 py-px text-11 text-warning">Paused</span>}
                  </span>
                  <span className="mt-1 block">
                    <AccessChips access={p.access} features={perms.features} />
                  </span>
                  <span className="mt-1 block text-11 text-ink-3">
                    Last sign-in {when(p.lastSignInAt)} · {p.devices} {p.devices === 1 ? "device" : "devices"}
                  </span>
                </span>
                <span className="flex flex-wrap gap-1">
                  <GlassButton size="sm" variant="ghost" onClick={() => setEditing(p)}>
                    Access
                  </GlassButton>
                  {p.paused ? (
                    <GlassButton size="sm" variant="ghost" leading={<Play />} loading={busy === p.userId + "resume"} onClick={() => void act(p, "resume")}>
                      Resume
                    </GlassButton>
                  ) : (
                    <GlassButton size="sm" variant="ghost" leading={<Pause />} loading={busy === p.userId + "pause"} onClick={() => void act(p, "pause")}>
                      Pause
                    </GlassButton>
                  )}
                  <GlassButton size="sm" variant="ghost" aria-label={`Sign @${p.username} out everywhere`} leading={<LogOut />} loading={busy === p.userId + "sign_out"} onClick={() => void act(p, "sign_out")}>
                    Sign out
                  </GlassButton>
                  <GlassButton size="sm" variant="ghost" aria-label={`Remove @${p.username}`} leading={<UserMinus />} loading={busy === p.userId + "remove"} onClick={() => void act(p, "remove")}>
                    Remove
                  </GlassButton>
                </span>
              </motion.li>
            ))}
            {open.map((i) => (
              <motion.li key={i.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -16 }} transition={spring.soft} className="flex items-center gap-3 py-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-accent/12 text-accent-text">
                  <Ticket className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-13 text-ink">{i.note || "Invite code"} · waiting to be used</span>
                  <span className="block text-11 text-ink-3">Expires {when(i.expiresAt)}</span>
                </span>
                <GlassButton size="sm" variant="ghost" leading={<Trash2 />} loading={busy === i.id} onClick={() => void revoke(i)}>
                  Cancel
                </GlassButton>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      <p className="mt-3 text-12 text-ink-3">Staff can only use features in your plan, and only the areas you choose. Changes apply at once. Staff can be signed in on any number of devices.</p>
      <NewInvite open={inviting} onOpenChange={setInviting} businessId={businessId} features={perms.features} onMade={() => void load()} />
      <EditAccess person={editing} onClose={() => setEditing(null)} businessId={businessId} features={perms.features} onSaved={() => void load()} />
    </Card>
  );
}


