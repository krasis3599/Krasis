"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Armchair,
  CalendarPlus,
  Check,
  CircleSlash,
  MessageCircle,
  StickyNote,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { Avatar } from "@/components/glass/Avatar";
import { GlassButton } from "@/components/glass/GlassButton";
import { Segmented } from "@/components/glass/Segmented";
import { Sheet } from "@/components/glass/Sheet";
import { useToast } from "@/components/glass/Toast";
import { Card, Page, ScreenHeader, time12 } from "@/components/app/ui";
import { useDemo } from "@/lib/store/demo";
import { useUI } from "@/lib/store/ui";
import { tables, type Booking } from "@/lib/mock/emberOak";
import { useMounted } from "@/lib/hooks/useMounted";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { pick } from "@/lib/tenant";

const START = 8 * 60; // 8 am
const END = 23 * 60; // 11 pm
const SLOT = 30;
const LENGTH = pick(90, 45); // a sitting (or a meeting), in minutes
const ROW = 46;
const LANE_LABEL = 112;

const toMin = (t: string) => {
  const [h = 0, m = 0] = t.split(":").map(Number);
  return h * 60 + m;
};
const toHHMM = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

const statusLabel: Record<Booking["status"], string> = {
  confirmed: "Confirmed",
  seated: pick("Seated", "In the call"),
  done: "Done",
  "no-show": "No-show",
  pending: "Needs confirming",
};
const statusDot: Record<Booking["status"], string> = {
  confirmed: "bg-white/60",
  seated: "bg-accent",
  done: "bg-white/25",
  "no-show": "bg-danger",
  pending: "bg-warning",
};

function blockStyle(s: Booking["status"]) {
  switch (s) {
    case "seated":
      return "bg-[rgb(242_104_60/0.22)] shadow-[inset_0_0_0_1px_rgb(242_104_60/0.5)] text-ink";
    case "pending":
      return "bg-warning-tint shadow-[inset_0_0_0_1px_rgb(221_180_102/0.45)] text-ink [background-image:repeating-linear-gradient(135deg,transparent_0_6px,rgb(221_180_102/0.08)_6px_12px)]";
    case "done":
      return "bg-white/[0.03] shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)] text-ink-3";
    case "no-show":
      return "bg-danger-tint shadow-[inset_0_0_0_1px_rgb(227_138_121/0.3)] text-ink-3 line-through";
    default:
      return "bg-white/[0.08] shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.12)] text-ink";
  }
}

function useNowMinutes() {
  const mounted = useMounted();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const i = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(i);
  }, []);
  if (!mounted) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

/* ───────────────────────── timeline ───────────────────────── */

