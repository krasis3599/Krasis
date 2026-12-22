"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, Hand, RotateCcw, X } from "lucide-react";
import { Chip } from "@/components/glass/Chip";
import { GlassButton } from "@/components/glass/GlassButton";
import { Segmented } from "@/components/glass/Segmented";
import { Sheet } from "@/components/glass/Sheet";
import { useToast } from "@/components/glass/Toast";
import { ReplyBox, ThreadMessages, statusChip, when, type Thread, type TicketStatus } from "@/components/account/LiveSupport";
import { api } from "@/lib/live/client";
import { cn } from "@/lib/cn";

const adminApi = <T,>(path: string, body?: unknown) => api<T>(path, body, "k1-admin-auth");

type Row = { id: string; subject: string; status: TicketStatus; brand: string; openedBy: string; acceptedBy: string | null; acceptedByMe: boolean; waiting: boolean; lastMessageAt: string; createdAt: string };
type View = "new" | "mine" | "open" | "closed";

/** Tickets that need an admin: new ones nobody has accepted, and accepted ones where the customer wrote last. */
export const needsYou = (t: Row) => t.status === "open" || (t.status === "accepted" && t.waiting);

const adminStatus: Record<TicketStatus, string> = { open: "New", accepted: "Accepted", closed: "Closed" };

export function useSupportTickets() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setRows((await adminApi<{ tickets: Row[] }>("/api/admin/support")).tickets);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load tickets.");
    }
  }, []);
  useEffect(() => {
    // Loads from the server; the state is set when the answer comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const t = setInterval(() => void load(), 30_000);
    return () => clearInterval(t);
  }, [load]);
  return { rows, error, reload: load };
}

export function AdminSupport({ rows, error, reload }: { rows: Row[] | null; error: string | null; reload: () => Promise<void> }) {
  const [view, setView] = useState<View>("new");
  const [openId, setOpenId] = useState<string | null>(null);
  const all = rows ?? [];
  const lists: Record<View, Row[]> = {
    new: all.filter((t) => t.status === "open"),
    mine: all.filter((t) => t.status === "accepted" && t.acceptedByMe),
    open: all.filter((t) => t.status !== "closed"),
    closed: all.filter((t) => t.status === "closed"),
  };
  const shown = lists[view];
  const empty: Record<View, string> = { new: "No new tickets. All caught up.", mine: "You haven't accepted any open tickets.", open: "No open tickets.", closed: "No closed tickets yet." };
  return (
    <div className="space-y-3">
      <Segmented
        ariaLabel="Which tickets"
        size="sm"
        value={view}
        onChange={setView}
        options={[
          { value: "new", label: `New · ${lists.new.length}` },
          { value: "mine", label: `Mine · ${lists.mine.length}` },
          { value: "open", label: `All open · ${lists.open.length}` },
          { value: "closed", label: "Closed" },
        ]}
      />
      <div className="k1-surface overflow-hidden p-0">
        {error ? (
          <p role="alert" className="flex justify-center gap-2 py-12 text-12 text-danger">
            <AlertTriangle className="mt-px size-3.5 shrink-0" /> {error}
          </p>
        ) : !rows ? (
          <p className="py-12 text-center text-12 text-ink-3">Loading…</p>
        ) : shown.length === 0 ? (
          <p className="py-12 text-center text-13 text-ink-2">{empty[view]}</p>
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {shown.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => setOpenId(t.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.04] focus-visible:bg-white/[0.04] focus-visible:outline-none">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      {needsYou(t) && <span className="size-2 shrink-0 rounded-full bg-accent" aria-label="Needs a reply" />}
                      <span className={cn("truncate text-13 text-ink", needsYou(t) && "font-medium")}>{t.subject}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-11 text-ink-3">
                      {t.brand} · {t.openedBy} · {when(t.lastMessageAt)}
                      {t.acceptedBy ? ` · with ${t.acceptedByMe ? "you" : t.acceptedBy}` : ""}
                    </span>
                  </span>
                  <Chip tone={t.status === "open" ? "warning" : statusChip[t.status].tone} size="sm">
                    {t.status === "accepted" && t.waiting ? "Customer replied" : adminStatus[t.status]}
                  </Chip>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <TicketPanel id={openId} onClose={() => setOpenId(null)} onChanged={reload} />
    </div>
  );
}

function TicketPanel({ id, onClose, onChanged }: { id: string | null; onClose: () => void; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const [thread, setThread] = useState<(Thread & { brand: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!id) return;
    try {
      setThread(await adminApi<Thread & { brand: string }>(`/api/admin/support/thread?id=${id}`));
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
  const act = async (action: "accept" | "close" | "reopen") => {
    if (!id) return;
    setBusy(action);
    try {
      await adminApi("/api/admin/support/action", { action, id });
      toast.show({ title: action === "accept" ? "Ticket accepted" : action === "close" ? "Ticket closed" : "Ticket reopened", tone: "success" });
      await Promise.all([load(), onChanged()]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy(null);
    }
  };
  return (
    <Sheet open={id !== null} onOpenChange={(o) => !o && (onClose(), setTimeout(() => setThread(null), 300))} title={t?.ticket.subject ?? "Ticket"} description={t ? `${t.brand} · raised ${when(t.ticket.createdAt)}` : undefined}>
      {!t ? (
        <p className="py-6 text-center text-12 text-ink-3">{error ?? "Loading…"}</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone={t.ticket.status === "open" ? "warning" : statusChip[t.ticket.status].tone} dot size="sm">
              {adminStatus[t.ticket.status]}
            </Chip>
            {t.ticket.acceptedBy && t.ticket.status !== "open" && <span className="text-12 text-ink-3">Accepted by {t.ticket.acceptedBy}</span>}
          </div>
          <ThreadMessages messages={t.messages} ownSide="krasis" />
          {t.ticket.status === "open" && (
            <div className="rounded-[12px] bg-white/[0.04] p-3">
              <p className="text-13 text-ink-2">Accept this ticket to reply. The customer sees that Krasis has picked it up.</p>
              <GlassButton className="mt-2" variant="primary" size="md" leading={<Hand />} loading={busy === "accept"} onClick={() => void act("accept")}>
                Accept ticket
              </GlassButton>
            </div>
          )}
          {t.ticket.status === "accepted" && (
            <ReplyBox
              placeholder="Never ask for their password."
              onSend={async (text) => {
                await adminApi("/api/admin/support/action", { action: "reply", id: t.ticket.id, body: text });
                await Promise.all([load(), onChanged()]);
              }}
            />
          )}
          <div className="flex flex-wrap gap-2">
            {t.ticket.status !== "closed" ? (
              <GlassButton variant="ghost" size="sm" leading={t.ticket.status === "open" ? <X /> : <Check />} loading={busy === "close"} onClick={() => void act("close")}>
                {t.ticket.status === "open" ? "Close without replying" : "Close ticket"}
              </GlassButton>
            ) : (
              <GlassButton variant="secondary" size="sm" leading={<RotateCcw />} loading={busy === "reopen"} onClick={() => void act("reopen")}>
                Reopen
              </GlassButton>
            )}
          </div>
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
