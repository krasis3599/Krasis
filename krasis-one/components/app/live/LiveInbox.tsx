"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePerms } from "@/lib/live/seat";
import { AlertCircle, ArrowUp, Check, CheckCheck, ChevronLeft, Clock3, Mail, MessageCircle, Plus } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { Segmented } from "@/components/glass/Segmented";
import { Sheet } from "@/components/glass/Sheet";
import { TextArea, TextField } from "@/components/glass/Field";
import { useToast } from "@/components/glass/Toast";
import { api, ApiError } from "@/lib/live/client";
import { contactLabel, sendLive, useConversations, useMessages, WINDOW_MS, type Channel, type LiveConversation, type LiveMessage, type SendInput } from "@/lib/live/data";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { useUI } from "@/lib/store/ui";
import { cn } from "@/lib/cn";
import { providerName, type MailboxInfo } from "@/components/account/MailboxSettings";

/** Linked mailboxes (when the plan has them), and a quiet check for new mail while the inbox is open. */
function useMailboxes(businessId: string, on: boolean) {
  const [info, setInfo] = useState<MailboxInfo | null>(null);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    const load = () => api<MailboxInfo>(`/api/mailboxes?businessId=${businessId}`).then((d) => alive && setInfo(d)).catch(() => undefined);
    const check = () => {
      if (document.visibilityState !== "visible") return;
      api("/api/mailboxes/sync", { businessId }).then(load).catch(() => undefined);
    };
    void load();
    check();
    const t = setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", check);
    };
  }, [businessId, on]);
  return info;
}

const when = (iso: string) => {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
};

/** A send, with its request id kept across retries so a retry never sends twice. */
function useSender(onSent?: (conversationId: string) => void) {
  const toast = useToast();
  const rid = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const go = async (input: SendInput) => {
    if (busy) return false;
    rid.current ??= crypto.randomUUID();
    setBusy(true);
    setProblem(null);
    try {
      const r = await sendLive(input, rid.current);
      rid.current = null;
      onSent?.(r.conversationId);
      return true;
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, "error", "Couldn't send. Try again.");
      // Validation and rule errors mean the message did not go: a fresh id is safe for the next try.
      if (err.status >= 400 && err.status < 500) rid.current = null;
      setProblem(err);
      if (err.code !== "needs_opt_in" && err.code !== "needs_template") toast.show({ title: "Not sent", detail: err.message, tone: "warning" });
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { go, busy, problem, clear: () => setProblem(null) };
}

/** WhatsApp template fields, for messages outside the 24-hour window. */
function TemplateFields({ value, onChange }: { value: { name: string; language: string; params: string }; onChange: (v: { name: string; language: string; params: string }) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_96px]">
      <TextField label="Approved template" placeholder="order_update" value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })} />
      <TextField label="Language" value={value.language} onChange={(e) => onChange({ ...value, language: e.target.value })} />
      <TextField className="sm:col-span-2" label="Values, one per line or comma" placeholder="Priya, ₹450, Friday" value={value.params} onChange={(e) => onChange({ ...value, params: e.target.value })} />
    </div>
  );
}
const toTemplate = (t: { name: string; language: string; params: string }) => ({ name: t.name, language: t.language.trim() || "en", params: t.params.split(/[\n,]/).map((p) => p.trim()).filter(Boolean).slice(0, 10) });

function OptIn({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 text-12 text-ink-2">
      <input type="checkbox" className="mt-0.5 accent-[var(--k1-accent)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      This customer agreed to get WhatsApp messages from us. (WhatsApp requires it; we record when you confirmed.)
    </label>
  );
}

/* ───────────────────────── new message ───────────────────────── */

