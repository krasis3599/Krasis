"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, FileSignature, MapPin, Phone, PhoneIncoming, PhoneMissed, Play, Send, Square, Timer, Truck, UserPlus, X } from "lucide-react";
import { Avatar } from "@/components/glass/Avatar";
import { GlassButton } from "@/components/glass/GlassButton";
import { useToast } from "@/components/glass/Toast";
import { Card, CardHead, Page, ScreenHeader } from "@/components/app/ui";
import { DataView, KV, StatStrip, StatusTag, type DataSpec, type Tone } from "@/components/app/DataView";
import { useUI } from "@/lib/store/ui";
import { useDemo } from "@/lib/store/demo";
import { send } from "@/lib/agent-sim/runner";
import { calls, dayLabel, deliveries, jobCost, jobs, opportunities, quotes, quoteTotal, riders, staff, type Call, type Delivery, type Job, type Opportunity, type Quote } from "@/lib/mock/operations";
import type { Lang } from "@/lib/mock/emberOak";
import { inr, pct } from "@/lib/format/money";
import { useMounted } from "@/lib/hooks/useMounted";
import { cn } from "@/lib/cn";
import { pick } from "@/lib/tenant";

const langLabel: Record<Lang, string> = { en: "English", hi: "Hindi", mr: "Marathi", hinglish: "Hinglish" };

function useAsk() {
  const setTalk = useUI((s) => s.setTalk);
  return (t: string) => {
    setTalk(true);
    void send(t);
  };
}

