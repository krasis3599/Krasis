"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Bell, BellOff, Check, Copy, Mail, MessageSquarePlus, Send, X } from "lucide-react";
import { Card, CardHead, Reveal } from "@/components/app/ui";
import { Chip, type Tone } from "@/components/glass/Chip";
import { GlassButton } from "@/components/glass/GlassButton";
import { Sheet } from "@/components/glass/Sheet";
import { TextArea, TextField } from "@/components/glass/Field";
import { useToast } from "@/components/glass/Toast";
import { api } from "@/lib/live/client";
import { needsHomeScreen, pushState, turnOffPush, turnOnPush, type PushState } from "@/lib/live/push";
import { cn } from "@/lib/cn";

export const SUPPORT_EMAIL = "contact@krasis.in";

export type TicketStatus = "open" | "accepted" | "closed";
export type ThreadMessage = { id: string; fromKrasis: boolean; mine: boolean; author: string; body: string; createdAt: string };
export type Thread = {
  ticket: { id: string; subject: string; status: TicketStatus; createdAt: string; acceptedAt: string | null; closedAt: string | null; acceptedBy: string | null };
  messages: ThreadMessage[];
};
type TicketRow = { id: string; subject: string; status: TicketStatus; waiting: boolean; lastMessageAt: string; createdAt: string; openedBy: string };
type SupportList = { email: string; pushKey: string | null; unread: number; tickets: TicketRow[] };

/** Fired after the Support screen loads or changes tickets, so the unread badge refreshes. */
const CHANGED = "k1-support-changed";

/**
 * How many tickets have a Krasis reply nobody on the brand has read, checked every minute
 * (and when the window comes back into view). Pops up a note when a new reply arrives.
 */
export function useSupportUnread(businessId: string | null, onNewReply?: (subject: string) => void): number {
  const [unread, setUnread] = useState(0);
  const seen = useRef<Map<string, string> | null>(null);
  const cb = useRef(onNewReply);
  useEffect(() => {
    cb.current = onNewReply;
  }, [onNewReply]);
  useEffect(() => {
    if (!businessId) return;
    let stop = false;
    const check = async () => {
      try {
        const r = await api<SupportList>(`/api/support?businessId=${businessId}`);
        if (stop) return;
        const now = new Map(r.tickets.filter((t) => t.waiting).map((t) => [t.id, t.lastMessageAt]));
        // Only pop up for replies that arrived while the app was open, not ones already waiting.
        if (seen.current) for (const t of r.tickets) if (t.waiting && seen.current.get(t.id) !== t.lastMessageAt) cb.current?.(t.subject);
        seen.current = now;
        setUnread(r.unread);
      } catch {
        /* offline or signed out: keep the last count */
      }
    };
    void check();
    const t = setInterval(() => void check(), 60_000);
    const onVis = () => document.visibilityState === "visible" && void check();
    const onChanged = () => void check();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener(CHANGED, onChanged);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener(CHANGED, onChanged);
    };
  }, [businessId]);
  return businessId ? unread : 0;
}

/** Turn phone/computer notifications on or off for this browser. */
function NotifyCard({ pushKey }: { pushKey: string | null }) {
  const toast = useToast();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void pushState().then((s) => live && setState(s));
    return () => {
      live = false;
    };
  }, []);
  if (!pushKey || !state) return null;
  const toggle = async () => {
    setBusy(true);
    try {
      const next = state === "on" ? await turnOffPush() : await turnOnPush(pushKey);
      setState(next);
      if (next === "on") toast.show({ title: "Notifications on", detail: "You’ll get one on this device when Krasis replies.", tone: "success" });
      if (next === "blocked") toast.show({ title: "Notifications are blocked", detail: "Allow them for this site in your browser settings, then try again.", tone: "warning" });
    } catch {
      toast.show({ title: "Couldn’t turn on notifications", detail: "Try again in a moment.", tone: "warning" });
    } finally {
      setBusy(false);
    }
  };
  const iphone = needsHomeScreen();
  return (
    <div className="mt-3 rounded-[10px] bg-white/[0.04] p-3">
      <p className="flex items-center gap-2 text-13 font-medium text-ink">
        <Bell className="size-4 text-accent-text" strokeWidth={1.7} /> Notify me when Krasis replies
      </p>
      {state === "unsupported" ? (
        <p className="mt-1 text-12 text-ink-3">
          {iphone ? "On iPhone and iPad, add Krasis One to your Home Screen first (Share → Add to Home Screen), then open it from there." : "This browser can’t show notifications. You’ll still see a dot here when Krasis replies."}
        </p>
      ) : state === "blocked" ? (
        <p className="mt-1 text-12 text-ink-3">Notifications are blocked for this site. Allow them in your browser’s site settings, then reload.</p>
      ) : (
        <>
          <p className="mt-1 text-12 text-ink-3">{state === "on" ? "On for this device. You’ll get a notification even when the app is closed." : "Get a notification on this phone or computer, even when the app is closed."}</p>
          <GlassButton className="mt-2" variant={state === "on" ? "ghost" : "secondary"} size="sm" disabled={busy} leading={state === "on" ? <BellOff /> : <Bell />} onClick={() => void toggle()}>
            {state === "on" ? "Turn off on this device" : "Turn on notifications"}
          </GlassButton>
        </>
      )}
    </div>
  );
}