function NewMessage({ open, onOpenChange, businessId, onSent, mailboxes }: { open: boolean; onOpenChange: (o: boolean) => void; businessId: string; onSent: (id: string) => void; mailboxes: MailboxInfo | null }) {
  const [channel, setChannel] = useState<Channel>("email");
  const senders = mailboxes
    ? [...(mailboxes.builtin.on ? [{ id: "builtin", label: "Krasis One address" }] : []), ...mailboxes.mailboxes.filter((m) => m.status === "active").map((m) => ({ id: m.id, label: `${m.address} · ${providerName(m)}` }))]
    : [];
  const [fromPick, setFrom] = useState<string | null>(null);
  const from = fromPick && senders.some((x) => x.id === fromPick) ? fromPick : (mailboxes?.sender ?? undefined);
  const [name, setName] = useState("");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [tpl, setTpl] = useState({ name: "", language: "en", params: "" });
  const s = useSender((id) => {
    onSent(id);
    onOpenChange(false);
    setTo("");
    setName("");
    setSubject("");
    setBody("");
    setOptIn(false);
  });
  const ready = channel === "email" ? to.includes("@") && body.trim() : to.replace(/\D/g, "").length >= 10 && tpl.name && optIn;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="New message"
      description={channel === "email" ? "Sent with your business name. Replies land in this inbox." : "A new WhatsApp chat has to start with a template Meta approved."}
      footer={
        <GlassButton
          variant="primary"
          size="lg"
          className="w-full"
          disabled={!ready || s.busy}
          onClick={() =>
            s.go(
              channel === "email"
                ? { businessId, channel, to: { name: name.trim() || undefined, email: to.trim() }, subject: subject.trim() || undefined, body: body.trim(), from: senders.length > 1 ? from : undefined }
                : { businessId, channel, to: { name: name.trim() || undefined, phone: to }, template: toTemplate(tpl), optIn },
            )
          }
        >
          {s.busy ? "Sending…" : "Send"}
        </GlassButton>
      }
    >
      <div className="space-y-3">
        <Segmented
          size="sm"
          fullWidth
          ariaLabel="Channel"
          value={channel}
          onChange={setChannel}
          options={[
            { value: "email", label: <span className="flex items-center gap-1.5"><Mail className="size-3.5" /> Email</span> },
            { value: "whatsapp", label: <span className="flex items-center gap-1.5"><MessageCircle className="size-3.5" /> WhatsApp</span> },
          ]}
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <TextField label="Name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
          <TextField label={channel === "email" ? "Email" : "Phone"} type={channel === "email" ? "email" : "tel"} inputMode={channel === "email" ? "email" : "tel"} placeholder={channel === "email" ? "priya@example.com" : "98220 12345"} value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        {channel === "email" ? (
          <>
            {senders.length > 1 && (
              <label className="block">
                <span className="k1-label mb-1.5 block">From</span>
                <select
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="h-9 w-full rounded-[10px] bg-white/[0.05] px-3 text-13 text-ink outline-none shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] focus:shadow-[inset_0_0_0_1px_var(--k1-accent)]"
                >
                  {senders.map((x) => (
                    <option key={x.id} value={x.id} className="bg-canvas-2 text-ink">
                      {x.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <TextField label="Subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} />
            <TextArea label="Message" rows={6} maxLength={4096} value={body} onChange={(e) => setBody(e.target.value)} />
          </>
        ) : (
          <>
            <TemplateFields value={tpl} onChange={setTpl} />
            <OptIn checked={optIn} onChange={setOptIn} />
          </>
        )}
      </div>
    </Sheet>
  );
}

/* ───────────────────────── thread ───────────────────────── */

function Tick({ m }: { m: LiveMessage }) {
  if (m.direction === "in") return null;
  if (m.status === "failed") return <AlertCircle className="size-3 text-danger" aria-label="Failed" />;
  if (m.status === "queued") return <Clock3 className="size-3" aria-label="Sending" />;
  if (m.status === "sent") return <Check className="size-3" aria-label="Sent" />;
  return <CheckCheck className={cn("size-3", m.status === "read" && "text-accent-text")} aria-label={m.status === "read" ? "Read" : "Delivered"} />;
}

function Thread({ c, businessId, onBack }: { c: LiveConversation; businessId: string; onBack?: () => void }) {
  const canReply = usePerms().can("inbox", "edit");
  const messages = useMessages(c.id);
  const [text, setText] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [tpl, setTpl] = useState({ name: "", language: "en", params: "" });
  const s = useSender(() => (setText(""), setTpl({ name: "", language: "en", params: "" })));
  const end = useRef<HTMLDivElement>(null);
  const [now] = useState(() => Date.now());
  const windowOpen = c.channel === "email" || (c.last_inbound_at && now - new Date(c.last_inbound_at).getTime() < WINDOW_MS);
  const needOptIn = c.channel === "whatsapp" && !windowOpen && !c.contact?.whatsapp_opt_in;

  useEffect(() => {
    if (c.unread) api("/api/messages/read", { businessId, conversationId: c.id }).catch(() => undefined);
  }, [c.id, c.unread, businessId]);
  useEffect(() => {
    // Braces matter: newer browsers return a promise from scrollIntoView.
    end.current?.scrollIntoView({ block: "end" });
  }, [messages?.length]);

  const submit = () =>
    s.go(windowOpen ? { businessId, channel: c.channel, conversationId: c.id, body: text.trim() } : { businessId, channel: c.channel, conversationId: c.id, template: toTemplate(tpl), optIn: needOptIn ? optIn : undefined });
  const canSend = windowOpen ? text.trim().length > 0 : Boolean(tpl.name) && (!needOptIn || optIn);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-2 border-b border-white/[0.06] px-3 pt-[max(10px,env(safe-area-inset-top))] pb-2.5 lg:pt-3">
        {onBack && <GlassButton variant="icon" size="sm" aria-label="Back" onClick={onBack}><ChevronLeft /></GlassButton>}
        <div className="min-w-0 flex-1">
          <p className="truncate text-14 font-medium text-ink">{contactLabel(c.contact)}</p>
          <p className="truncate text-12 text-ink-3">
            {c.channel === "email" ? `Email · ${c.contact?.email ?? ""}` : `WhatsApp · +${c.contact?.phone ?? ""}`}
            {c.subject ? ` · ${c.subject}` : ""}
          </p>
        </div>
      </header>
      <div className="k1-scroll min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
        {messages === null && <p className="py-6 text-center text-12 text-ink-3">Loading…</p>}
        {messages?.map((m) => (
          <div key={m.id} className={cn("flex", m.direction === "out" ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[78%] rounded-[14px] px-3 py-2 text-13 leading-relaxed", m.direction === "out" ? "bg-accent/15 text-ink" : "bg-white/[0.07] text-ink")}>
              {m.subject && m.direction === "in" && <p className="mb-1 text-12 font-medium text-ink-2">{m.subject}</p>}
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className="mt-1 flex items-center justify-end gap-1 text-[10px] text-ink-3">
                {when(m.created_at)} <Tick m={m} />
              </p>
              {m.status === "failed" && m.error && <p className="mt-1 text-12 text-danger">Didn’t go: {m.error.replace(/_/g, " ")}</p>}
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      {canReply && <form
        className="shrink-0 space-y-2 border-t border-white/[0.06] px-3 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] md:max-lg:pb-28"
        onSubmit={(e) => (e.preventDefault(), canSend && submit())}
      >
        {windowOpen ? (
          <div className="flex items-end gap-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && canSend) {
                  e.preventDefault();
                  void submit();
                }
              }}
              rows={1}
              maxLength={4096}
              placeholder={c.channel === "email" ? "Write a reply" : "Write a WhatsApp message"}
              aria-label="Message"
              className="max-h-40 min-h-9 flex-1 resize-none rounded-[10px] bg-white/[0.05] px-3 py-2 text-13 text-ink outline-none shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] placeholder:text-ink-3 focus:shadow-[inset_0_0_0_1px_var(--k1-accent)] [field-sizing:content]"
            />
            <GlassButton type="submit" variant="primary" size="md" shape="pill" aria-label="Send" className="size-9 px-0" disabled={!canSend || s.busy}>
              <ArrowUp />
            </GlassButton>
          </div>
        ) : (
          <>
            <p className="text-12 text-ink-2">It’s been over 24 hours since they wrote, so WhatsApp only allows an approved template.</p>
            <TemplateFields value={tpl} onChange={setTpl} />
            {needOptIn && <OptIn checked={optIn} onChange={setOptIn} />}
            <GlassButton type="submit" variant="primary" size="md" shape="rounded" className="w-full" disabled={!canSend || s.busy}>
              {s.busy ? "Sending…" : "Send template"}
            </GlassButton>
          </>
        )}
      </form>}
    </div>
  );
}

/* ───────────────────────── screen ───────────────────────── */

/** The live inbox for the signed-in brand: real email and WhatsApp conversations. */
export function LiveInbox({ biz }: { biz: { id: string; name: string } }) {
  const perms = usePerms();
  const canWrite = perms.can("inbox", "edit");
  const mailboxes = useMailboxes(biz.id, perms.has("mailboxes"));
  const conversations = useConversations(biz.id);
  const wide = useMediaQuery("(min-width: 768px)", true);
  const setImmersive = useUI((s) => s.setImmersive);
  const [picked, setPicked] = useState<string | null>(null);
  const [compose, setCompose] = useState(false);
  const [filter, setFilter] = useState<"all" | Channel>("all");
  const list = useMemo(() => (conversations ?? []).filter((c) => filter === "all" || c.channel === filter), [conversations, filter]);
  const activeId = picked ?? (wide ? (list[0]?.id ?? null) : null);
  const active = (conversations ?? []).find((c) => c.id === activeId) ?? null;

  useEffect(() => {
    setImmersive(!wide && !!active);
    return () => setImmersive(false);
  }, [wide, active, setImmersive]);

  return (
    <div className="flex h-full min-h-0">
      <section className={cn("flex h-full min-h-0 w-full shrink-0 flex-col md:w-[300px] md:border-r md:border-white/[0.06]", active && "max-md:hidden")} aria-label="Conversations">
        <div className="shrink-0 space-y-2.5 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-2.5 lg:pt-3.5">
          <div className="flex items-baseline justify-between gap-2 px-1">
            <h1 className="k1-serif text-32 leading-none text-ink">Inbox</h1>
            <span className="k1-label flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-success" aria-hidden />{biz.name}</span>
          </div>
          <div className="flex items-center gap-2">
            <Segmented size="sm" fullWidth ariaLabel="Channel" value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, { value: "email", label: "Email" }, { value: "whatsapp", label: "WhatsApp" }]} />
            {canWrite && <GlassButton variant="icon" size="sm" aria-label="New message" onClick={() => setCompose(true)}><Plus /></GlassButton>}
          </div>
        </div>
        <ul className="k1-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3 max-lg:pb-36" aria-label="Conversations">
          {conversations === null && <li className="px-3 py-8 text-center text-12 text-ink-3">Loading…</li>}
          {conversations && list.length === 0 && (
            <li className="space-y-2 px-3 py-8 text-center">
              <p className="text-12 text-ink-3">No messages yet. When customers write, they show up here.</p>
              {canWrite && <GlassButton size="sm" onClick={() => setCompose(true)} leading={<Plus />}>New message</GlassButton>}
            </li>
          )}
          {list.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setPicked(c.id)}
                aria-current={c.id === activeId}
                className={cn("flex w-full items-start gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors", c.id === activeId ? "bg-white/[0.08]" : "hover:bg-white/[0.04]")}
              >
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-white/[0.07] text-ink-2">
                  {c.channel === "email" ? <Mail className="size-3.5" /> : <MessageCircle className="size-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={cn("truncate text-13", c.unread ? "font-semibold text-ink" : "text-ink")}>{contactLabel(c.contact)}</span>
                    <span className="shrink-0 text-[11px] text-ink-3">{when(c.last_message_at)}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="truncate text-12 text-ink-2">{c.preview ?? c.subject ?? ""}</span>
                    {c.unread > 0 && <span className="ml-auto grid h-4 min-w-4 shrink-0 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-ink">{c.unread}</span>}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {active ? (
        <section key={active.id} className="h-full min-h-0 min-w-0 flex-1" aria-label={`Conversation with ${contactLabel(active.contact)}`}>
          <Thread c={active} businessId={biz.id} onBack={wide ? undefined : () => setPicked(null)} />
        </section>
      ) : (
        <div className="grid flex-1 place-items-center max-md:hidden">
          <p className="k1-serif text-24 text-ink-3">Pick a conversation.</p>
        </div>
      )}
      <NewMessage open={compose} onOpenChange={setCompose} businessId={biz.id} onSent={setPicked} mailboxes={mailboxes} />
    </div>
  );
}
