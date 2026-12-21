"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePerms } from "@/lib/live/seat";
import { useState } from "react";
import { Check, CheckCircle2, Clock3, Mail, MessageCircle, Pencil, Plus, Repeat, Trash2, X } from "lucide-react";
import { Card, CardHead, Page, Reveal, ScreenHeader } from "@/components/app/ui";
import { GlassButton } from "@/components/glass/GlassButton";
import { Segmented } from "@/components/glass/Segmented";
import { Sheet } from "@/components/glass/Sheet";
import { Switch } from "@/components/glass/Switch";
import { TextArea, TextField } from "@/components/glass/Field";
import { useToast } from "@/components/glass/Toast";
import { api } from "@/lib/live/client";
import { contactLabel, triggerLabel, useAutomations, useRuns, type Channel, type LiveAutomation, type LiveRun, type Trigger } from "@/lib/live/data";
import { shortWhen } from "@/components/account/LiveHome";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";

type Draft = {
  id?: string;
  name: string;
  trigger: Trigger;
  quietDays: number;
  channel: Channel;
  subject: string;
  body: string;
  templateName: string;
  templateLanguage: string;
  askFirst: boolean;
  active: boolean;
  cooldownDays: number;
};

/** Ready-made starting points: the brand edits the words, the rules are already right. */
const starters: (Omit<Draft, "active"> & { blurb: string })[] = [
  {
    name: "Welcome a new customer",
    blurb: "A warm hello the first time someone writes.",
    trigger: "new_contact",
    quietDays: 30,
    channel: "email",
    subject: "Thanks for getting in touch, {name}",
    body: "Hi {name},\n\nThanks for reaching out to {brand}. We've got your message and will reply properly very soon.\n\nWarm regards,\n{brand}",
    templateName: "",
    templateLanguage: "en",
    askFirst: false,
    cooldownDays: 365,
  },
  {
    name: "Instant WhatsApp reply",
    blurb: "Answer right away while you're busy, within WhatsApp's 24-hour window.",
    trigger: "inbound_message",
    quietDays: 30,
    channel: "whatsapp",
    subject: "",
    body: "Hi {name}, thanks for your message to {brand}! We'll get back to you shortly.",
    templateName: "",
    templateLanguage: "en",
    askFirst: false,
    cooldownDays: 1,
  },
  {
    name: "Win back quiet customers",
    blurb: "A friendly nudge to people you haven't heard from in a while. Waits for your OK.",
    trigger: "quiet_days",
    quietDays: 45,
    channel: "email",
    subject: "We miss you at {brand}",
    body: "Hi {name},\n\nIt's been a while! We'd love to see you again at {brand}. Reply to this email if there's anything we can help with.\n\n{brand}",
    templateName: "",
    templateLanguage: "en",
    askFirst: true,
    cooldownDays: 90,
  },
];

const toDraft = (a: LiveAutomation): Draft => ({
  id: a.id,
  name: a.name,
  trigger: a.trigger,
  quietDays: a.quiet_days ?? 30,
  channel: a.channel,
  subject: a.subject ?? "",
  body: a.body,
  templateName: a.template_name ?? "",
  templateLanguage: a.template_language ?? "en",
  askFirst: a.ask_first,
  active: a.active,
  cooldownDays: a.cooldown_days,
});