export const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export const statusChip: Record<TicketStatus, { label: string; tone: Tone }> = {
  open: { label: "Waiting for Krasis", tone: "warning" },
  accepted: { label: "In progress", tone: "info" },
  closed: { label: "Closed", tone: "neutral" },
};

/** The messages of one ticket, oldest first, as a simple conversation. */
export function ThreadMessages({ messages, ownSide }: { messages: ThreadMessage[]; ownSide: "customer" | "krasis" }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void end.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);
  return (
    <ol className="space-y-2.5" aria-label="Messages">
      {messages.map((m) => {
        const ours = ownSide === "krasis" ? m.fromKrasis : !m.fromKrasis;
        return (
          <li key={m.id} className={cn("flex flex-col", ours ? "items-end" : "items-start")}>
            <div className={cn("max-w-[85%] rounded-[12px] px-3 py-2 text-13 leading-relaxed whitespace-pre-wrap break-words", ours ? "bg-accent-tint text-ink" : "bg-white/[0.06] text-ink")}>{m.body}</div>
            <p className="mt-1 text-11 text-ink-3">
              {m.author} · {when(m.createdAt)}
            </p>
          </li>
        );
      })}
      <div ref={end} />
    </ol>
  );
}

/** Reply box shared by the app and the admin panel. */
export function ReplyBox({ onSend, disabled, placeholder }: { onSend: (text: string) => Promise<void>; disabled?: boolean; placeholder?: string }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onSend(text.trim());
      setText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't send that.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="space-y-2" onSubmit={(e) => (e.preventDefault(), void send())}>
      <TextArea label="Your reply" value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} rows={3} placeholder={placeholder} disabled={disabled || busy} />
      {error && (
        <p role="alert" className="flex gap-2 text-12 text-danger">
          <AlertTriangle className="mt-px size-3.5 shrink-0" /> {error}
        </p>
      )}
      <GlassButton type="submit" variant="primary" size="md" leading={<Send />} loading={busy} disabled={disabled || !text.trim()}>
        Send
      </GlassButton>
    </form>
  );
}

function NewTicket({ open, onOpenChange, businessId, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; businessId: string; onDone: (id: string) => void }) {
  const toast = useToast();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ id: string }>("/api/support", { businessId, subject: subject.trim(), body: body.trim() });
      toast.show({ title: "Ticket sent to Krasis", tone: "success" });
      setSubject("");
      setBody("");
      onOpenChange(false);
      onDone(r.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't send it.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Raise a ticket" description="Tell us what's wrong or what you need. Someone from Krasis picks it up and replies right here.">
      <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), void save())}>
        <TextField label="Subject" required autoFocus value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} placeholder="WhatsApp messages aren't sending" />
        <TextArea label="What's happening" required value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000} rows={5} placeholder="What you tried, what you expected, and what happened instead." />
        <p className="text-12 text-ink-3">Never put your password in a ticket. Krasis will never ask for it.</p>
        {error && (
          <p role="alert" className="flex gap-2 text-12 text-danger">
            <AlertTriangle className="mt-px size-3.5 shrink-0" /> {error}
          </p>
        )}
        <GlassButton type="submit" variant="primary" size="lg" wide className="w-full" loading={busy} disabled={!subject.trim() || !body.trim()}>
          Send to Krasis
        </GlassButton>
      </form>
    </Sheet>
  );
}