function Day({ offset }: { offset: number }) {
  const mounted = useMounted();
  return <span suppressHydrationWarning>{mounted ? dayLabel(offset) : offset === 0 ? "Today" : ""}</span>;
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/* ───────────────────────── Calls ───────────────────────── */

const callStatus: { value: Call["outcome"]; label: string; tone: Tone }[] = [
  { value: "booked", label: "Booked", tone: "success" },
  { value: "order", label: pick("Order taken", "Enquiry"), tone: "accent" },
  { value: "answered", label: "Answered", tone: "neutral" },
  { value: "callback", label: "Call back", tone: "warning" },
  { value: "missed", label: "After hours", tone: "muted" },
];

export function CallsScreen() {
  const spec: DataSpec<Call> = {
    noun: "calls",
    rows: calls,
    id: (r) => r.id,
    title: (r) => r.caller,
    status: (r) => r.outcome,
    statuses: callStatus,
    search: (r) => `${r.caller} ${r.summary}`,
    columns: [
      {
        key: "c",
        label: "Caller",
        render: (r) => (
          <span className="flex items-center gap-2.5">
            <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", r.outcome === "missed" ? "bg-white/[0.05] text-ink-3" : "bg-white/[0.07] text-ink-2")}>
              {r.outcome === "missed" ? <PhoneMissed className="size-3.5" /> : <PhoneIncoming className="size-3.5" />}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-medium">{r.caller}</span>
              <span className="block truncate text-12 text-ink-3">{r.summary}</span>
            </span>
          </span>
        ),
      },
      { key: "l", label: "Language", hide: "md", render: (r) => <span className="text-12 text-ink-2">{langLabel[r.lang]}</span> },
      {
        key: "t",
        label: pick("When", "Launch"),
        hide: "sm",
        render: (r) => (
          <span className="k1-num text-12 whitespace-nowrap text-ink-2">
            <Day offset={r.dayOffset} /> · {r.at}
          </span>
        ),
      },
      { key: "o", label: "Outcome", render: (r) => <StatusTag tone={callStatus.find((s) => s.value === r.outcome)!.tone}>{callStatus.find((s) => s.value === r.outcome)!.label}</StatusTag> },
      { key: "d", label: "Length", align: "right", hide: "md", render: (r) => (r.seconds ? mmss(r.seconds) : "—") },
    ],
    detail: (r) => (
      <>
        <KV
          rows={[
            ["Number", r.number],
            ["Language", langLabel[r.lang]],
            ["Length", r.seconds ? mmss(r.seconds) : "Missed"],
          ]}
        />
        <p className="k1-label mt-3">Summary</p>
        <p className="mt-1 text-13 leading-relaxed text-ink">{r.summary}</p>
        {r.seconds > 0 && (
          <div className="mt-3 flex items-center gap-2 rounded-[10px] bg-white/[0.04] p-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
            <span className="grid size-7 place-items-center rounded-full bg-white/[0.08] text-ink">
              <Play className="size-3.5" />
            </span>
            <span className="flex h-6 flex-1 items-center gap-[2px]" aria-hidden="true">
              {Array.from({ length: 42 }, (_, i) => (
                <i key={i} className="w-[2px] rounded-full bg-white/30" style={{ height: `${20 + ((i * 37) % 70)}%` }} />
              ))}
            </span>
            <span className="k1-num text-11 text-ink-3">{mmss(r.seconds)}</span>
          </div>
        )}
        {r.transcript.length > 0 && (
          <>
            <p className="k1-label mt-3">Transcript</p>
            <div className="mt-1 space-y-1.5">
              {r.transcript.map((t, i) => (
                <p key={i} className={cn("rounded-[10px] px-2.5 py-1.5 text-12 leading-relaxed", t.who === "agent" ? "ml-6 bg-white/[0.035] text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.07)]" : "mr-6 bg-white/[0.07] text-ink")}>
                  <span className="mb-0.5 block text-[10px] tracking-[0.06em] text-ink-3 uppercase">{t.who === "agent" ? "Krasis One" : "Caller"}</span>
                  {t.text}
                </p>
              ))}
            </div>
          </>
        )}
      </>
    ),
    actions: [
      { label: "Call back now", icon: <Phone />, primary: true, when: (r) => r.outcome === "callback" || r.outcome === "missed", run: (r) => ({ patch: { outcome: "answered" }, toast: "Calling…", detail: `${r.caller} · ${r.number}`, log: `You called back ${r.caller}` }) },
      { label: pick("Add as opportunity", "Add as a lead"), icon: <UserPlus />, when: (r) => r.outcome === "callback", run: (r) => ({ toast: pick("Added to Opportunities", "Added to Leads"), detail: r.caller }) },
    ],
  };
  return (
    <Page wide>
      <ScreenHeader label="Business · calls" title="Calls" sub="Krasis One picks up when you can’t, in the caller’s language, and writes down what they wanted." />
      <DataView
        spec={spec}
        onRows={(rows) => (
          <StatStrip
            stats={[
              { label: "Calls today", value: String(rows.filter((r) => r.dayOffset === 0).length) },
              { label: "Answered", value: pct(rows.filter((r) => r.outcome !== "missed").length / rows.length), tone: "success" },
              { label: pick("Turned into bookings or orders", "Turned into meetings"), value: String(rows.filter((r) => r.outcome === "booked" || r.outcome === "order").length) },
              { label: "Need you", value: String(rows.filter((r) => r.outcome === "callback").length), tone: rows.some((r) => r.outcome === "callback") ? "warning" : undefined },
            ]}
          />
        )}
      />
    </Page>
  );
}

/* ───────────────────────── Opportunities ───────────────────────── */

const oppStatus: { value: Opportunity["stage"]; label: string; tone: Tone }[] = [
  { value: "new", label: "New", tone: "info" },
  { value: "talking", label: "Talking", tone: "neutral" },
  { value: "quoted", label: "Quote sent", tone: "accent" },
  { value: "won", label: "Won", tone: "success" },
  { value: "lost", label: "Lost", tone: "muted" },
];
const nextStage: Partial<Record<Opportunity["stage"], Opportunity["stage"]>> = { new: "talking", talking: "quoted", quoted: "won" };

export function OpportunitiesScreen() {
  const spec: DataSpec<Opportunity> = {
    noun: "opportunities",
    rows: opportunities,
    id: (r) => r.id,
    title: (r) => r.name,
    status: (r) => r.stage,
    statuses: oppStatus,
    search: (r) => `${r.name} ${r.contact} ${r.source}`,
    board: {
      meta: (r) => `${r.contact} · ${r.source}`,
      foot: (r) => (
        <span className="flex items-center justify-between">
          <span className="k1-num font-medium text-ink">{inr(r.value)}</span>
          <span className="truncate pl-2 text-11 text-ink-3">{r.next}</span>
        </span>
      ),
      total: (rows) => inr(rows.reduce((t, r) => t + r.value, 0)),
    },
    columns: [
      { key: "n", label: pick("Opportunity", "Lead"), render: (r) => <span className="font-medium">{r.name}</span> },
      { key: "c", label: "Contact", hide: "md", render: (r) => <span className="text-ink-2">{r.contact}</span> },
      { key: "s", label: "Stage", render: (r) => <StatusTag tone={oppStatus.find((s) => s.value === r.stage)!.tone}>{oppStatus.find((s) => s.value === r.stage)!.label}</StatusTag> },
      { key: "x", label: "Next step", hide: "lg", render: (r) => <span className="text-12 text-ink-2">{r.next}</span> },
      { key: "v", label: "Value", align: "right", render: (r) => inr(r.value) },
    ],
    detail: (r) => (
      <>
        <KV
          rows={[
            ["Contact", r.contact],
            ["Came from", r.source],
            ["Worth", inr(r.value)],
            ["Open for", r.ageDays === 0 ? "Since today" : `${r.ageDays} days`],
          ]}
        />
        <p className="k1-label mt-3">Next step</p>
        <p className="mt-1 text-13 text-ink">{r.next}</p>
      </>
    ),
    actions: [
      {
        label: "Move to next stage",
        icon: <ArrowRight />,
        primary: true,
        when: (r) => !!nextStage[r.stage],
        run: (r) => ({ patch: { stage: nextStage[r.stage]! }, toast: `Moved to ${oppStatus.find((s) => s.value === nextStage[r.stage])!.label}`, detail: r.name, log: `${r.name} → ${oppStatus.find((s) => s.value === nextStage[r.stage])!.label}` }),
      },
      { label: "Mark as lost", icon: <X />, when: (r) => r.stage !== "won" && r.stage !== "lost", run: (r) => ({ patch: { stage: "lost" }, toast: "Marked lost", detail: r.name }) },
    ],
  };
  return (
    <Page wide>
      <ScreenHeader label={pick("Work · opportunities", "Work · leads")} title={pick("Opportunities", "Leads")} sub={pick("Catering asks, events and regulars’ big plans — found in your calls and chats, followed up until they’re a yes or a no.", "Website enquiries from calls, chats, Instagram and krasis.in — followed up until they’re a yes or a no. Values are before GST.")} />
      <DataView
        spec={spec}
        defaultView="board"
        onRows={(rows) => {
          const open = rows.filter((r) => r.stage !== "won" && r.stage !== "lost");
          const won = rows.filter((r) => r.stage === "won");
          const closed = rows.filter((r) => r.stage === "won" || r.stage === "lost");
          return (
            <StatStrip
              stats={[
                { label: "Open pipeline", value: inr(open.reduce((t, r) => t + r.value, 0)), hint: `${open.length} open` },
                { label: "Won this month", value: inr(won.reduce((t, r) => t + r.value, 0)), tone: "success" },
                { label: "Win rate", value: closed.length ? pct(won.length / closed.length) : "—" },
                { label: "New today", value: String(rows.filter((r) => r.ageDays === 0).length) },
              ]}
            />
          );
        }}
      />
    </Page>
  );
}

/* ───────────────────────── Quotes ───────────────────────── */

const quoteStatus: { value: Quote["status"]; label: string; tone: Tone }[] = [
  { value: "draft", label: "Draft", tone: "muted" },
  { value: "sent", label: "Sent", tone: "info" },
  { value: "viewed", label: "Viewed", tone: "accent" },
  { value: "accepted", label: "Accepted", tone: "success" },
  { value: "declined", label: "Declined", tone: "danger" },
];

export function QuotesScreen() {
  const ask = useAsk();
  const spec: DataSpec<Quote> = {
    noun: "quotes",
    rows: quotes,
    id: (r) => r.id,
    title: (r) => `${r.number} · ${r.client}`,
    status: (r) => r.status,
    statuses: quoteStatus,
    search: (r) => `${r.number} ${r.client} ${r.event}`,
    columns: [
      { key: "n", label: "Quote", width: "84px", render: (r) => <span className="k1-num text-ink-2">{r.number}</span> },
      {
        key: "c",
        label: "Client",
        render: (r) => (
          <span>
            <span className="block font-medium">{r.client}</span>
            <span className="block text-12 text-ink-3">{r.event}</span>
          </span>
        ),
      },
      {
        key: "d",
        label: pick("Event date", "Start"),
        hide: "md",
        render: (r) => (
          <span className="text-12 text-ink-2">
            <Day offset={r.dayOffset} />
          </span>
        ),
      },
      { key: "s", label: "Status", render: (r) => <StatusTag tone={quoteStatus.find((s) => s.value === r.status)!.tone}>{quoteStatus.find((s) => s.value === r.status)!.label}</StatusTag> },
      { key: "t", label: "Total", align: "right", render: (r) => inr(quoteTotal(r).total) },
    ],
    detail: (r) => {
      const t = quoteTotal(r);
      return (
        <>
          <p className="text-12 text-ink-2">
            {r.event} · <Day offset={r.dayOffset} />
          </p>
          <table className="mt-3 w-full text-12">
            <tbody>
              {r.lines.map((l) => (
                <tr key={l.item} className="border-b border-white/[0.05]">
                  <td className="py-1.5 pr-2 text-ink">{l.item}</td>
                  <td className="k1-num py-1.5 text-right whitespace-nowrap text-ink-3">
                    {l.qty} × {inr(l.rate)}
                  </td>
                  <td className="k1-num py-1.5 pl-2 text-right text-ink">{inr(l.qty * l.rate)}</td>
                </tr>
              ))}
              <tr>
                <td className="pt-2 text-ink-3" colSpan={2}>
                  GST 5%
                </td>
                <td className="k1-num pt-2 text-right text-ink-2">{inr(t.gst)}</td>
              </tr>
              <tr>
                <td className="pt-1 font-semibold text-ink" colSpan={2}>
                  Total
                </td>
                <td className="k1-num pt-1 text-right font-semibold text-ink">{inr(t.total)}</td>
              </tr>
            </tbody>
          </table>
          {r.sentDaysAgo !== undefined && <p className="mt-3 text-12 text-ink-3">Sent {r.sentDaysAgo} days ago{r.status === "viewed" ? " · opened twice" : ""}.</p>}
        </>
      );
    },
    actions: [
      { label: "Send on WhatsApp", icon: <Send />, primary: true, when: (r) => r.status === "draft", run: (r) => ({ patch: { status: "sent", sentDaysAgo: 0 }, toast: pick("Quote sent", "Proposal sent"), detail: `${r.number} to ${r.client}`, log: `Sent quote ${r.number} to ${r.client}` }) },
      { label: pick("Mark accepted · create job", "Mark signed · start project"), icon: <Check />, primary: true, when: (r) => r.status === "sent" || r.status === "viewed", run: (r) => ({ patch: { status: "accepted" }, toast: pick("Accepted — job created", "Signed — project started"), detail: `${r.client} · ${inr(quoteTotal(r).total)}`, log: `${r.client} accepted ${r.number}` }) },
      { label: "Send a gentle nudge", icon: <ArrowRight />, when: (r) => r.status === "sent" || r.status === "viewed", run: (r) => ({ toast: "Nudge sent", detail: r.client }) },
    ],
  };
  return (
    <Page wide>
      <ScreenHeader
        label={pick("Work · quotes", "Work · proposals")}
        title={pick("Quotes", "Proposals")}
        sub={pick("Tell Krasis One what they want. It prices it from your menu, adds GST and sends a quote they can accept in one tap.", "Tell Krasis One what the client needs. It prices it from your services (Standard ₹20,000, Premium ₹25,000), adds 18% GST and sends a proposal they can sign in one tap — with the advance to start.")}
        actions={
          <GlassButton size="sm" variant="primary" leading={<FileSignature />} onClick={() => ask(pick("Make a catering quote for 60 people", "Make a proposal for a Premium website"))}>
            New quote
          </GlassButton>
        }
      />
      <DataView
        spec={spec}
        onRows={(rows) => {
          const open = rows.filter((r) => r.status === "sent" || r.status === "viewed");
          const acc = rows.filter((r) => r.status === "accepted");
          const decided = rows.filter((r) => r.status === "accepted" || r.status === "declined");
          return (
            <StatStrip
              stats={[
                { label: "Waiting on clients", value: inr(open.reduce((t, r) => t + quoteTotal(r).total, 0)), hint: `${open.length} ${pick("quotes", "proposals")}` },
                { label: "Accepted", value: inr(acc.reduce((t, r) => t + quoteTotal(r).total, 0)), tone: "success" },
                { label: "Acceptance rate", value: decided.length ? pct(acc.length / decided.length) : "—" },
                { label: "Drafts", value: String(rows.filter((r) => r.status === "draft").length) },
              ]}
            />
          );
        }}
      />
    </Page>
  );
}

/* ───────────────────────── Jobs ───────────────────────── */

const jobStatus: { value: Job["stage"]; label: string; tone: Tone }[] = [
  { value: "booked", label: pick("Booked", "Signed"), tone: "info" },
  { value: "prepping", label: pick("Prepping", "In design"), tone: "warning" },
  { value: "out", label: pick("Out now", "In review"), tone: "accent" },
  { value: "done", label: pick("Done", "Live"), tone: "success" },
];
const nextJob: Partial<Record<Job["stage"], Job["stage"]>> = { booked: "prepping", prepping: "out", out: "done" };

export function JobsScreen() {
  const spec: DataSpec<Job> = {
    noun: "jobs",
    rows: jobs,
    id: (r) => r.id,
    title: (r) => r.title,
    status: (r) => r.stage,
    statuses: jobStatus,
    search: (r) => `${r.title} ${r.client} ${r.lead}`,
    board: {
      meta: (r) => (
        <span>
          {r.client} · {r.guests} {pick("guests", "pages")}
        </span>
      ),
      foot: (r) => (
        <span className="flex items-center justify-between text-ink-3">
          <span>
            <Day offset={r.dayOffset} /> · {r.lead}
          </span>
          <span className="k1-num text-ink">{inr(r.revenue)}</span>
        </span>
      ),
      total: (rows) => String(rows.length),
    },
    columns: [
      {
        key: "t",
        label: pick("Job", "Project"),
        render: (r) => (
          <span>
            <span className="block font-medium">{r.title}</span>
            <span className="block text-12 text-ink-3">{r.client}</span>
          </span>
        ),
      },
      {
        key: "d",
        label: pick("When", "Launch"),
        hide: "sm",
        render: (r) => (
          <span className="text-12 text-ink-2">
            <Day offset={r.dayOffset} />
          </span>
        ),
      },
      { key: "g", label: pick("Guests", "Pages"), align: "right", hide: "md", render: (r) => String(r.guests) },
      { key: "l", label: "Lead", hide: "lg", render: (r) => <span className="text-ink-2">{r.lead}</span> },
      { key: "s", label: "Stage", render: (r) => <StatusTag tone={jobStatus.find((s) => s.value === r.stage)!.tone}>{jobStatus.find((s) => s.value === r.stage)!.label}</StatusTag> },
      { key: "v", label: "Value", align: "right", render: (r) => inr(r.revenue) },
    ],
    detail: (r) => (
      <>
        <KV
          rows={[
            ["Client", r.client],
            [pick("When", "Launch"), <Day key="d" offset={r.dayOffset} />],
            [pick("Guests", "Pages"), String(r.guests)],
            ["Team lead", r.lead],
            ["Value (incl. GST)", inr(r.revenue)],
            ["Expected profit", inr(r.revenue - jobCost(r))],
          ]}
        />
        <p className="k1-label mt-3">Checklist</p>
        <ul className="mt-1 space-y-1 text-12">
          {pick(["Menu confirmed", "Ingredients ordered", "Staff assigned", "Van loaded", "Invoice sent"], ["Advance received", "Design approved", "Built & tested on phones", "Launched", "Invoice sent"]).map((x, i) => {
            const done = i < (["booked", "prepping", "out", "done"].indexOf(r.stage) + 1) * 1.25;
            return (
              <li key={x} className={cn("flex items-center gap-2", done ? "text-ink-2" : "text-ink-3")}>
                <span className={cn("grid size-4 place-items-center rounded-full", done ? "bg-success-tint text-success" : "shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.15)]")}>{done && <Check className="size-2.5" />}</span>
                {x}
              </li>
            );
          })}
        </ul>
      </>
    ),
    actions: [
      {
        label: "Move on",
        icon: <ArrowRight />,
        primary: true,
        when: (r) => !!nextJob[r.stage],
        run: (r) => ({ patch: { stage: nextJob[r.stage]! }, toast: jobStatus.find((s) => s.value === nextJob[r.stage])!.label, detail: r.title, log: `${r.title} → ${jobStatus.find((s) => s.value === nextJob[r.stage])!.label.toLowerCase()}` }),
      },
    ],
  };
  return (
    <Page wide>
      <ScreenHeader label={pick("Work · jobs", "Work · projects")} title={pick("Jobs", "Projects")} sub={pick("Catering, events and big orders from booked to done — with a checklist, a lead and the money in one place.", "Every website from signed to live — discovery, design, development and launch — with a checklist, a lead and the money in one place.")} />
      <DataView
        spec={spec}
        defaultView="board"
        onRows={(rows) => (
          <StatStrip
            stats={[
              { label: "This week", value: String(rows.filter((r) => r.dayOffset >= 0 && r.dayOffset < 7).length), hint: pick("jobs coming up", "launches coming up") },
              { label: pick("Out right now", "In review"), value: String(rows.filter((r) => r.stage === "out").length), tone: "accent" },
              { label: "Booked value", value: inr(rows.filter((r) => r.stage !== "done").reduce((t, r) => t + r.revenue, 0)) },
              { label: pick("Guests to feed", "Pages to build"), value: String(rows.filter((r) => r.stage !== "done").reduce((t, r) => t + r.guests, 0)) },
            ]}
          />
        )}
      />
    </Page>
  );
}

/* ───────────────────────── Dispatch ───────────────────────── */

const dispStatus: { value: Delivery["status"]; label: string; tone: Tone }[] = [
  { value: "waiting", label: "Waiting for a rider", tone: "warning" },
  { value: "picked", label: "Picked up", tone: "info" },
  { value: "onway", label: "On the way", tone: "accent" },
  { value: "delivered", label: "Delivered", tone: "success" },
];

export function DispatchScreen() {
  const spec: DataSpec<Delivery> = {
    noun: "deliveries",
    rows: deliveries,
    id: (r) => r.id,
    title: (r) => `${r.order} · ${r.customer}`,
    status: (r) => r.status,
    statuses: dispStatus,
    search: (r) => `${r.order} ${r.customer} ${r.area} ${r.rider ?? ""}`,
    board: {
      meta: (r) => (
        <span className="flex items-center gap-1">
          <MapPin className="size-3" /> {r.area} · {r.km} km
        </span>
      ),
      foot: (r) => (
        <span className="flex items-center justify-between">
          <span className={r.rider ? "text-ink-2" : "text-warning"}>{r.rider ?? "No rider yet"}</span>
          {r.etaMin > 0 && <span className="k1-num text-accent-text">{r.etaMin} min</span>}
        </span>
      ),
    },
    columns: [
      { key: "o", label: "Order", width: "72px", render: (r) => <span className="k1-num text-ink-2">{r.order}</span> },
      {
        key: "c",
        label: "Customer",
        render: (r) => (
          <span>
            <span className="block font-medium">{r.customer}</span>
            <span className="block truncate text-12 text-ink-3">{r.items}</span>
          </span>
        ),
      },
      { key: "a", label: "Area", hide: "md", render: (r) => <span className="text-ink-2">{r.area} · {r.km} km</span> },
      { key: "r", label: "Rider", hide: "sm", render: (r) => <span className={r.rider ? "text-ink-2" : "text-warning"}>{r.rider ?? "—"}</span> },
      { key: "s", label: "Status", render: (r) => <StatusTag tone={dispStatus.find((s) => s.value === r.status)!.tone}>{r.status === "onway" ? `${r.etaMin} min away` : dispStatus.find((s) => s.value === r.status)!.label}</StatusTag> },
    ],
    detail: (r) => (
      <>
        <KV
          rows={[
            ["Items", r.items],
            ["Area", `${r.area} · ${r.km} km`],
            ["Rider", r.rider ?? "Not assigned"],
            ["Order value", inr(r.value)],
          ]}
        />
        <p className="mt-3 text-12 text-ink-2">Krasis One sends the customer a live update on WhatsApp at pickup and when the rider is 5 minutes away.</p>
      </>
    ),
    actions: [
      ...riders.slice(0, 2).map((rd) => ({
        label: `Assign ${rd.name}`,
        icon: <Truck />,
        primary: rd.id === "r-1",
        when: (r: Delivery) => r.status === "waiting",
        run: (r: Delivery) => ({ patch: { rider: rd.name, status: "picked" as const, etaMin: Math.round(r.km * 4 + 4) }, toast: `${rd.name} is on it`, detail: `${r.order} to ${r.customer}`, log: `${rd.name} picked up ${r.order}` }),
      })),
      { label: "Mark delivered", icon: <Check />, primary: true, when: (r: Delivery) => r.status === "picked" || r.status === "onway", run: (r: Delivery) => ({ patch: { status: "delivered" as const, etaMin: 0 }, toast: "Delivered", detail: r.customer, log: `${r.order} delivered to ${r.customer}` }) },
    ],
  };
  return (
    <Page wide>
      <ScreenHeader label="Work · dispatch" title="Dispatch" sub="Every delivery and catering run, who’s carrying it and how far away they are." />
      <DataView
        spec={spec}
        defaultView="board"
        onRows={(rows) => (
          <>
            <StatStrip
              stats={[
                { label: "Out now", value: String(rows.filter((r) => r.status === "picked" || r.status === "onway").length), tone: "accent" },
                { label: "Waiting for a rider", value: String(rows.filter((r) => r.status === "waiting").length), tone: rows.some((r) => r.status === "waiting") ? "warning" : undefined },
                { label: "Delivered today", value: String(rows.filter((r) => r.status === "delivered").length) },
                { label: "Average time", value: "24 min" },
              ]}
            />
            <div className="mb-3 grid gap-2 sm:grid-cols-3">
              {riders.map((rd) => {
                const load = rows.filter((r) => r.rider === rd.name && r.status !== "delivered");
                return (
                  <Card key={rd.id} className="flex items-center gap-3 p-3">
                    <Avatar name={rd.name} size="sm" status={load.length ? "online" : undefined} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-13 font-medium text-ink">{rd.name}</span>
                      <span className="block truncate text-12 text-ink-3">{rd.vehicle}</span>
                    </span>
                    <span className={cn("text-12", load.length ? "text-accent-text" : "text-ink-3")}>{load.length ? `${load.length} on board` : "Free"}</span>
                  </Card>
                );
              })}
            </div>
          </>
        )}
      />
    </Page>
  );
}

/* ───────────────────────── Time tracking ───────────────────────── */

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(i);
  }, [ms]);
  return now;
}