function Block({
  b,
  hourW,
  selected,
  clash,
  onSelect,
  onMove,
}: {
  b: Booking;
  hourW: number;
  selected: boolean;
  clash: boolean;
  onSelect: () => void;
  onMove: (time: string, table: string) => void;
}) {
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const pxPerMin = hourW / 60;
  const startMin = toMin(b.time);
  const lane = tables.indexOf(b.table);
  const movable = b.status === "confirmed" || b.status === "pending";

  const snapMin = drag ? Math.round(drag.dx / pxPerMin / SLOT) * SLOT : 0;
  const snapRow = drag ? Math.round(drag.dy / ROW) : 0;
  const newMin = Math.min(END - LENGTH, Math.max(START, startMin + snapMin));
  const newLane = Math.min(tables.length - 1, Math.max(0, lane + snapRow));

  return (
    <motion.button
      type="button"
      layout={!drag}
      transition={spring.snappy}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        start.current = { x: e.clientX, y: e.clientY, moved: false };
        if (movable)
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s || !movable) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        if (!s.moved && Math.hypot(dx, dy) < 5) return;
        s.moved = true;
        setDrag({ dx, dy });
      }}
      onPointerUp={() => {
        const s = start.current;
        start.current = null;
        if (s?.moved && drag) {
          setDrag(null);
          if (newMin !== startMin || newLane !== lane)
            onMove(toHHMM(newMin), tables[newLane]!);
        } else {
          setDrag(null);
          onSelect();
        }
      }}
      onPointerCancel={() => {
        start.current = null;
        setDrag(null);
      }}
      onKeyDown={(e) => {
        if (!movable) return;
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          const m = Math.min(
            END - LENGTH,
            Math.max(START, startMin + (e.key === "ArrowRight" ? SLOT : -SLOT)),
          );
          onMove(toHHMM(m), b.table);
        }
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          const l = Math.min(
            tables.length - 1,
            Math.max(0, lane + (e.key === "ArrowDown" ? 1 : -1)),
          );
          onMove(b.time, tables[l]!);
        }
      }}
      aria-label={`${b.name}, ${b.party} ${pick("people", "attending")}, ${time12(b.time)}, ${b.table}, ${statusLabel[b.status]}${movable ? ". Drag or use arrow keys to move." : ""}`}
      aria-pressed={selected}
      className={cn(
        "absolute top-[5px] flex h-[36px] touch-none items-center gap-1.5 overflow-hidden rounded-[8px] px-2 text-left text-12 outline-none select-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--k1-accent)]",
        blockStyle(b.status),
        movable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
        selected && "!shadow-[inset_0_0_0_1.5px_rgb(var(--k1-fg)/0.7)]",
        clash && !drag && "!shadow-[inset_0_0_0_1.5px_var(--k1-danger)]",
        drag &&
          "z-20 shadow-[0_12px_30px_rgb(0_0_0/0.45),inset_0_0_0_1.5px_var(--k1-accent)]",
      )}
      style={{
        left: (startMin - START) * pxPerMin + 2,
        width: LENGTH * pxPerMin - 4,
        transform: drag
          ? `translate(${(newMin - startMin) * pxPerMin}px, ${(newLane - lane) * ROW}px)`
          : undefined,
      }}
    >
      <span
        className={cn("size-1.5 shrink-0 rounded-full", statusDot[b.status])}
      />
      <span className="min-w-0 flex-1 truncate font-medium">
        {b.name.split(" ")[0]}
      </span>
      <span className="k1-num shrink-0 text-11 text-ink-3">
        {drag ? (
          time12(toHHMM(newMin))
        ) : (
          <>
            <Users className="mr-0.5 inline size-3" />
            {b.party}
          </>
        )}
      </span>
    </motion.button>
  );
}

