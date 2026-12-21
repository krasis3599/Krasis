"use client";

import { BASE } from "@/lib/base";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight, ImagePlus, Megaphone, Star, TerminalSquare } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { ApproveButton } from "@/components/glass/MorphButton";
import { Odometer } from "@/components/glass/Odometer";
import { Segmented } from "@/components/glass/Segmented";
import { BarChart, LineChart } from "@/components/glass/Charts";
import { Delta } from "@/components/glass/StatCard";
import { Tooltip } from "@/components/glass/Tooltip";
import { Card, CardHead, Page, Reveal, ScreenHeader, ago } from "@/components/app/ui";
import { useDemo } from "@/lib/store/demo";
import { useUI } from "@/lib/store/ui";
import { send } from "@/lib/agent-sim/runner";
import { business, earnings, festivals, today, weekTotal, type Activity } from "@/lib/mock/emberOak";
import { yearly } from "@/lib/mock/yearly";
import { inr, inrCompact, num } from "@/lib/format/money";
import { useMounted } from "@/lib/hooks/useMounted";
import { spring } from "@/lib/motion";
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

function useClock() {
  const mounted = useMounted();
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(now));
  return {
    ready: mounted,
    now,
    greet: hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening",
    date: new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" }).format(now),
  };
}

function Earnings() {
  const bonus = useDemo((s) => s.bonusRevenue);
  const mounted = useMounted();
  const [range, setRange] = useState<"12w" | "7d" | "1y">("12w");
  const extra = mounted ? bonus : 0;
  const total = weekTotal + extra;
  const measured = earnings.measured + extra;
  const rows = [...earnings.breakdown, ...(extra ? [{ label: "Approved today in chat", amount: extra, kind: "measured" as const }] : [])];
  const trend = [...earnings.trend.slice(0, -1).map((k) => k * 1000), total];
  const weekLabels = trend.map((_, i) => (i === trend.length - 1 ? "This week" : `${trend.length - 1 - i}w ago`));

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-13 text-ink-2">Krasis One made you this week</p>
          <Odometer value={total} className="k1-display mt-1 text-44 text-ink" />
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-12">
            <Delta value={(total - earnings.lastWeek) / earnings.lastWeek} />
            <span className="flex items-center gap-1.5 text-ink-2">
              <i className="size-1.5 rounded-full bg-accent" /> Measured <b className="k1-num font-medium text-ink">{inr(measured)}</b>
            </span>
            <span className="flex items-center gap-1.5 text-ink-2">
              <i className="size-1.5 rounded-full bg-white/40" /> Estimated <b className="k1-num font-medium text-ink">{inr(earnings.estimated)}</b>
            </span>
          </div>
        </div>
        <Segmented
          size="sm"
          ariaLabel="Range"
          value={range}
          onChange={setRange}
          options={[
            { value: "1y", label: "1Y" },
            { value: "12w", label: "12W" },
            { value: "7d", label: "7D" },
          ]}
        />
      </div>

      <div className="mt-4">
        {range === "1y" ? (
          <YearView />
        ) : range === "12w" ? (
          <LineChart data={trend} labels={weekLabels} format={(v) => inr(Math.round(v))} label="Revenue Krasis One brought in, last 12 weeks" height={128} />
        ) : (
          <BarChart data={earnings.daily.map((d) => ({ label: d.day, value: d.amount }))} format={inr} label="Revenue by day this week" height={128} />
        )}
      </div>

      <ul className="mt-4 grid gap-x-6 sm:grid-cols-2">
        <AnimatePresence initial={false}>
          {rows.map((r) => (
            <motion.li key={r.label} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex h-8 items-center justify-between gap-3 border-b border-white/[0.06] text-13">
              <span className="truncate text-ink-2">
                {r.label}
                {r.kind === "estimated" && <span className="ml-1.5 rounded-[4px] bg-white/[0.07] px-1 py-px text-11 text-ink-3">Estimated</span>}
              </span>
              <span className="k1-num text-ink">{inr(r.amount)}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </Card>
  );
}

/** Last 12 months, one bar per month; tap a month for its day-by-day line. */
function YearView() {
  const mounted = useMounted();
  const months = useMemo(() => (mounted ? yearly() : []), [mounted]);
  const [open, setOpen] = useState<number | null>(null);
  if (!months.length) return <div style={{ height: 128 + 22 }} />;
  const total = months.reduce((s, m) => s + m.total, 0);
  const m = open === null ? null : months[open]!;
  if (!m) {
    return (
      <div>
        <p className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 text-12 text-ink-3">
          <span>
            Last 12 months · <b className="k1-num font-medium text-ink">{inr(total)}</b>
          </span>
          <span>Tap a month for its days</span>
        </p>
        <BarChart
          data={months.map((x) => ({ label: x.label, value: x.total, tip: x.partial ? `${x.long} so far` : x.long }))}
          format={inr}
          label="Revenue Krasis One brought in, by month, last 12 months"
          selectHint="show its days"
          onSelect={setOpen}
          height={128}
        />
      </div>
    );
  }
  const best = m.days.reduce((a, b) => (b.amount > a.amount ? b : a));
  const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
  const prev = open! > 0 ? months[open! - 1]! : null;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <button type="button" onClick={() => setOpen(null)} className="-ml-1.5 flex h-7 items-center gap-1 rounded-[8px] px-1.5 text-12 text-ink-2 hover:bg-white/[0.07] hover:text-ink">
          <ChevronLeft className="size-3.5" /> All months
        </button>
        <p className="text-12 text-ink-3">
          {m.long}
          {m.partial ? " so far" : ""} · <b className="k1-num font-medium text-ink">{inr(m.total)}</b>
          {prev && !m.partial && <span className="ml-2"><Delta value={(m.total - prev.total) / prev.total} suffix="vs last month" /></span>}
        </p>
      </div>
      <LineChart
        key={m.key}
        data={m.days.map((d) => d.amount)}
        labels={m.days.map((d) => dayFmt.format(d.date))}
        format={inr}
        label={`Revenue Krasis One brought in each day, ${m.long}`}
        height={128}
      />
      <p className="mt-2 text-12 text-ink-3">
        Best day <span className="text-ink-2">{dayFmt.format(best.date)}</span> · <span className="k1-num text-ink-2">{inr(best.amount)}</span>
        <span className="mx-1.5">·</span>
        Daily average <span className="k1-num text-ink-2">{inr(Math.round(m.total / m.days.length / 10) * 10)}</span>
      </p>
    </div>
  );
}

function TodayRow() {
  const mounted = useMounted();
  const needs = useDemo((s) => s.approvals.length + s.conversations.filter((c) => c.status === "you").length);
  const bookings = useDemo((s) => s.bookings);
  const live = bookings.filter((b) => b.status !== "no-show");
  const stats = [
    { label: pick("Bookings today", "Meetings today"), value: mounted ? num(bookings.length) : num(today.bookings), href: "/app/bookings" },
    { label: pick("Covers", "Attending"), value: mounted ? num(live.reduce((t, b) => t + b.party, 0)) : num(today.covers), href: "/app/bookings" },
    { label: pick("Orders", "Projects live"), value: num(today.orders), href: pick("/app/orders", "/app/jobs") },
    { label: "Need you", value: mounted ? num(needs) : "—", href: "/app/approvals", hot: true },
  ];
  return (
    <Card className="grid grid-cols-2 p-0 sm:grid-cols-4">
      {stats.map((s, i) => (
        <Link
          key={s.label}
          href={s.href}
          className={cn(
            "k1-row block px-4 py-3 transition-colors",
            i > 0 && "sm:border-l sm:border-white/[0.06]",
            i % 2 === 1 && "max-sm:border-l max-sm:border-white/[0.06]",
            i > 1 && "max-sm:border-t max-sm:border-white/[0.06]",
          )}
        >
          <span className={cn("text-12", s.hot ? "text-accent-text" : "text-ink-3")}>{s.label}</span>
          <span className="k1-num mt-0.5 block text-24 font-semibold tracking-tight text-ink">{s.value}</span>
        </Link>
      ))}
    </Card>
  );
}

function NeedsYou() {
  const approvals = useDemo((s) => s.approvals);
  const approve = useDemo((s) => s.approve);
  const decline = useDemo((s) => s.decline);
  const addRevenue = useDemo((s) => s.addRevenue);
  const mounted = useMounted();
  const list = mounted ? approvals : [];
  return (
    <Card>
      <CardHead
        title={
          <span className="flex items-center gap-2">
            Needs your OK {list.length > 0 && <span className="k1-num rounded-full bg-accent-tint px-1.5 text-11 text-accent-text">{list.length}</span>}
          </span>
        }
        meta={list.length ? "Nothing goes out or gets spent without you." : "All clear. Your team is on it."}
        action={
          <Link href="/app/approvals" className="flex items-center text-12 text-ink-3 hover:text-ink">
            All <ChevronRight className="size-3.5" />
          </Link>
        }
      />
      <ul className="-mx-1">
        <AnimatePresence initial={false}>
          {list.map((a) => (
            <motion.li
              key={a.id}
              layout
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              transition={spring.soft}
              className="k1-row flex items-center gap-3 overflow-hidden rounded-[8px] p-1"
            >
              {a.photo ? (
                <Image src={a.photo} alt="" width={40} height={40} className="size-10 shrink-0 rounded-[7px] object-cover" />
              ) : (
                <span className="grid size-10 shrink-0 place-items-center rounded-[7px] bg-warning-tint text-warning">
                  <Star className="size-4" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-13 font-medium text-ink">{a.title}</p>
                <p className="k1-num truncate text-12 text-ink-3">
                  {a.audience ? `${num(a.audience)} people · ` : ""}
                  {a.cost ? inr(a.cost) : "Free"} · {a.detail}
                </p>
              </div>
              <GlassButton variant="ghost" size="sm" onClick={() => decline(a.id)} className="max-sm:hidden">
                Not now
              </GlassButton>
              <ApproveButton
                className="!h-7 !min-w-[78px] !px-3 text-12"
                onApprove={() => {
                  setTimeout(() => {
                    const done = approve(a.id);
                    if (done?.kind === "campaign") addRevenue(6400);
                  }, 900);
                }}
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </Card>
  );
}

function Suggestion() {
  const c = useClock();
  const setTalk = useUI((s) => s.setTalk);
  const f = festivals.map((x) => ({ ...x, days: Math.ceil((new Date(`${x.date}T00:00:00+05:30`).getTime() - c.now.getTime()) / 86_400_000) })).find((x) => x.days > 0);
  if (!c.ready || !f) return <Card className="h-[176px]" />;
  const ask = (t: string) => {
    setTalk(true);
    void send(t);
  };
  return (
    <section className="relative isolate overflow-hidden rounded-card shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)]">
      <Image src={pick(`${BASE}/photos/ember-oak/cheers.webp`, `${BASE}/photos/krasis/desk.webp`)} alt="" fill sizes="420px" className="-z-10 object-cover" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(12_12_14/0.25),rgb(12_12_14/0.9))]" />
      <div className="flex min-h-[176px] flex-col justify-end p-4">
        {/* Always light text: it sits on a darkened photo in both themes. */}
        <p className="k1-label !text-[rgb(245_242_238/0.72)]">Suggestion</p>
        <p className="mt-1 text-14 leading-snug text-[rgb(245_242_238)]">
          <span className="k1-serif text-20">{f.name}</span> is {f.days === 1 ? "tomorrow" : `in ${f.days} days`}. {pick("A festive brunch for your 842 regulars could bring about", "A year-end website offer to your 186 past leads could sign about")}{" "}
          {inrCompact(pick(30000, 50000))}.
        </p>
        <div className="mt-3 flex gap-1.5">
          <GlassButton variant="primary" size="sm" onClick={() => ask(`Plan a ${f.name} offer`)}>
            Do it
          </GlassButton>
          <GlassButton variant="secondary" size="sm" onClick={() => ask(`Make a ${f.name} post`)}>
            Make a post
          </GlassButton>
        </div>
      </div>
    </section>
  );
}

function ActivityPanel() {
  const activity = useDemo((s) => s.activity);
  const mounted = useMounted();
  const setPanel = useUI((s) => s.setPanel);
  return (
    <Card className="p-0">
      <div className="flex items-center justify-between px-4 pt-3 pb-1.5">
        <h2 className="k1-title text-13 text-ink">What your team did</h2>
        <button type="button" onClick={() => setPanel("activity")} className="flex items-center gap-1 text-12 text-ink-3 hover:text-ink max-lg:hidden">
          <TerminalSquare className="size-3.5" /> Open log
        </button>
      </div>
      <ol className="px-4 pb-3 font-mono text-12 leading-[26px]">
        {(mounted ? activity : []).slice(0, 7).map((a) => (
          <motion.li key={a.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-2.5">
            <span className={cn("shrink-0", kindColour[a.kind])}>▸</span>
            <span className="min-w-0 flex-1 truncate font-sans text-13 text-ink">{a.text}</span>
            <span className="k1-num shrink-0 text-ink-3">{ago(a.minsAgo)}</span>
          </motion.li>
        ))}
      </ol>
    </Card>
  );
}

function QuickActions() {
  const setTalk = useUI((s) => s.setTalk);
  const setBookingOpen = useUI((s) => s.setBookingOpen);
  const ask = (t: string) => {
    setTalk(true);
    void send(t);
  };
  const actions = [
    { label: "Run an offer", icon: <Megaphone />, run: () => ask(pick("Run a weekend offer", "Run a New Year offer")) },
    { label: pick("New booking", "New meeting"), icon: <CalendarPlus />, run: () => setBookingOpen(true) },
    { label: "Make a post", icon: <ImagePlus />, run: () => ask("Make a Christmas post") },
  ];
  return (
    <>
      {actions.map((a) => (
        <Tooltip key={a.label} content={a.label}>
          <GlassButton variant="icon" size="lg" label={a.label} onClick={a.run}>
            {a.icon}
          </GlassButton>
        </Tooltip>
      ))}
    </>
  );
}

export function HomeScreen() {
  const c = useClock();
  return (
    <Page>
      <Reveal>
        <ScreenHeader label={c.ready ? c.date : "\u00a0"} title={c.ready ? `${c.greet}, ${business.owner}.` : `Hello, ${business.owner}.`} actions={<QuickActions />} />
      </Reveal>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <Reveal i={1}>
            <Earnings />
          </Reveal>
          <Reveal i={2}>
            <TodayRow />
          </Reveal>
        </div>
        <div className="space-y-3">
          <Reveal i={2}>
            <NeedsYou />
          </Reveal>
          <Reveal i={3}>
            <Suggestion />
          </Reveal>
          <Reveal i={4}>
            <ActivityPanel />
          </Reveal>
        </div>
      </div>
    </Page>
  );
}