function istMinutes(now: number) {
  const p = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).formatToParts(new Date(now));
  return Number(p.find((x) => x.type === "hour")?.value ?? 0) * 60 + Number(p.find((x) => x.type === "minute")?.value ?? 0);
}

export function TimeScreen() {
  const mounted = useMounted();
  const toast = useToast();
  const log = useDemo((s) => s.log);
  const [team, setTeam] = useState(staff);
  const now = useNow(30_000);
  const nowMin = istMinutes(now);
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const onShift = (inAt: string) => Math.max(0, nowMin - toMin(inAt));
  const hm = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
  const weekHours = team.reduce((t, s) => t + s.week.reduce((a, b) => a + b, 0), 0);
  const wages = team.reduce((t, s) => t + s.week.reduce((a, b) => a + b, 0) * s.rate, 0);
  const clockedIn = team.filter((s) => s.inAt);

  function toggle(id: string) {
    const nowStr = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date());
    setTeam((t) =>
      t.map((s) => {
        if (s.id !== id) return s;
        const on = !s.inAt;
        toast.show({ title: on ? "Clocked in" : "Clocked out", detail: `${s.name} · ${nowStr}`, tone: "success" });
        log(`${s.name.split(" ")[0]} clocked ${on ? "in" : "out"}`, "site");
        return { ...s, inAt: on ? nowStr : null };
      }),
    );
  }

  return (
    <Page wide>
      <ScreenHeader label="Work · time tracking" title="Time tracking" sub={pick("Your team clocks in by sending “in” on WhatsApp. Hours and wages add themselves up.", "Your team and freelancers clock in by sending “in” on WhatsApp. Hours and pay add themselves up.")} />
      <StatStrip
        stats={[
          { label: "On shift now", value: mounted ? String(clockedIn.length) : "—", tone: "accent", hint: `of ${team.length} people` },
          { label: "Hours this week", value: `${weekHours}h` },
          { label: "Wages this week", value: inr(wages) },
          { label: "Overtime", value: `${team.reduce((t, s) => t + Math.max(0, s.week.reduce((a, b) => a + b, 0) - 48), 0)}h`, hint: "Over 48h a week" },
        ]}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card>
          <CardHead title="Today" meta="Tap to clock someone in or out" />
          <ul className="-mx-1 space-y-0.5">
            {team.map((s) => (
              <li key={s.id} className="k1-row flex items-center gap-3 rounded-[10px] px-1.5 py-1.5">
                <Avatar name={s.name} size="sm" status={s.inAt ? "online" : undefined} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-13 font-medium text-ink">{s.name}</span>
                  <span className="block truncate text-12 text-ink-3" suppressHydrationWarning>
                    {s.role}
                    {mounted && s.inAt ? ` · in since ${s.inAt} · ${hm(onShift(s.inAt))}` : " · off"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => toggle(s.id)}
                  className={cn("inline-flex h-7 items-center gap-1.5 rounded-[9px] px-2.5 text-12 font-medium", s.inAt ? "bg-white/[0.08] text-ink hover:bg-white/[0.12]" : "bg-accent text-accent-ink hover:bg-accent-300")}
                >
                  {s.inAt ? <Square className="size-3" /> : <Timer className="size-3.5" />}
                  {s.inAt ? "Clock out" : "Clock in"}
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="overflow-hidden p-0">
          <div className="px-4 pt-3 pb-2">
            <h2 className="k1-title text-13 text-ink">This week</h2>
          </div>
          <div className="k1-scroll overflow-x-auto">
            <table className="w-full text-12">
              <thead>
                <tr className="border-y border-white/[0.06]">
                  <th className="k1-label px-4 py-2 text-left font-normal">Person</th>
                  {days.map((d) => (
                    <th key={d} className="k1-label px-2 py-2 text-right font-normal">
                      {d}
                    </th>
                  ))}
                  <th className="k1-label px-4 py-2 text-right font-normal">Total</th>
                </tr>
              </thead>
              <tbody>
                {team.map((s) => {
                  const tot = s.week.reduce((a, b) => a + b, 0);
                  return (
                    <tr key={s.id} className="border-b border-white/[0.04] last:border-b-0">
                      <td className="px-4 py-2 whitespace-nowrap text-ink">{s.name.split(" ")[0]}</td>
                      {s.week.map((h, i) => (
                        <td key={i} className="k1-num px-2 py-2 text-right">
                          <span className={cn(h === 0 ? "text-ink-3" : h >= 10 ? "text-warning" : "text-ink-2")}>{h === 0 ? "off" : h}</span>
                        </td>
                      ))}
                      <td className="k1-num px-4 py-2 text-right font-medium text-ink">{tot}h</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-white/[0.06] px-4 py-2.5 text-12 text-ink-3">Shifts of 10 hours or more are marked. Wages use each person’s hourly rate.</p>
        </Card>
      </div>
    </Page>
  );
}