function Timeline({
  bookings,
  selected,
  onSelect,
}: {
  bookings: Booking[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const move = useDemo((s) => s.moveBooking);
  const toast = useToast();
  const now = useNowMinutes();
  const scroller = useRef<HTMLDivElement>(null);
  const hourW = 96;
  const hours = Array.from(
    { length: (END - START) / 60 + 1 },
    (_, i) => START / 60 + i,
  );
  const width = ((END - START) / 60) * hourW;

  const clashes = useMemo(() => {
    const out = new Set<string>();
    const live = bookings.filter(
      (b) => b.status !== "done" && b.status !== "no-show",
    );
    for (const a of live)
      for (const c of live)
        if (
          a.id !== c.id &&
          a.table === c.table &&
          Math.abs(toMin(a.time) - toMin(c.time)) < LENGTH
        )
          out.add(a.id);
    return out;
  }, [bookings]);

  // Start scrolled to just before now (or the evening service).
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const focus = now && now > START && now < END ? now - 90 : 17 * 60;
    el.scrollLeft = Math.max(0, ((focus - START) / 60) * hourW);
    // only on first mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now === null]);

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex">
        {/* lane labels */}
        <div
          className="shrink-0 border-r border-white/[0.06]"
          style={{ width: LANE_LABEL }}
        >
          <div className="h-8 border-b border-white/[0.06]" />
          {tables.map((t) => (
            <div
              key={t}
              className="flex items-center gap-1.5 border-b border-white/[0.04] px-3 text-12 text-ink-2 last:border-b-0"
              style={{ height: ROW }}
            >
              <Armchair className="size-3.5 text-ink-3" />
              <span className="truncate">{t}</span>
            </div>
          ))}
        </div>
        {/* grid */}
        <div
          ref={scroller}
          className="k1-scroll min-w-0 flex-1 overflow-x-auto"
        >
          <div className="relative" style={{ width }}>
            <div className="relative h-8 border-b border-white/[0.06]">
              {hours.map((h, i) => (
                <span
                  key={h}
                  className="k1-num absolute top-2 -translate-x-1/2 text-11 text-ink-3 first:translate-x-0"
                  style={{ left: i * hourW }}
                >
                  {i === hours.length - 1 ? "" : time12(`${h}:00`)}
                </span>
              ))}
            </div>
            <div className="relative">
              {/* hour + half-hour rules */}
              {hours.map((h, i) => (
                <span
                  key={h}
                  className="absolute inset-y-0 w-px bg-white/[0.05]"
                  style={{ left: i * hourW }}
                  aria-hidden="true"
                >
                  <span
                    className="absolute inset-y-0 w-px bg-white/[0.025]"
                    style={{ left: hourW / 2 }}
                  />
                </span>
              ))}
              {tables.map((t) => (
                <div
                  key={t}
                  className="relative border-b border-white/[0.04] last:border-b-0"
                  style={{ height: ROW }}
                >
                  {bookings
                    .filter((b) => b.table === t)
                    .map((b) => (
                      <Block
                        key={b.id}
                        b={b}
                        hourW={hourW}
                        selected={selected === b.id}
                        clash={clashes.has(b.id)}
                        onSelect={() => onSelect(b.id)}
                        onMove={(time, table) => {
                          move(b.id, time, table);
                          toast.show({
                            title: pick("Booking moved", "Meeting moved"),
                            detail: `${b.name.split(" ")[0]} · ${time12(time)} · ${table}. Krasis One will let them know.`,
                            tone: "agent",
                          });
                        }}
                      />
                    ))}
                </div>
              ))}
              {now !== null && now > START && now < END && (
                <div
                  className="pointer-events-none absolute inset-y-0 z-10 w-px bg-accent"
                  style={{ left: ((now - START) / 60) * hourW }}
                  aria-hidden="true"
                >
                  <span className="absolute -top-[3px] -left-[3px] size-[7px] rounded-full bg-accent" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/[0.06] px-3 py-2 text-11 text-ink-3">
        {(["confirmed", "pending", "seated", "done", "no-show"] as const).map(
          (s) => (
            <span key={s} className="flex items-center gap-1.5">
              <i className={cn("size-1.5 rounded-full", statusDot[s])} />{" "}
              {statusLabel[s]}
            </span>
          ),
        )}
        <span className="ml-auto max-md:hidden">
          Drag to move · arrow keys work too
        </span>
      </div>
    </Card>
  );
}

/* ───────────────────────── list ───────────────────────── */

function List({
  bookings,
  selected,
  onSelect,
}: {
  bookings: Booking[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const groups: { label: string; items: Booking[] }[] = [
    {
      label: "Coming up",
      items: bookings.filter(
        (b) => b.status === "confirmed" || b.status === "pending",
      ),
    },
    {
      label: pick("In the room", "Happening now"),
      items: bookings.filter((b) => b.status === "seated"),
    },
    {
      label: "Earlier today",
      items: bookings.filter(
        (b) => b.status === "done" || b.status === "no-show",
      ),
    },
  ];
  return (
    <div className="space-y-4">
      {groups
        .filter((g) => g.items.length)
        .map((g) => (
          <section key={g.label}>
            <p className="k1-label mb-1.5 px-1">
              {g.label} · {g.items.length}
            </p>
            <Card className="p-1">
              <ul>
                {g.items.map((b) => (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(b.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-[9px] px-2.5 py-2 text-left",
                        selected === b.id
                          ? "bg-white/[0.08]"
                          : "hover:bg-white/[0.04]",
                      )}
                    >
                      <span className="k1-num w-14 shrink-0 text-13 text-ink">
                        {time12(b.time)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block truncate text-13 font-medium",
                            b.status === "no-show"
                              ? "text-ink-3 line-through"
                              : "text-ink",
                          )}
                        >
                          {b.name}
                        </span>
                        <span className="block truncate text-12 text-ink-3">
                          {b.party} {pick("people", "attending")} · {b.table}
                          {b.note ? ` · ${b.note}` : ""}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-11 text-ink-2">
                        <i
                          className={cn(
                            "size-1.5 rounded-full",
                            statusDot[b.status],
                          )}
                        />
                        {statusLabel[b.status]}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        ))}
    </div>
  );
}

/* ───────────────────────── detail ───────────────────────── */

function Detail({ b, onClose }: { b: Booking; onClose: () => void }) {
  const setStatus = useDemo((s) => s.setBookingStatus);
  const move = useDemo((s) => s.moveBooking);
  const log = useDemo((s) => s.log);
  const conversations = useDemo((s) => s.conversations);
  const toast = useToast();
  const conv = conversations.find(
    (c) => c.name.split(" ")[0] === b.name.split(" ")[0],
  );
  const act = (status: Booking["status"], msg: string) => {
    setStatus(b.id, status);
    log(`${b.name.split(" ")[0]} — ${msg.toLowerCase()}`, "booking");
    toast.show({
      title: msg,
      detail: `${b.name} · ${b.party} ${pick("people", "attending")}`,
      tone: "success",
    });
  };
  const field =
    "h-8 w-full rounded-[8px] bg-white/[0.05] px-2 text-13 text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.09)] outline-none focus:shadow-[inset_0_0_0_1px_var(--k1-accent)]";
  const slots = Array.from(
    { length: (END - LENGTH - START) / SLOT + 1 },
    (_, i) => toHHMM(START + i * SLOT),
  );
  return (
    <div>
      <div className="flex items-start gap-3">
        <Avatar name={b.name} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-14 font-semibold text-ink">{b.name}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-12 text-ink-2">
            <i className={cn("size-1.5 rounded-full", statusDot[b.status])} />
            {statusLabel[b.status]} · via {b.source}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="grid size-7 place-items-center rounded-[8px] text-ink-3 hover:bg-white/[0.07] hover:text-ink max-md:hidden"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <label>
          <span className="k1-label">Time</span>
          <select
            className={cn(field, "mt-1")}
            value={b.time}
            onChange={(e) => move(b.id, e.target.value)}
          >
            {slots.map((s) => (
              <option key={s} value={s}>
                {time12(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="col-span-2">
          <span className="k1-label">{pick("Table", "Where")}</span>
          <select
            className={cn(field, "mt-1")}
            value={b.table}
            onChange={(e) => move(b.id, b.time, e.target.value)}
          >
            {tables.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="k1-num mt-2 text-12 text-ink-3">
        {b.party} {b.party === 1 ? "person" : "people"} · {time12(b.time)} –{" "}
        {time12(toHHMM(toMin(b.time) + LENGTH))}
      </p>

      {b.note && (
        <p className="mt-3 flex items-start gap-2 rounded-[10px] bg-white/[0.04] p-2.5 text-12 text-ink-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
          <StickyNote className="mt-0.5 size-3.5 shrink-0 text-warning" />
          {b.note}
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-1.5">
        {b.status === "pending" && (
          <GlassButton
            size="sm"
            variant="primary"
            className="col-span-2"
            leading={<Check />}
            onClick={() => act("confirmed", pick("Booking confirmed", "Meeting confirmed"))}
          >
            {pick("Confirm booking", "Confirm meeting")}
          </GlassButton>
        )}
        {(b.status === "confirmed" || b.status === "pending") && (
          <>
            <GlassButton
              size="sm"
              variant={b.status === "confirmed" ? "primary" : "secondary"}
              leading={<UserCheck />}
              onClick={() => act("seated", pick("Guests seated", "Call started"))}
            >
              {pick("Seat now", "Start now")}
            </GlassButton>
            <GlassButton
              size="sm"
              variant="secondary"
              leading={<CircleSlash />}
              onClick={() => act("no-show", "Marked as no-show")}
            >
              No-show
            </GlassButton>
          </>
        )}
        {b.status === "seated" && (
          <GlassButton
            size="sm"
            variant="primary"
            className="col-span-2"
            leading={<Check />}
            onClick={() => act("done", pick("Table freed", "Meeting done"))}
          >
            {pick("Mark done · free table", "Mark done · add notes")}
          </GlassButton>
        )}
        {(b.status === "done" || b.status === "no-show") && (
          <p className="col-span-2 text-12 text-ink-3">
            {b.status === "done"
              ? pick("This sitting is finished.", "This meeting is done. Notes are in the client's timeline.")
              : pick("Krasis One will send a gentle “we missed you” tomorrow.", "Krasis One will send a friendly note with two new times.")}
          </p>
        )}
        {conv && (
          <Link
            href={`/app/inbox?c=${conv.id}`}
            className="col-span-2 mt-1 inline-flex h-7 items-center justify-center gap-1.5 rounded-[9px] text-12 text-ink-2 hover:bg-white/[0.06] hover:text-ink"
          >
            <MessageCircle className="size-3.5" /> Open chat with{" "}
            {b.name.split(" ")[0]}
          </Link>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── screen ───────────────────────── */

export function BookingsScreen() {
  const bookings = useDemo((s) => s.bookings);
  const setBookingOpen = useUI((s) => s.setBookingOpen);
  const mounted = useMounted();
  const wide = useMediaQuery("(min-width: 1024px)", true);
  const [view, setView] = useState<"timeline" | "list" | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const shownView = view ?? (wide ? "timeline" : "list");
  const sel = bookings.find((b) => b.id === selected) ?? null;

  const live = bookings.filter((b) => b.status !== "no-show");
  const covers = live.reduce((t, b) => t + b.party, 0);
  const seated = bookings
    .filter((b) => b.status === "seated")
    .reduce((t, b) => t + b.party, 0);
  const pending = bookings.filter((b) => b.status === "pending").length;
  const noShows = bookings.filter((b) => b.status === "no-show").length;

  const stats: [string, string, string?][] = [
    [pick("Bookings today", "Meetings today"), String(bookings.length)],
    [pick("Covers", "Attending"), String(covers)],
    [pick("In the room", "Happening now"), String(seated)],
    ["To confirm", String(pending), pending ? "text-warning" : undefined],
    ["No-shows", String(noShows)],
  ];

  return (
    <Page wide>
      <ScreenHeader
        label={pick("Bookings · today", "Meetings · today")}
        title={pick("Tonight’s room", "Today’s meetings")}
        sub={pick("Your team takes bookings on WhatsApp, Instagram and your website, and puts them here.", "Your team books discovery calls, design reviews and check-ins from WhatsApp, Instagram and krasis.in, and puts them here.")}
        actions={
          <>
            <Segmented
              size="sm"
              ariaLabel="View"
              value={shownView}
              onChange={setView}
              options={[
                { value: "timeline", label: "Timeline" },
                { value: "list", label: "List" },
              ]}
            />
            <GlassButton
              size="sm"
              variant="primary"
              leading={<CalendarPlus />}
              onClick={() => setBookingOpen(true)}
            >
              {pick("New booking", "New meeting")}
            </GlassButton>
          </>
        }
      />

      <div className="k1-scroll mb-3 flex gap-px overflow-x-auto rounded-card bg-white/[0.06] shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)] sm:grid sm:grid-cols-5">
        {stats.map(([k, v, tone]) => (
          <div
            key={k}
            className="min-w-[112px] flex-1 bg-[var(--k1-tile)] px-3 py-2.5"
          >
            <p className="k1-label">{k}</p>
            <p
              className={cn(
                "k1-num mt-0.5 text-20 font-semibold text-ink",
                tone,
              )}
              suppressHydrationWarning
            >
              {mounted ? v : "—"}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          {shownView === "timeline" ? (
            <Timeline
              bookings={bookings}
              selected={selected}
              onSelect={setSelected}
            />
          ) : (
            <List
              bookings={bookings}
              selected={selected}
              onSelect={setSelected}
            />
          )}
        </div>
        {wide && (
          <AnimatePresence mode="wait" initial={false}>
            {sel ? (
              <motion.div
                key={sel.id}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={spring.snappy}
              >
                <Card>
                  <Detail b={sel} onClose={() => setSelected(null)} />
                </Card>
              </motion.div>
            ) : (
              <motion.div
                key="none"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <Card className="grid min-h-[180px] place-items-center text-center">
                  <div>
                    <p className="k1-serif text-24 text-ink-2">
                      {pick("Pick a booking.", "Pick a meeting.")}
                    </p>
                    <p className="mt-1 text-12 text-ink-3">
                      {pick("Seat guests, move tables, or mark a no-show.", "Start a call, move it, or mark a no-show.")}
                    </p>
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      {!wide && (
        <>
          <Sheet
            open={!!sel}
            onOpenChange={(o) => !o && setSelected(null)}
            title={sel?.name ?? pick("Booking", "Meeting")}
            detents={[0.6, 0.92]}
          >
            {sel && <Detail b={sel} onClose={() => setSelected(null)} />}
          </Sheet>
        </>
      )}
    </Page>
  );
}
