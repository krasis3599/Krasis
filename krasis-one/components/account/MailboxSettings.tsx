"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, Info, Lock, Mail, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Card, CardHead } from "@/components/app/ui";
import { GlassButton } from "@/components/glass/GlassButton";
import { Segmented } from "@/components/glass/Segmented";
import { Sheet } from "@/components/glass/Sheet";
import { TextField } from "@/components/glass/Field";
import { useToast } from "@/components/glass/Toast";
import { api } from "@/lib/live/client";
import { usePerms } from "@/lib/live/seat";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";

export type LinkedMailbox = { id: string; provider: "gmail" | "outlook" | "imap"; address: string; label: string | null; status: "active" | "error"; lastError: string | null; lastSyncAt: string | null };
export type MailboxInfo = { mailboxes: LinkedMailbox[]; sender: string; builtin: { on: boolean; address: string | null }; providers: { gmail: boolean; outlook: boolean; imap: boolean } };

export const providerName = (m: Pick<LinkedMailbox, "provider" | "label">) => (m.provider === "gmail" ? "Gmail" : m.provider === "outlook" ? "Outlook" : (m.label ?? "Mailbox"));
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "not yet");

const RESULTS: Record<string, { title: string; detail?: string; tone: "success" | "warning" }> = {
  linked: { title: "Mailbox linked", detail: "New mail will show up in your inbox.", tone: "success" },
  failed: { title: "Couldn't link that mailbox", detail: "Try again. If it keeps failing, Outlook or GoDaddy / Titan email may work better.", tone: "warning" },
  expired: { title: "That sign-in took too long", detail: "Start again from Settings.", tone: "warning" },
  cancelled: { title: "Linking cancelled", tone: "warning" },
  taken: { title: "That address is already linked", tone: "warning" },
  limit: { title: "You've linked the most mailboxes allowed", detail: "Unlink one first.", tone: "warning" },
};

/** The note Gmail always carries: Google has to review apps that read mail. */
export function GmailNote({ className }: { className?: string }) {
  return (
    <p className={cn("flex gap-2 rounded-[10px] bg-warning/10 px-3 py-2 text-12 text-ink-2", className)}>
      <Info className="mt-px size-3.5 shrink-0 text-warning" aria-hidden />
      <span>
        <span className="text-ink">Gmail depends on Google&apos;s approval.</span> Google reviews every app that reads email. Until it approves Krasis One, Gmail may show a warning or refuse to link, and the review can take weeks or be turned down.{" "}
        <span className="text-ink">Outlook, GoDaddy and Titan email link straight away and are more reliable, so we recommend them.</span>
      </span>
    </p>
  );
}

function ImapSheet({ open, onOpenChange, businessId, onLinked }: { open: boolean; onOpenChange: (o: boolean) => void; businessId: string; onLinked: () => void }) {
  const toast = useToast();
  const [preset, setPreset] = useState<"titan" | "godaddy" | "zoho" | "other">("godaddy");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [smtpHost, setSmtpHost] = useState("");
  const [imapHost, setImapHost] = useState("");
  const [smtpPort, setSmtpPort] = useState<"465" | "587">("465");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => (setAddress(""), setPassword(""), setSmtpHost(""), setImapHost(""), setError(null), setPreset("godaddy"));
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/api/mailboxes/imap", {
        businessId,
        preset,
        address: address.trim(),
        password,
        ...(preset === "other" ? { smtpHost: smtpHost.trim(), smtpPort: Number(smtpPort), imapHost: imapHost.trim(), imapPort: 993 } : {}),
      });
      toast.show({ title: "Mailbox linked", detail: `${address.trim()} can now send and receive in Krasis One.`, tone: "success" });
      onLinked();
      onOpenChange(false);
      setTimeout(reset, 300);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't link that mailbox.");
    }
    setBusy(false);
  };

  return (
    <Sheet open={open} onOpenChange={(o) => (onOpenChange(o), !o && setTimeout(reset, 300))} title="Link GoDaddy, Titan or another mailbox" description="We check that the login works for sending and receiving before saving it. It's stored encrypted, and nobody at Krasis can read it.">
      <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), void save())}>
        <Segmented ariaLabel="Email provider" value={preset} onChange={setPreset} options={[{ value: "godaddy", label: "GoDaddy" }, { value: "titan", label: "Titan" }, { value: "zoho", label: "Zoho" }, { value: "other", label: "Other" }]} />
        <TextField label="Email address" type="email" autoComplete="off" required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="hello@yourbrand.in" />
        <TextField label={preset === "zoho" ? "App password" : "Mailbox password"} type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {preset === "zoho" && <p className="text-12 text-ink-3">Zoho needs an app password: Zoho Mail → Settings → Security → App passwords. Also switch IMAP on in Zoho&apos;s mail settings.</p>}
        {preset === "godaddy" && <p className="text-12 text-ink-3">Use the password you sign in to GoDaddy webmail (email.secureserver.net) with. We find your mailbox&apos;s servers for you, and switch to Titan automatically if your address is on Titan.</p>}
        {preset === "titan" && <p className="text-12 text-ink-3">Use the password you sign in to Titan webmail with. If your admin turned on two-step sign-in, make an app password in Titan instead.</p>}
        <AnimatePresence initial={false}>
          {preset === "other" && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring.soft} className="space-y-3 overflow-hidden">
              <p className="text-12 text-ink-3">Your email provider lists these in its help pages, usually under &ldquo;IMAP/SMTP settings&rdquo;.</p>
              <div className="flex flex-wrap items-end gap-2">
                <TextField className="min-w-[200px] flex-1" label="Sending server (SMTP)" value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} placeholder="smtp.yourprovider.com" />
                <Segmented size="sm" ariaLabel="SMTP port" value={smtpPort} onChange={setSmtpPort} options={[{ value: "465", label: "465 SSL" }, { value: "587", label: "587 TLS" }]} />
              </div>
              <TextField label="Receiving server (IMAP, port 993)" value={imapHost} onChange={(e) => setImapHost(e.target.value)} placeholder="imap.yourprovider.com" />
            </motion.div>
          )}
        </AnimatePresence>
        {error && (
          <p role="alert" className="flex gap-2 text-12 text-danger">
            <AlertTriangle className="mt-px size-3.5 shrink-0" /> {error}
          </p>
        )}
        <GlassButton type="submit" variant="primary" size="lg" wide className="w-full" loading={busy} disabled={!address.trim() || !password}>
          Check and link
        </GlassButton>
      </form>
    </Sheet>
  );
}

