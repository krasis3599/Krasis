"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus, TerminalSquare, Workflow, X } from "lucide-react";
import { Glass } from "@/components/glass/Glass";
import { Sheet } from "@/components/glass/Sheet";
import { spring } from "@/lib/motion";
import { GlassButton } from "@/components/glass/GlassButton";
import { useToast } from "@/components/glass/Toast";
import { AgentGraph } from "@/components/app/chat/AgentGraph";
import { time12 } from "@/components/app/ui";
import { useDemo } from "@/lib/store/demo";
import { useUI } from "@/lib/store/ui";
import { tables, type Activity } from "@/lib/mock/emberOak";
import { useMounted } from "@/lib/hooks/useMounted";
import { cn } from "@/lib/cn";
import { pick } from "@/lib/tenant";

const kindColour: Record<Activity["kind"], string> = {
  reply: "text-info",
  booking: "text-success",
  review: "text-warning",
  campaign: "text-accent-text",
  site: "text-ink-2",
  ad: "text-[#c7a7d9]",
};

function stamp(minsAgo: number) {
  const d = new Date(Date.now() - minsAgo * 60_000);
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" }).format(d);
}

/** Terminal-style activity log: monospace, timestamps, subtle colour coding. */
function ActivityLog() {
  const mounted = useMounted();
  const activity = useDemo((s) => s.activity);
  return (
    <div className="k1-scroll h-full overflow-y-auto bg-black/[0.22] p-3 font-mono text-12 leading-6">
      {mounted &&
        activity.map((a) => (
          <div key={a.id} className="flex gap-3">
            <span className="text-ink-3">{stamp(a.minsAgo)}</span>
            <span className={cn("shrink-0", kindColour[a.kind])}>▸ {a.kind.padEnd(8, " ")}</span>
            <span className="text-ink">{a.text}</span>
          </div>
        ))}
      <div className="flex gap-3 text-ink-3">
        <span>{mounted ? stamp(0) : ""}</span>
        <span className="animate-pulse">▍</span>
      </div>
    </div>
  );
}

function LatestRun() {
  const mounted = useMounted();
  const chat = useDemo((s) => s.chat);
  const run = [...chat].reverse().find((m) => m.role === "agent" && m.steps?.length);
  if (!mounted || !run) return <p className="p-6 text-13 text-ink-3">Ask Krasis One for something — its run shows up here as it works.</p>;
  const q = chat[chat.indexOf(run) - 1];
  return (
    <div className="k1-scroll h-full overflow-y-auto p-4">
      <p className="k1-label">{run.running ? "Running" : "Last run"}</p>
      <p className="mt-1 text-14 text-ink">{q?.text}</p>
      <div className="mt-4 rounded-[10px] bg-black/[0.2] p-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
        <AgentGraph steps={run.steps!} running={run.running} />
      </div>
    </div>
  );
}