function TicketSheet({ id, onClose, onChanged }: { id: string | null; onClose: () => void; onChanged: () => void }) {
  const [thread, setThread] = useState<Thread | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const load = useCallback(async () => {
    if (!id) return;
    try {
      setThread(await api<Thread>(`/api/support/thread?id=${id}`));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the ticket.");
    }
  }, [id]);
  useEffect(() => {
    // Loads from the server; the state is set when the answer comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const t = setInterval(() => void load(), 15_000);
    return () => clearInterval(t);
  }, [load]);
  const t = thread?.ticket.id === id ? thread : null;
  const close = async () => {
    if (!id) return;
    setClosing(true);
    try {
      await api("/api/support/close", { id });
      await load();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't close it.");
    } finally {
      setClosing(false);
    }
  };
  return (
    <Sheet open={id !== null} onOpenChange={(o) => !o && (onClose(), setTimeout(() => setThread(null), 300))} title={t?.ticket.subject ?? "Ticket"} description={t ? `Raised ${when(t.ticket.createdAt)}` : undefined}>
      {!t ? (
        <p className="py-6 text-center text-12 text-ink-3">{error ?? "Loading…"}</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone={statusChip[t.ticket.status].tone} dot size="sm">
              {statusChip[t.ticket.status].label}
            </Chip>
            {t.ticket.status === "open" && <p className="text-12 text-ink-3">We’ll reply here as soon as someone picks it up.</p>}
          </div>
          <ThreadMessages messages={t.messages} ownSide="customer" />
          {t.ticket.status === "closed" ? (
            <p className="rounded-[10px] bg-white/[0.04] px-3 py-2 text-12 text-ink-2">This ticket is closed. Raise a new one if you still need help.</p>
          ) : (
            <>
              <ReplyBox
                onSend={async (text) => {
                  await api("/api/support/reply", { id: t.ticket.id, body: text });
                  await load();
                  onChanged();
                }}
              />
              <GlassButton variant="ghost" size="sm" leading={<X />} loading={closing} onClick={() => void close()}>
                Close ticket (it’s sorted)
              </GlassButton>
            </>
          )}
          {error && (
            <p role="alert" className="flex gap-2 text-12 text-danger">
              <AlertTriangle className="mt-px size-3.5 shrink-0" /> {error}
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** The Support part of the Help screen: email Krasis, or raise and follow tickets. */
export function LiveSupport({ businessId }: { businessId: string | null }) {
  const toast = useToast();
  const [tickets, setTickets] = useState<TicketRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pushKey, setPushKey] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!businessId) return;
    try {
      const r = await api<SupportList>(`/api/support?businessId=${businessId}`);
      setTickets(r.tickets);
      setPushKey(r.pushKey);
      setError(null);
      window.dispatchEvent(new Event(CHANGED));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load your tickets.");
    }
  }, [businessId]);
  useEffect(() => {
    // Loads from the server; the state is set when the answer comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const t = setInterval(() => void load(), 60_000);
    return () => clearInterval(t);
  }, [load]);
  // A tapped notification opens /app/help?ticket=…: show that ticket.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("ticket");
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenId(id);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.show({ title: SUPPORT_EMAIL });
    }
  };
  const open = tickets?.filter((t) => t.status !== "closed") ?? [];
  const closed = tickets?.filter((t) => t.status === "closed") ?? [];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Reveal>
        <Card className="h-full">
          <CardHead
            title="Your tickets"
            meta="Ask Krasis anything. Replies show up here."
            action={
              businessId ? (
                <GlassButton variant="primary" size="sm" leading={<MessageSquarePlus />} onClick={() => setAdding(true)}>
                  New ticket
                </GlassButton>
              ) : undefined
            }
          />
          {!businessId ? (
            <p className="py-4 text-13 text-ink-2">Tickets need a brand on your account. Email us instead.</p>
          ) : error ? (
            <p role="alert" className="flex gap-2 py-4 text-12 text-danger">
              <AlertTriangle className="mt-px size-3.5 shrink-0" /> {error}
            </p>
          ) : !tickets ? (
            <p className="py-4 text-center text-12 text-ink-3">Loading…</p>
          ) : tickets.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-13 text-ink-2">No tickets yet.</p>
              <p className="mt-1 text-12 text-ink-3">Something not working, or need a hand? Raise one and we’ll reply here.</p>
            </div>
          ) : (
            <ul className="-mx-2">
              {[...open, ...closed].map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setOpenId(t.id)} className="flex w-full items-center gap-3 rounded-[10px] px-2 py-2.5 text-left transition-colors hover:bg-white/[0.05] focus-visible:bg-white/[0.05] focus-visible:outline-none">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        {t.waiting && <span className="size-2 shrink-0 rounded-full bg-accent" aria-label="Krasis replied" />}
                        <span className={cn("truncate text-13", t.waiting ? "font-medium text-ink" : "text-ink")}>{t.subject}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-11 text-ink-3">
                        {t.waiting ? "Krasis replied · " : ""}
                        {when(t.lastMessageAt)}
                        {t.openedBy !== "You" ? ` · ${t.openedBy}` : ""}
                      </span>
                    </span>
                    <Chip tone={statusChip[t.status].tone} size="sm">
                      {statusChip[t.status].label}
                    </Chip>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Reveal>
      <Reveal i={1}>
        <Card className="h-full">
          <Mail className="size-5 text-accent-text" strokeWidth={1.7} />
          <p className="mt-2 text-14 font-medium text-ink">Email us</p>
          <p className="mt-1 text-13 text-ink-2">Prefer email? Write to the Krasis team any time.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a href={`mailto:${SUPPORT_EMAIL}`} className="text-14 font-medium text-accent-text hover:underline">
              {SUPPORT_EMAIL}
            </a>
            <GlassButton variant="ghost" size="sm" leading={copied ? <Check /> : <Copy />} onClick={() => void copy()} aria-label="Copy the email address">
              {copied ? "Copied" : "Copy"}
            </GlassButton>
          </div>
          <p className="mt-3 text-12 text-ink-3">Krasis will never ask for your password, by email or in a ticket.</p>
          {businessId && <NotifyCard pushKey={pushKey} />}
        </Card>
      </Reveal>
      {businessId && <NewTicket open={adding} onOpenChange={setAdding} businessId={businessId} onDone={(id) => (void load(), setOpenId(id))} />}
      <TicketSheet id={openId} onClose={() => (setOpenId(null), void load())} onChanged={() => void load()} />
    </div>
  );
}
