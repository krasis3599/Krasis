"use client";

import { useState } from "react";
import { Bell, Camera, Check, Download, FileCheck2, Plus, Send } from "lucide-react";
import { BarChart, LineChart } from "@/components/glass/Charts";
import { GlassButton } from "@/components/glass/GlassButton";
import { Segmented } from "@/components/glass/Segmented";
import { Card, CardHead, Page, ScreenHeader } from "@/components/app/ui";
import { DataView, KV, StatStrip, StatusTag, type DataSpec, type Tone } from "@/components/app/DataView";
import { useUI } from "@/lib/store/ui";
import { useDemo } from "@/lib/store/demo";
import { send } from "@/lib/agent-sim/runner";
import { NewBillSheet, NewInvoiceSheet } from "@/components/app/sections/MoneyForms";
import { downloadInvoicePdf, invoicePdfName } from "@/lib/reports/download";
import { GST_RATE, channels, dayLabel, jobCost, jobs, salesTrend, type Expense, type Invoice, type Job } from "@/lib/mock/operations";
import { earnings, weekTotal } from "@/lib/mock/emberOak";
import { inr, inrCompact, pct } from "@/lib/format/money";
import { useMounted } from "@/lib/hooks/useMounted";
import { cn } from "@/lib/cn";
import { pick } from "@/lib/tenant";

function useAsk() {
  const setTalk = useUI((s) => s.setTalk);
  return (t: string) => {
    setTalk(true);
    void send(t);
  };
}

/* ───────────────────────── Revenue ───────────────────────── */