function ProviderMark({ provider }: { provider: LinkedMailbox["provider"] }) {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-white/[0.05] text-11 font-semibold text-ink-2" aria-hidden>
      {provider === "gmail" ? "G" : provider === "outlook" ? "O" : <Mail className="size-4" />}
    </span>
  );
}

export function MailboxesCard({ businessId }: { businessId: string }) {
  const perms = usePerms();
  const toast = useToast();
  const [data, setData] = useState<MailboxInfo | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [imapOpen, setImapOpen] = useState(false);
  const on = perms.has("mailboxes");
  const owner = perms.owner;

  const load = useCallback(async () => {
    try {
      setData(await api<MailboxInfo>(`/api/mailboxes?businessId=${businessId}`));
    } catch (e) {
      setData(null);
      toast.show({ title: "Couldn't load your mailboxes", detail: e instanceof Error ? e.message : "Try again in a moment.", tone: "warning" });
    }
  }, [businessId, toast]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (on) void load();
  }, [load, on]);

  // Coming back from Google or Microsoft: say how it went, then tidy the address bar.
  useEffect(() => {
    const u = new URL(window.location.href);
    const r = u.searchParams.get("mailbox");
    if (!r) return;
    const msg = RESULTS[r];
    if (msg) toast.show(msg);
    u.searchParams.delete("mailbox");
    window.history.replaceState(null, "", u.pathname + u.search + u.hash);
    document.getElementById("mailboxes")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [toast]);

  if (!on) {
    if (!owner) return null;
    return (
      <Card id="mailboxes">
        <CardHead title="Your own mailboxes" />
        <p className="flex items-center gap-2 text-13 text-ink-2">
          <Lock className="size-4 text-ink-3" /> Linking your own Gmail, Outlook, GoDaddy or Titan email isn&apos;t in your plan. Ask Krasis to add it.
        </p>
      </Card>
    );
  }

  const connect = async (provider: "gmail" | "outlook") => {
    setBusy(provider);
    try {
      const r = await api<{ url: string }>("/api/mailboxes/connect", { businessId, provider });
      window.location.assign(r.url);
      return;
    } catch (e) {
      toast.show({ title: "Couldn't start linking", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(null);
  };
  const unlink = async (m: LinkedMailbox) => {
    if (!confirm(`Unlink ${m.address}? Krasis One stops sending and receiving through it and deletes its login. Past messages stay in your inbox.`)) return;
    setBusy(m.id);
    try {
      await api("/api/mailboxes/remove", { businessId, id: m.id });
      toast.show({ title: `${m.address} unlinked`, detail: "Its login has been deleted.", tone: "success" });
      await load();
    } catch (e) {
      toast.show({ title: "Couldn't unlink", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(null);
  };
  const setSender = async (sender: string) => {
    if (!data || sender === data.sender) return;
    const before = data.sender;
    setData({ ...data, sender });
    try {
      await api("/api/mailboxes/sender", { businessId, sender });
      toast.show({ title: "Default sender changed", detail: "Automations and new emails will go out from it.", tone: "success" });
    } catch (e) {
      setData((d) => (d ? { ...d, sender: before } : d));
      toast.show({ title: "Couldn't change the sender", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
  };
  const syncNow = async () => {
    setBusy("sync");
    try {
      const r = await api<{ added: number }>("/api/mailboxes/sync", { businessId });
      toast.show({ title: r.added ? `${r.added} new ${r.added === 1 ? "email" : "emails"} in your inbox` : "No new email", tone: "success" });
      await load();
    } catch (e) {
      toast.show({ title: "Couldn't check for mail", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(null);
  };

  const senders = data
    ? [
        ...(data.builtin.on ? [{ id: "builtin", title: "Krasis One address", sub: "Built in, ready to use" }] : []),
        ...data.mailboxes.filter((m) => m.status === "active").map((m) => ({ id: m.id, title: m.address, sub: providerName(m) })),
      ]
    : [];

  return (
    <Card id="mailboxes">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <CardHead title="Your own mailboxes" meta="Send and receive from your existing email" />
        {data && data.mailboxes.length > 0 && (
          <GlassButton size="sm" variant="ghost" leading={<RefreshCw />} loading={busy === "sync"} onClick={() => void syncNow()}>
            Check now
          </GlassButton>
        )}
      </div>
      {!data ? (
        <p className="text-12 text-ink-3">Loading…</p>
      ) : (
        <div className="space-y-4">
          {data.mailboxes.length > 0 ? (
            <ul className="divide-y divide-white/[0.06]">
              <AnimatePresence initial={false}>
                {data.mailboxes.map((m) => (
                  <motion.li key={m.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -16 }} transition={spring.soft} className="flex items-center gap-3 py-2.5">
                    <ProviderMark provider={m.provider} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 text-13 text-ink">
                        <span className="truncate">{m.address}</span>
                        {m.status === "error" ? <span className="rounded-full bg-warning/15 px-1.5 py-px text-11 text-warning">Needs attention</span> : <span className="rounded-full bg-success/15 px-1.5 py-px text-11 text-success">Linked</span>}
                      </span>
                      <span className="block text-11 text-ink-3">{m.status === "error" && m.lastError ? m.lastError : `${providerName(m)} · last checked ${when(m.lastSyncAt)}`}</span>
                    </span>
                    {owner && (
                      <GlassButton size="sm" variant="ghost" aria-label={`Unlink ${m.address}`} leading={<Trash2 />} loading={busy === m.id} onClick={() => void unlink(m)}>
                        Unlink
                      </GlassButton>
                    )}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <p className="rounded-[12px] bg-white/[0.03] px-4 py-4 text-13 text-ink-2">
              Your built-in Krasis One address works on its own. Link your own mailbox too if you&apos;d like customers to see your usual address, and to see its mail here.
            </p>
          )}

          {owner && senders.length > 1 && (
            <div>
              <p className="k1-label mb-2">Automations and new emails go out from</p>
              <div role="radiogroup" aria-label="Default sender" className="grid gap-2 sm:grid-cols-2">
                {senders.map((s) => {
                  const picked = data.sender === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="radio"
                      aria-checked={picked}
                      onClick={() => void setSender(s.id)}
                      className={cn(
                        "flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-left transition-colors",
                        picked ? "bg-accent/10 shadow-[inset_0_0_0_1px_rgb(242_104_60/0.5)]" : "bg-white/[0.03] shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)] hover:bg-white/[0.05]",
                      )}
                    >
                      <span className={cn("grid size-4 shrink-0 place-items-center rounded-full", picked ? "bg-accent text-accent-ink" : "shadow-[inset_0_0_0_1.5px_rgb(var(--k1-fg)/0.3)]")}>{picked && <Check className="size-3" strokeWidth={3} />}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-13 text-ink">{s.title}</span>
                        <span className="block text-11 text-ink-3">{s.sub}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-12 text-ink-3">Replies always go from the mailbox the customer wrote to.</p>
            </div>
          )}

          {owner && (
            <div className="space-y-2.5">
              <p className="k1-label">Link a mailbox</p>
              <div className="grid gap-2 sm:grid-cols-3">
                <GlassButton variant="secondary" leading={<Plus />} disabled={!data.providers.outlook} loading={busy === "outlook"} onClick={() => void connect("outlook")}>
                  Outlook
                </GlassButton>
                <GlassButton variant="secondary" leading={<Plus />} disabled={!data.providers.imap} onClick={() => setImapOpen(true)}>
                  GoDaddy, Titan or other
                </GlassButton>
                <GlassButton variant="secondary" leading={<Plus />} disabled={!data.providers.gmail} loading={busy === "gmail"} onClick={() => void connect("gmail")}>
                  Gmail
                </GlassButton>
              </div>
              {!data.providers.imap && <p className="text-12 text-ink-3">Krasis is still switching on linked mailboxes. They&apos;ll be ready here soon.</p>}
              <GmailNote />
            </div>
          )}
        </div>
      )}
      <ImapSheet open={imapOpen} onOpenChange={setImapOpen} businessId={businessId} onLinked={() => void load()} />
    </Card>
  );
}