export function NewBooking({ onDone }: { onDone?: () => void } = {}) {
  const toast = useToast();
  const add = useDemo((s) => s.addBooking);
  const setBookingOpen = useUI((s) => s.setBookingOpen);
  const close = () => setBookingOpen(false);
  const [name, setName] = useState("");
  const [party, setParty] = useState(pick(2, 1));
  const [time, setTime] = useState(pick("20:30", "16:00"));
  const [table, setTable] = useState(tables[0]!);
  const slots = pick(["18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00"], ["10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"]);
  const field = "h-8 w-full rounded-[8px] bg-white/[0.05] px-2.5 text-13 text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.09)] outline-none focus:shadow-[inset_0_0_0_1px_var(--k1-accent)]";
  return (
    <form
      className="flex h-full flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        add({ name: name.trim(), party, time, table, status: "confirmed", source: "Phone" });
        toast.show({ title: pick("Booking added", "Meeting booked"), detail: `${name.trim()} · ${party} ${pick("people", "attending")} · ${time12(time)}`, tone: "success" });
        setName("");
        (onDone ?? close)();
      }}
    >
      <label className="block">
        <span className="k1-label">{pick("Guest", "Client or lead")}</span>
        <input className={cn(field, "mt-1")} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" autoFocus />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <span className="k1-label">{pick("People", "Attending")}</span>
          <div className="mt-1 flex h-8 items-center justify-between rounded-[8px] bg-white/[0.05] px-1 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.09)]">
            <button type="button" className="grid size-6 place-items-center rounded-[6px] text-ink-2 hover:bg-white/[0.08]" onClick={() => setParty((p) => Math.max(1, p - 1))} aria-label="Fewer">
              <Minus className="size-3.5" />
            </button>
            <span className="k1-num text-13 text-ink">{party}</span>
            <button type="button" className="grid size-6 place-items-center rounded-[6px] text-ink-2 hover:bg-white/[0.08]" onClick={() => setParty((p) => Math.min(12, p + 1))} aria-label="More">
              <Plus className="size-3.5" />
            </button>
          </div>
        </div>
        <label>
          <span className="k1-label">Time</span>
          <select className={cn(field, "mt-1")} value={time} onChange={(e) => setTime(e.target.value)}>
            {slots.map((s) => (
              <option key={s} value={s}>
                {time12(s)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        <span className="k1-label">{pick("Table", "Where")}</span>
        <select className={cn(field, "mt-1")} value={table} onChange={(e) => setTable(e.target.value)}>
          {tables.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <div className="mt-auto flex justify-end gap-2">
        <GlassButton variant="ghost" size="md" onClick={() => (onDone ?? close)()}>
          Cancel
        </GlassButton>
        <GlassButton type="submit" variant="primary" size="md" disabled={!name.trim()}>
          Add booking
        </GlassButton>
      </div>
    </form>
  );
}

/** Right-hand panel inside the app: the activity log or the latest agent run. */
export function RightPanel() {
  const panel = useUI((s) => s.panel);
  const setPanel = useUI((s) => s.setPanel);
  return (
    <AnimatePresence>
      {panel && (
        <motion.aside
          key="panel"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={spring.snappy}
          className="absolute inset-y-0 right-0 z-30 w-[400px] max-w-full p-2"
          aria-label={panel === "activity" ? "Activity log" : "Agent run"}
        >
          <Glass variant="popover" radius={14} className="flex h-full flex-col overflow-hidden">
            <div className="flex h-11 shrink-0 items-center gap-1 border-b border-white/[0.06] px-2">
              {(
                [
                  ["activity", "Activity log", <TerminalSquare key="a" className="size-3.5" />],
                  ["agent", "Agent run", <Workflow key="b" className="size-3.5" />],
                ] as const
              ).map(([id, label, icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPanel(id)}
                  aria-pressed={panel === id}
                  className={cn("inline-flex h-7 items-center gap-1.5 rounded-[8px] px-2.5 text-12", panel === id ? "bg-white/[0.1] text-ink" : "text-ink-2 hover:bg-white/[0.05]")}
                >
                  {icon}
                  {label}
                </button>
              ))}
              <button type="button" onClick={() => setPanel(null)} aria-label="Close panel" className="ml-auto grid size-7 place-items-center rounded-[8px] text-ink-3 hover:bg-white/[0.07] hover:text-ink">
                <X className="size-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1">{panel === "activity" ? <ActivityLog /> : <LatestRun />}</div>
          </Glass>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

/** "New booking" as a sheet, opened from anywhere. */
export function BookingSheet() {
  const open = useUI((s) => s.bookingOpen);
  const setOpen = useUI((s) => s.setBookingOpen);
  return (
    <Sheet open={open} onOpenChange={setOpen} title={pick("New booking", "New meeting")} detents={[0.7, 0.92]}>
      <div className="-mx-4">
        <NewBooking />
      </div>
    </Sheet>
  );
}