export function RevenueScreen() {
  const bonus = useDemo((s) => s.bonusRevenue);
  const mounted = useMounted();
  const ask = useAsk();
  const [range, setRange] = useState<"12w" | "ch">("12w");
  const extra = mounted ? bonus : 0;
  const thisWeek = salesTrend[salesTrend.length - 1]! + extra;
  const last = salesTrend[salesTrend.length - 2]!;
  const trend = [...salesTrend.slice(0, -1), thisWeek];
  const fromK1 = weekTotal + extra;
  const total = channels.reduce((t, c) => t + c.value, 0) + extra;

  return (
    <Page>
      <ScreenHeader
        label="Money · revenue"
        title="Revenue"
        sub={pick("Every rupee coming in, from the till, delivery apps, catering and direct orders.", "Every rupee coming in — website projects, add-ons, care plans, branding and hosting.")}
        actions={
          <GlassButton size="sm" variant="secondary" onClick={() => ask("How did last week go?")}>
            Explain this week
          </GlassButton>
        }
      />
      <StatStrip
        stats={[
          { label: "This week", value: inr(thisWeek), hint: `${pct((thisWeek - last) / last, 1)} vs last week` },
          { label: "From Krasis One", value: inr(fromK1), tone: "accent", hint: `${pct(fromK1 / thisWeek)} of sales · ${inr(earnings.measured + extra)} measured` },
          { label: pick("Avg bill", "Avg project"), value: inr(pick(612, 27000)), hint: pick("Dine-in, this week", "Signed this month, before GST") },
          { label: "This month", value: inrCompact(pick(2_642_000, 540_000) + extra), hint: "18 days in" },
        ]}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <p className="text-13 text-ink-2">{range === "12w" ? "Sales, last 12 weeks" : "This week by channel"}</p>
              <p className="k1-num mt-1 text-32 font-semibold text-ink">{inr(range === "12w" ? thisWeek : total)}</p>
            </div>
            <Segmented
              size="sm"
              ariaLabel="Chart"
              value={range}
              onChange={setRange}
              options={[
                { value: "12w", label: "12 weeks" },
                { value: "ch", label: pick("Channels", "Services") },
              ]}
            />
          </div>
          {range === "12w" ? (
            <LineChart data={trend} labels={trend.map((_, i) => (i === trend.length - 1 ? "This week" : `${trend.length - 1 - i}w ago`))} format={inr} height={180} label="Weekly sales" />
          ) : (
            <BarChart data={channels.map((c) => ({ label: c.label.split(" ")[0]!, value: c.value }))} format={inr} height={180} label={pick("Sales by channel", "Billing by service")} highlightLast={false} />
          )}
        </Card>
        <Card>
          <CardHead title="Where it came from" meta="This week" />
          <ul className="space-y-2.5">
            {channels.map((c) => (
              <li key={c.label}>
                <div className="flex items-baseline justify-between gap-2 text-13">
                  <span className="truncate text-ink">{c.label}</span>
                  <span className="k1-num text-ink">{inr(c.value)}</span>
                </div>
                <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-white/[0.07]">
                  <div className="h-full rounded-full bg-white/45" style={{ width: `${(c.value / channels[0]!.value) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-white/[0.06] pt-3 text-12 text-ink-3">
            {pick("Krasis One’s share counts bookings, orders and catering that came through its chats, calls and campaigns. The rest is your regular business.", "Krasis One’s share counts projects signed and payments collected through its chats, calls, follow-ups and campaigns. The rest is your regular business.")}
          </p>
        </Card>
      </div>
    </Page>
  );
}

/* ───────────────────────── Invoices ───────────────────────── */

const invStatus: { value: Invoice["status"]; label: string; tone: Tone }[] = [
  { value: "draft", label: "Draft", tone: "muted" },
  { value: "sent", label: "Sent", tone: "info" },
  { value: "overdue", label: "Overdue", tone: "danger" },
  { value: "paid", label: "Paid", tone: "success" },
];

export function InvoicesScreen() {
  const mounted = useMounted();
  const invoices = useDemo((s) => s.invoices);
  const patchInvoice = useDemo((s) => s.patchInvoice);
  const [creating, setCreating] = useState(false);
  const [select, setSelect] = useState<{ id: string | null; at: number }>();
  const spec: DataSpec<Invoice> = {
    noun: "invoices",
    rows: invoices,
    onPatch: (r, p) => patchInvoice(r.id, p),
    id: (r) => r.id,
    title: (r) => `${r.number} · ${r.client}`,
    status: (r) => r.status,
    statuses: invStatus,
    search: (r) => `${r.number} ${r.client}`,
    columns: [
      { key: "n", label: "Invoice", render: (r) => <span className="k1-num text-ink-2">{r.number}</span>, width: "96px" },
      { key: "c", label: "Client", render: (r) => <span className="font-medium">{r.client}</span> },
      { key: "d", label: "Due", hide: "md", render: (r) => <span suppressHydrationWarning className={cn("text-12", r.status === "overdue" ? "text-danger" : "text-ink-2")}>{r.status === "paid" ? "—" : r.dueInDays < 0 ? `${-r.dueInDays} days late` : mounted ? dayLabel(r.dueInDays) : `in ${r.dueInDays}d`}</span> },
      { key: "s", label: "Status", render: (r) => <StatusTag tone={invStatus.find((s) => s.value === r.status)!.tone}>{invStatus.find((s) => s.value === r.status)!.label}</StatusTag> },
      { key: "a", label: "Amount", align: "right", render: (r) => inr(r.amount) },
    ],
    detail: (r) => (
      <>
        {r.items?.length ? (
          <ul className="mb-3 space-y-1 text-13">
            {r.items.map((it, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="truncate text-ink">
                  {it.name} <span className="text-ink-3">× {it.qty}</span>
                </span>
                <span className="k1-num text-ink-2">{inr(it.qty * it.rate)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <KV
          rows={[
            [`Amount (incl. ${Math.round(GST_RATE * 100)}% GST)`, inr(r.amount)],
            ["GST", inr(Math.round(r.amount - r.amount / 1.05))],
            ["Issued", r.issuedDaysAgo === 0 ? "Today" : `${r.issuedDaysAgo} days ago`],
            ["Reminders sent", String(r.reminders)],
            ["Pay by", "UPI link · bank transfer"],
            ...(r.note ? [["Note", r.note] as [string, string]] : []),
          ]}
        />
        {r.status === "overdue" && <p className="mt-3 text-12 text-ink-2">Krasis One sends polite reminders on day 3, 10 and 20. The next one would be firmer — it asks you first.</p>}
      </>
    ),
    actions: [
      { label: "Send with UPI link", icon: <Send />, primary: true, when: (r) => r.status === "draft", run: (r) => ({ patch: { status: "sent" }, toast: "Invoice sent", detail: `${r.number} to ${r.client} on WhatsApp and email`, log: `Sent ${r.number} to ${r.client}` }) },
      { label: "Send a reminder", icon: <Bell />, when: (r) => r.status === "sent" || r.status === "overdue", run: (r) => ({ patch: { reminders: r.reminders + 1 }, toast: "Reminder sent", detail: `${r.client} · ${inr(r.amount)}`, log: `Reminded ${r.client} about ${r.number}` }) },
      { label: "Mark as paid", icon: <Check />, primary: true, when: (r) => r.status === "sent" || r.status === "overdue", run: (r) => ({ patch: { status: "paid", dueInDays: 0 }, toast: "Marked paid", detail: `${inr(r.amount)} from ${r.client}`, log: `${r.client} paid ${r.number}` }) },
      {
        label: "Download PDF",
        icon: <Download />,
        run: (r) => {
          void downloadInvoicePdf(r);
          return { toast: "Invoice downloaded", detail: invoicePdfName(r) };
        },
      },
    ],
  };
  return (
    <Page wide>
      <ScreenHeader
        label="Money · invoices"
        title="Invoices"
        sub={pick("GST invoices made from your jobs. Krasis One chases payments politely so you don’t have to.", "GST invoices made from your projects. Krasis One chases payments politely so you don’t have to.")}
        actions={
          <GlassButton size="sm" variant="primary" leading={<Plus />} onClick={() => setCreating(true)}>
            New invoice
          </GlassButton>
        }
      />
      <NewInvoiceSheet open={creating} onOpenChange={setCreating} onCreated={(inv) => setSelect({ id: inv.id, at: Date.now() })} />
      <DataView
        spec={spec}
        select={select}
        onRows={(rows) => {
          const sum = (s: Invoice["status"][]) => rows.filter((r) => s.includes(r.status)).reduce((t, r) => t + r.amount, 0);
          return (
            <StatStrip
              stats={[
                { label: "Waiting to be paid", value: inr(sum(["sent", "overdue"])) },
                { label: "Overdue", value: inr(sum(["overdue"])), tone: sum(["overdue"]) ? "danger" : undefined, hint: `${rows.filter((r) => r.status === "overdue").length} invoices` },
                { label: "Paid this month", value: inr(sum(["paid"])), tone: "success" },
                { label: "Drafts", value: String(rows.filter((r) => r.status === "draft").length) },
              ]}
            />
          );
        }}
      />
    </Page>
  );
}

/* ───────────────────────── Expenses ───────────────────────── */

const expStatus: { value: Expense["status"]; label: string; tone: Tone }[] = [
  { value: "review", label: "To check", tone: "warning" },
  { value: "approved", label: "Approved", tone: "info" },
  { value: "paid", label: "Paid", tone: "success" },
];

export function ExpensesScreen() {
  const mounted = useMounted();
  const expenses = useDemo((s) => s.expenses);
  const patchExpense = useDemo((s) => s.patchExpense);
  const [adding, setAdding] = useState(false);
  const [select, setSelect] = useState<{ id: string | null; at: number }>();
  const spec: DataSpec<Expense> = {
    noun: "expenses",
    rows: expenses,
    onPatch: (r, p) => patchExpense(r.id, p),
    id: (r) => r.id,
    title: (r) => r.vendor,
    status: (r) => r.status,
    statuses: expStatus,
    search: (r) => `${r.vendor} ${r.category}`,
    columns: [
      { key: "v", label: "Vendor", render: (r) => (
          <span className="flex items-center gap-2">
            <span className="font-medium">{r.vendor}</span>
            {r.fromPhoto && <Camera className="size-3.5 text-ink-3" aria-label="Read from a photo" />}
          </span>
        ) },
      { key: "c", label: "Category", hide: "sm", render: (r) => <span className="text-ink-2">{r.category}</span> },
      { key: "d", label: "Date", hide: "md", render: (r) => <span suppressHydrationWarning className="text-12 text-ink-2">{mounted ? dayLabel(r.dayOffset) : ""}</span> },
      { key: "s", label: "Status", render: (r) => <StatusTag tone={expStatus.find((s) => s.value === r.status)!.tone}>{expStatus.find((s) => s.value === r.status)!.label}</StatusTag> },
      { key: "a", label: "Amount", align: "right", render: (r) => inr(r.amount) },
    ],
    detail: (r) => (
      <>
        <KV rows={[["Category", r.category], ["Amount", inr(r.amount)], ["GST you can claim", r.gst ? inr(r.gst) : "None"], ["Source", r.id.startsWith("e-new-") ? (r.fromPhoto ? "Added by you, with a photo" : "Added by you") : r.fromPhoto ? "Photo of the bill" : "Bank feed"]]} />
        {r.note && <p className="mt-3 text-12 text-ink-2">{r.note}</p>}
      </>
    ),
    actions: [
      { label: "Looks right, approve", icon: <Check />, primary: true, when: (r) => r.status === "review", run: (r) => ({ patch: { status: "approved" }, toast: "Expense approved", detail: `${r.vendor} · ${inr(r.amount)}`, log: `Approved ${r.vendor} bill` }) },
      { label: "Mark as paid", icon: <FileCheck2 />, when: (r) => r.status === "approved", run: (r) => ({ patch: { status: "paid" }, toast: "Marked paid", detail: r.vendor }) },
    ],
  };
  const byCat = Object.entries(
    expenses.reduce<Record<string, number>>((m, e) => ((m[e.category] = (m[e.category] ?? 0) + e.amount), m), {}),
  )
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label: label.split(" ")[0]!, value }));
  return (
    <Page wide>
      <ScreenHeader
        label="Money · expenses"
        title="Expenses"
        sub="Snap a bill on WhatsApp. Krasis One reads it, files it and keeps your GST credit."
        actions={
          <GlassButton size="sm" variant="primary" leading={<Plus />} onClick={() => setAdding(true)}>
            Add a bill
          </GlassButton>
        }
      />
      <NewBillSheet open={adding} onOpenChange={setAdding} onCreated={(e) => setSelect({ id: e.id, at: Date.now() })} />
      <DataView
        spec={spec}
        select={select}
        onRows={(rows) => (
          <div className="mb-3 grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <StatStrip
              stats={[
                { label: "This month", value: inr(rows.reduce((t, r) => t + r.amount, 0)) },
                { label: "GST to claim", value: inr(rows.reduce((t, r) => t + r.gst, 0)), tone: "success" },
                { label: "To check", value: String(rows.filter((r) => r.status === "review").length), tone: rows.some((r) => r.status === "review") ? "warning" : undefined },
              ]}
            />
            <Card className="mb-3 p-3">
              <BarChart data={byCat} format={inr} height={64} label="Spend by category" highlightLast={false} />
            </Card>
          </div>
        )}
      />
    </Page>
  );
}

/* ───────────────────────── Job profit ───────────────────────── */

export function ProfitScreen() {
  const done = jobs;
  const revenue = done.reduce((t, j) => t + j.revenue, 0);
  const cost = done.reduce((t, j) => t + jobCost(j), 0);
  const margin = (revenue - cost) / revenue;
  const spec: DataSpec<Job> = {
    noun: "jobs",
    rows: jobs,
    id: (r) => r.id,
    title: (r) => r.title,
    status: (r) => ((r.revenue - jobCost(r)) / r.revenue >= 0.55 ? "great" : (r.revenue - jobCost(r)) / r.revenue >= 0.4 ? "ok" : "thin"),
    statuses: [
      { value: "great", label: "55%+ margin", tone: "success" },
      { value: "ok", label: "40–55%", tone: "neutral" },
      { value: "thin", label: "Under 40%", tone: "warning" },
    ],
    search: (r) => `${r.title} ${r.client}`,
    columns: [
      { key: "t", label: pick("Job", "Project"), render: (r) => (
          <span>
            <span className="block font-medium">{r.title}</span>
            <span className="block text-12 text-ink-3">{r.client}</span>
          </span>
        ) },
      { key: "r", label: "Revenue", align: "right", hide: "sm", render: (r) => inr(r.revenue) },
      { key: "c", label: "Costs", align: "right", hide: "md", render: (r) => <span className="text-ink-2">{inr(jobCost(r))}</span> },
      { key: "p", label: "Profit", align: "right", render: (r) => <span className="font-medium">{inr(r.revenue - jobCost(r))}</span> },
      { key: "m", label: "Margin", width: "140px", render: (r) => {
          const m = (r.revenue - jobCost(r)) / r.revenue;
          return (
            <span className="flex items-center gap-2">
              <span className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                <span className={cn("block h-full rounded-full", m < 0.4 ? "bg-warning" : "bg-accent")} style={{ width: `${m * 100}%` }} />
              </span>
              <span className="k1-num w-9 text-right text-12 text-ink-2">{pct(m)}</span>
            </span>
          );
        } },
    ],
    detail: (r) => (
      <>
        <KV
          rows={[
            ["Revenue", inr(r.revenue)],
            [pick("Food", "Freelancers"), `− ${inr(r.costs.food)}`],
            [pick("Staff", "Team time"), `− ${inr(r.costs.staff)}`],
            [pick("Delivery", "Hosting & tools"), `− ${inr(r.costs.delivery)}`],
            ["Other", `− ${inr(r.costs.other)}`],
            ["Profit", <b key="p" className="text-ink">{inr(r.revenue - jobCost(r))}</b>],
          ]}
        />
        <p className="mt-3 text-12 text-ink-2">
          {r.guests} {pick("guests", "pages")} · {inr(Math.round((r.revenue - jobCost(r)) / r.guests))} profit per {pick("guest", "page")}.
          {(r.revenue - jobCost(r)) / r.revenue < 0.4 && pick(" Staff hours ran long — next time quote 1 fewer server or add a service charge.", " Design rounds ran long — next time cap revisions at two or quote the extra round.")}
        </p>
      </>
    ),
  };
  return (
    <Page wide>
      <ScreenHeader label={pick("Money · job profit", "Money · project profit")} title={pick("Job profit", "Project profit")} sub={pick("What every catering job and event really made, after food, staff and delivery.", "What every website really made, after freelancers, team time and hosting.")} />
      <StatStrip
        stats={[
          { label: pick("Jobs", "Projects"), value: String(done.length) },
          { label: "Revenue", value: inr(revenue) },
          { label: "Profit", value: inr(revenue - cost), tone: "success" },
          { label: "Average margin", value: pct(margin) },
        ]}
      />
      <DataView spec={spec} />
    </Page>
  );
}