function Editor({ draft, onClose, businessId }: { draft: Draft | null; onClose: () => void; businessId: string }) {
  const toast = useToast();
  const [d, setD] = useState<Draft | null>(draft);
  const [busy, setBusy] = useState(false);
  const [lastDraft, setLastDraft] = useState(draft);
  if (draft !== lastDraft) {
    setLastDraft(draft);
    setD(draft);
  }
  if (!d) return <Sheet open={false} onOpenChange={onClose} title="Automation">{null}</Sheet>;
  const up = (p: Partial<Draft>) => setD({ ...d, ...p });

  const save = async (active = d.active) => {
    setBusy(true);
    try {
      await api("/api/automations", {
        businessId,
        id: d.id,
        name: d.name,
        trigger: d.trigger,
        quietDays: d.trigger === "quiet_days" ? d.quietDays : undefined,
        channel: d.channel,
        subject: d.channel === "email" ? d.subject : undefined,
        body: d.body,
        templateName: d.channel === "whatsapp" ? d.templateName : undefined,
        templateLanguage: d.channel === "whatsapp" && d.templateName ? d.templateLanguage : undefined,
        askFirst: d.askFirst,
        active,
        cooldownDays: d.cooldownDays,
      });
      toast.show({ title: active ? "Automation is on" : "Automation saved", tone: "success" });
      onClose();
    } catch (e) {
      toast.show({ title: "Couldn't save", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(false);
  };

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={d.id ? "Edit automation" : "New automation"}
      description="When something happens, send a message. {name} becomes the customer's first name and {brand} your brand."
      footer={
        <div className="flex gap-2">
          <GlassButton variant="secondary" size="lg" className="flex-1" disabled={busy} onClick={() => void save(false)}>
            Save, keep off
          </GlassButton>
          <GlassButton variant="primary" size="lg" wide className="flex-1" loading={busy} disabled={!d.name.trim() || (!d.body.trim() && !(d.channel === "whatsapp" && d.templateName))} onClick={() => void save(true)}>
            Save and turn on
          </GlassButton>
        </div>
      }
    >
      <div className="space-y-4">
        <TextField label="Name" value={d.name} maxLength={80} onChange={(e) => up({ name: e.target.value })} />
        <div>
          <p className="k1-label mb-1.5">When</p>
          <Segmented
            ariaLabel="When"
            size="sm"
            fullWidth
            value={d.trigger}
            onChange={(v) => up({ trigger: v })}
            options={[
              { value: "new_contact", label: "New customer" },
              { value: "inbound_message", label: "Any message" },
              { value: "quiet_days", label: "Gone quiet" },
            ]}
          />
          {d.trigger === "quiet_days" && (
            <TextField className="mt-2" label="Quiet for how many days" type="number" min={7} max={365} value={d.quietDays} onChange={(e) => up({ quietDays: Math.max(7, Math.min(365, Number(e.target.value) || 7)) })} hint="Checked every morning." />
          )}
        </div>
        <div>
          <p className="k1-label mb-1.5">Send by</p>
          <Segmented
            ariaLabel="Channel"
            size="sm"
            fullWidth
            value={d.channel}
            onChange={(v) => up({ channel: v })}
            options={[
              { value: "email", label: <span className="flex items-center gap-1.5"><Mail className="size-3.5" /> Email</span> },
              { value: "whatsapp", label: <span className="flex items-center gap-1.5"><MessageCircle className="size-3.5" /> WhatsApp</span> },
            ]}
          />
        </div>
        {d.channel === "email" && <TextField label="Subject" value={d.subject} maxLength={200} onChange={(e) => up({ subject: e.target.value })} />}
        <TextArea label={d.channel === "whatsapp" ? "Message (within 24 hours of their last message)" : "Message"} rows={6} value={d.body} maxLength={2000} onChange={(e) => up({ body: e.target.value })} />
        {d.channel === "email" && <p className="-mt-2 text-12 text-ink-3">Every automated email ends with “Don&apos;t want these emails? Reply ‘stop’.” — replying stop switches them off.</p>}
        {d.channel === "whatsapp" && (
          <div className="rounded-[12px] bg-white/[0.03] p-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
            <p className="text-13 text-ink">Outside the 24-hour window</p>
            <p className="mb-2.5 text-12 text-ink-2">WhatsApp only lets businesses start a conversation with an approved template, and only with people who agreed to WhatsApp messages. Krasis gets templates approved for you; put its name here. Leave it empty to skip those customers.</p>
            <div className="grid gap-2 sm:grid-cols-[1fr_90px]">
              <TextField label="Approved template" placeholder="we_miss_you" value={d.templateName} onChange={(e) => up({ templateName: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })} />
              <TextField label="Language" value={d.templateLanguage} onChange={(e) => up({ templateLanguage: e.target.value })} />
            </div>
          </div>
        )}
        <Switch checked={d.askFirst} onCheckedChange={(v) => up({ askFirst: v })} label="Ask me first" description="Each message waits in Approvals until you say send." />
        <TextField label="Don't send the same customer this again for (days)" type="number" min={1} max={365} value={d.cooldownDays} onChange={(e) => up({ cooldownDays: Math.max(1, Math.min(365, Number(e.target.value) || 1)) })} />
      </div>
    </Sheet>
  );
}

const statusTone: Record<LiveRun["status"], string> = { sent: "text-success", waiting: "text-accent-text", failed: "text-danger", skipped: "text-ink-3", declined: "text-ink-3" };

export function LiveAutomations({ biz }: { biz: { id: string; name: string } }) {
  const canEdit = usePerms().can("automations", "edit");
  const toast = useToast();
  const automations = useAutomations(biz.id);
  const runs = useRuns(biz.id, 100);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const toggle = async (a: LiveAutomation, on: boolean) => {
    setBusy(a.id);
    try {
      const d = toDraft(a);
      await api("/api/automations", { businessId: biz.id, id: a.id, name: d.name, trigger: d.trigger, quietDays: d.trigger === "quiet_days" ? d.quietDays : undefined, channel: d.channel, subject: d.subject || undefined, body: d.body, templateName: d.templateName || undefined, templateLanguage: d.templateName ? d.templateLanguage : undefined, askFirst: d.askFirst, active: on, cooldownDays: d.cooldownDays });
    } catch (e) {
      toast.show({ title: "Couldn't change it", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(null);
  };
  const remove = async (a: LiveAutomation) => {
    if (!confirm(`Delete “${a.name}”? Its history goes too.`)) return;
    try {
      await api("/api/automations/delete", { businessId: biz.id, id: a.id });
      toast.show({ title: "Deleted", tone: "success" });
    } catch (e) {
      toast.show({ title: "Couldn't delete", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
  };

  return (
    <Page>
      <ScreenHeader
        label={automations ? `${automations.filter((a) => a.active).length} on · ${automations.length} total` : "Automations"}
        title="Automations"
        sub="Messages that send themselves — with every WhatsApp and email rule checked first."
        actions={
          canEdit ? (
            <GlassButton variant="primary" size="md" leading={<Plus />} onClick={() => setEditing({ ...starters[0]!, name: "", subject: "", body: "", active: false })}>
              New
            </GlassButton>
          ) : undefined
        }
      />

      <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
        <div className="grid content-start gap-3">
          {automations === null ? (
            <Card>
              <p className="py-8 text-center text-12 text-ink-3">Loading…</p>
            </Card>
          ) : automations.length === 0 ? (
            <Reveal i={0}>
              <Card>
                <CardHead title="Start with one of these" meta="You can change the words before turning it on." />
                <div className="grid gap-2">
                  {starters.map((s) => (
                    <button key={s.name} type="button" disabled={!canEdit} onClick={() => setEditing({ ...s, active: false })} className="flex items-start gap-3 rounded-[12px] bg-white/[0.03] p-3 text-left shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)] transition-colors hover:bg-white/[0.06]">
                      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-accent/15 text-accent-text">{s.channel === "email" ? <Mail className="size-4" /> : <MessageCircle className="size-4" />}</span>
                      <span>
                        <span className="block text-13 font-medium text-ink">{s.name}</span>
                        <span className="block text-12 text-ink-2">{s.blurb}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </Card>
            </Reveal>
          ) : (
            automations.map((a, i) => (
              <Reveal key={a.id} i={i}>
                <Card>
                  <div className="flex items-start gap-3">
                    <span className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-full", a.active ? "bg-accent/15 text-accent-text" : "bg-white/[0.06] text-ink-3")}>
                      {a.channel === "email" ? <Mail className="size-4" /> : <MessageCircle className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-14 font-medium text-ink">{a.name}</p>
                      <p className="text-12 text-ink-2">
                        {triggerLabel(a)} → {a.channel === "email" ? "email" : "WhatsApp"}
                        {a.ask_first ? " · asks you first" : " · sends on its own"}
                      </p>
                      <p className="mt-1.5 line-clamp-2 text-12 text-ink-3">{a.body || `Template: ${a.template_name}`}</p>
                    </div>
                    <Switch hideLabel label={`${a.name} on`} checked={a.active} disabled={busy === a.id || !canEdit} onCheckedChange={(v) => void toggle(a, v)} />
                  </div>
                  {canEdit && <div className="mt-3 flex gap-1.5">
                    <GlassButton size="sm" variant="ghost" leading={<Pencil />} onClick={() => setEditing(toDraft(a))}>
                      Edit
                    </GlassButton>
                    <GlassButton size="sm" variant="ghost" leading={<Trash2 />} onClick={() => void remove(a)}>
                      Delete
                    </GlassButton>
                  </div>}
                </Card>
              </Reveal>
            ))
          )}
        </div>

        <Reveal i={1}>
          <Card>
            <CardHead title="What happened" meta="Every run, including ones the rules stopped" />
            {runs && runs.length ? (
              <ul className="space-y-2.5">
                {runs.slice(0, 30).map((r) => (
                  <li key={r.id} className="flex items-start gap-2 text-12">
                    <Repeat className="mt-0.5 size-3.5 shrink-0 text-ink-3" />
                    <span className="min-w-0 flex-1">
                      <span className="text-ink">{r.automation?.name ?? "Automation"}</span>
                      <span className="text-ink-2"> → {contactLabel(r.contact)}</span>
                      <span className={cn("block", statusTone[r.status])}>
                        {r.status === "waiting" ? "Waiting for your OK" : r.status[0]!.toUpperCase() + r.status.slice(1)}
                        {r.reason ? <span className="text-ink-3"> · {r.reason}</span> : null}
                      </span>
                    </span>
                    <span className="shrink-0 text-ink-3">{shortWhen(r.created_at)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-13 text-ink-2">Nothing yet. Automations run when customers write, and quiet-customer checks run every morning.</p>
            )}
          </Card>
        </Reveal>
      </div>
      <Editor draft={editing} onClose={() => setEditing(null)} businessId={biz.id} />
    </Page>
  );
}

/** Ask-first messages waiting for a yes or no. */
export function LiveApprovals({ biz }: { biz: { id: string; name: string } }) {
  const canEdit = usePerms().can("automations", "edit");
  const toast = useToast();
  const runs = useRuns(biz.id, 200);
  const [busy, setBusy] = useState<string | null>(null);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const waiting = (runs ?? []).filter((r) => r.status === "waiting" && !gone.has(r.id));

  const answer = async (r: LiveRun, decision: "send" | "decline") => {
    setBusy(r.id);
    try {
      await api("/api/automations/decide", { businessId: biz.id, runId: r.id, decision });
      setGone((g) => new Set(g).add(r.id));
      toast.show({ title: decision === "send" ? `Sent to ${contactLabel(r.contact)}` : "Not sent", tone: decision === "send" ? "success" : "info" });
    } catch (e) {
      toast.show({ title: decision === "send" ? "Not sent" : "Couldn't do that", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
      setGone((g) => new Set(g).add(r.id));
    }
    setBusy(null);
  };

  return (
    <Page>
      <ScreenHeader label={runs ? `${waiting.length} waiting` : "Approvals"} title="Approvals" sub="Automated messages set to “ask me first”. Nothing goes out until you say send." />
      {runs === null ? (
        <Card>
          <p className="py-8 text-center text-12 text-ink-3">Loading…</p>
        </Card>
      ) : waiting.length === 0 ? (
        <Reveal i={0}>
          <Card className="py-12 text-center">
            <CheckCircle2 className="mx-auto size-7 text-success" />
            <p className="k1-serif mt-3 text-[26px] text-ink">All clear</p>
            <p className="mt-1 text-13 text-ink-2">Nothing is waiting for you.</p>
          </Card>
        </Reveal>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          <AnimatePresence initial={false}>
            {waiting.map((r) => (
              <motion.li key={r.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={spring.soft}>
                <Card className="h-full">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="k1-label flex items-center gap-1.5">
                        {r.automation?.channel === "whatsapp" ? <MessageCircle className="size-3" /> : <Mail className="size-3" />}
                        {r.automation?.name ?? "Automation"}
                      </p>
                      <p className="mt-1 truncate text-14 font-medium text-ink">To {contactLabel(r.contact)}</p>
                    </div>
                    <span className="flex shrink-0 items-center gap-1 text-11 text-ink-3">
                      <Clock3 className="size-3" />
                      {shortWhen(r.created_at)}
                    </span>
                  </div>
                  {r.automation?.subject && <p className="mt-2 text-12 text-ink-2">Subject: {r.automation.subject.replace(/\{name\}/gi, (r.contact?.name ?? "there").split(" ")[0]!).replace(/\{brand\}/gi, biz.name)}</p>}
                  <p className="mt-2 line-clamp-4 text-13 whitespace-pre-line text-ink-2">
                    {(r.automation?.body || `Template: ${r.automation?.template_name}`).replace(/\{name\}/gi, (r.contact?.name ?? "there").split(" ")[0]!).replace(/\{brand\}/gi, biz.name)}
                  </p>
                  {canEdit && <div className="mt-4 flex gap-2">
                    <GlassButton variant="ghost" size="md" leading={<X />} disabled={busy === r.id} onClick={() => void answer(r, "decline")}>
                      Don&apos;t send
                    </GlassButton>
                    <GlassButton variant="primary" size="md" wide className="flex-1" leading={<Check />} loading={busy === r.id} onClick={() => void answer(r, "send")}>
                      Send
                    </GlassButton>
                  </div>}
                </Card>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </Page>
  );
}
