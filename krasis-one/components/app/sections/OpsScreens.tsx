"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { CalendarDays, Check, ChevronRight, Copy, FileText, Gift, Merge, PackagePlus, RefreshCw, ShoppingBag, Sparkles, Wand2, X } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { Switch } from "@/components/glass/Switch";
import { useToast } from "@/components/glass/Toast";
import { Card, CardHead, Page, ScreenHeader } from "@/components/app/ui";
import { DataView, KV, StatStrip, StatusTag, type DataSpec, type Tone } from "@/components/app/DataView";
import { LogoIcon } from "@/components/brand/Logo";
import { useDemo } from "@/lib/store/demo";
import { compliance, dataIssues, stock, type ComplianceItem, type DataIssue, type StockItem } from "@/lib/mock/operations";
import { business, menu } from "@/lib/mock/emberOak";
import { inr } from "@/lib/format/money";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { pick } from "@/lib/tenant";

/* ───────────────────────── Vans & stock ───────────────────────── */

const level = (r: StockItem) => (r.onHand === 0 ? "out" : r.onHand / r.par < 0.5 ? "low" : "ok");
const stockStatus: { value: string; label: string; tone: Tone }[] = [
  { value: "out", label: "Out", tone: "danger" },
  { value: "low", label: "Running low", tone: "warning" },
  { value: "ok", label: "Fine", tone: "success" },
];

export function StockScreen() {
  const addApproval = useDemo((s) => s.addApproval);
  const spec: DataSpec<StockItem> = {
    noun: "stock",
    rows: stock,
    id: (r) => r.id,
    title: (r) => r.name,
    status: level,
    statuses: stockStatus,
    search: (r) => `${r.name} ${r.where} ${r.supplier}`,
    columns: [
      { key: "n", label: "Item", render: (r) => <span className="font-medium">{r.name}</span> },
      { key: "w", label: "Where", hide: "sm", render: (r) => <span className="text-ink-2">{r.where}</span> },
      {
        key: "h",
        label: "On hand",
        width: "190px",
        render: (r) => (
          <span className="flex items-center gap-2">
            <span className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.08]">
              <span className={cn("block h-full rounded-full", level(r) === "ok" ? "bg-white/50" : level(r) === "low" ? "bg-warning" : "bg-danger")} style={{ width: `${Math.min(100, (r.onHand / r.par) * 100)}%` }} />
            </span>
            <span className="k1-num w-16 text-right text-12 text-ink-2">
              {r.onHand}/{r.par} {r.unit}
            </span>
          </span>
        ),
      },
      { key: "s", label: "Status", render: (r) => <StatusTag tone={stockStatus.find((s) => s.value === level(r))!.tone}>{stockStatus.find((s) => s.value === level(r))!.label}</StatusTag> },
      { key: "p", label: "Supplier", hide: "lg", render: (r) => <span className="text-12 text-ink-3">{r.supplier}</span> },
    ],
    detail: (r) => {
      const need = Math.max(0, r.par - r.onHand);
      return (
        <>
          <KV
            rows={[
              ["Kept in", r.where],
              ["On hand", `${r.onHand} ${r.unit}`],
              ["Keep at least", `${r.par} ${r.unit}`],
              ["Supplier", r.supplier],
              ...(r.costPerUnit ? ([["To top up", `${need} ${r.unit} · ${inr(need * r.costPerUnit)}`]] as [string, string][]) : []),
            ]}
          />
          {r.where === "Van" && <p className="mt-3 text-12 text-ink-2">Loaded for today’s co-working breakfast. Krasis One checks the van list against each job before it leaves.</p>}
        </>
      );
    },
    actions: [
      {
        label: "Reorder (asks your OK)",
        icon: <PackagePlus />,
        primary: true,
        when: (r) => level(r) !== "ok" && r.costPerUnit > 0,
        run: (r) => {
          const need = r.par - r.onHand;
          addApproval({
            id: `ap-stock-${r.id}`,
            kind: "purchase",
            title: `Reorder ${r.name.toLowerCase()}`,
            detail: `${need} ${r.unit} from ${r.supplier}`,
            why: `${r.onHand === 0 ? "You're out" : `Only ${r.onHand} ${r.unit} left`} — usually lasts 2 days at this rate.`,
            cost: need * r.costPerUnit,
            expiresInMin: 240,
          });
          return { toast: "Reorder waiting in Approvals", detail: `${need} ${r.unit} · ${inr(need * r.costPerUnit)}`, log: `Drafted a reorder: ${r.name}` };
        },
      },
      { label: "Count it now", icon: <RefreshCw />, when: (r) => r.where !== "Van", run: (r) => ({ toast: "Count logged", detail: `${r.name} · ${r.onHand} ${r.unit}` }) },
    ],
  };
  return (
    <Page wide>
      <ScreenHeader label="Operations · vans & stock" title="Vans & stock" sub="What’s in the kitchen, behind the bar and on the catering van. Krasis One reorders before you run out — with your OK." />
      <DataView
        spec={spec}
        onRows={(rows) => (
          <StatStrip
            stats={[
              { label: "Out", value: String(rows.filter((r) => level(r) === "out").length), tone: rows.some((r) => level(r) === "out") ? "danger" : undefined },
              { label: "Running low", value: String(rows.filter((r) => level(r) === "low").length), tone: "warning" },
              { label: "Stock value", value: inr(rows.reduce((t, r) => t + r.onHand * r.costPerUnit, 0)) },
              { label: "On the van", value: `${rows.filter((r) => r.where === "Van").length} items`, hint: "MH12 KX 4410" },
            ]}
          />
        )}
      />
    </Page>
  );
}

/* ───────────────────────── Compliance ───────────────────────── */

const compState = (r: ComplianceItem) => (r.done ? "done" : r.dueInDays <= 14 ? "soon" : r.dueInDays <= 90 ? "upcoming" : "fine");
const compStatus: { value: string; label: string; tone: Tone }[] = [
  { value: "soon", label: "Due soon", tone: "danger" },
  { value: "upcoming", label: "Within 90 days", tone: "warning" },
  { value: "fine", label: "All good", tone: "success" },
  { value: "done", label: "Filed", tone: "muted" },
];

export function ComplianceScreen() {
  const spec: DataSpec<ComplianceItem> = {
    noun: "licences and filings",
    rows: compliance,
    id: (r) => r.id,
    title: (r) => r.name,
    status: compState,
    statuses: compStatus,
    search: (r) => `${r.name} ${r.authority} ${r.kind}`,
    columns: [
      {
        key: "n",
        label: "Licence, certificate or filing",
        render: (r) => (
          <span>
            <span className="block font-medium">{r.name}</span>
            <span className="block text-12 text-ink-3">{r.doc}</span>
          </span>
        ),
      },
      { key: "k", label: "Type", hide: "md", render: (r) => <span className="text-ink-2">{r.kind}</span> },
      { key: "a", label: "Authority", hide: "lg", render: (r) => <span className="text-ink-2">{r.authority}</span> },
      { key: "s", label: "Status", render: (r) => <StatusTag tone={compStatus.find((s) => s.value === compState(r))!.tone}>{compStatus.find((s) => s.value === compState(r))!.label}</StatusTag> },
      { key: "d", label: "Due", align: "right", render: (r) => <span className={cn(compState(r) === "soon" && "text-danger")}>{r.done ? "—" : r.dueInDays < 30 ? `${r.dueInDays} days` : r.dueInDays < 365 ? `${Math.round(r.dueInDays / 30)} months` : "1 year+"}</span> },
    ],
    detail: (r) => (
      <>
        <KV
          rows={[
            ["Type", r.kind],
            ["Authority", r.authority],
            ["Due", r.done ? "Filed" : `in ${r.dueInDays} days`],
            ["On file", r.doc],
          ]}
        />
        <p className="mt-3 text-12 text-ink-2">Krasis One reminds you 30, 14 and 3 days before, gathers the documents, and fills in what it can. You sign; nothing is submitted without you.</p>
      </>
    ),
    actions: [
      { label: "Start renewal", icon: <FileText />, primary: true, when: (r) => !r.done && r.kind !== "Filing", run: (r) => ({ toast: "Renewal started", detail: `Documents gathered for ${r.name}`, log: `Started renewal: ${r.name}` }) },
      { label: "Review and file", icon: <Check />, primary: true, when: (r) => !r.done && r.kind === "Filing", run: (r) => ({ patch: { done: true }, toast: "Filed", detail: r.name, log: `Filed ${r.name}` }) },
    ],
  };
  return (
    <Page wide>
      <ScreenHeader label="Operations · compliance" title="Compliance" sub={pick("FSSAI, GST, fire, staff health cards and every certificate — tracked, reminded and half-filled before they’re due.", "GST, TDS, professional tax, domain renewals and client contracts — tracked, reminded and half-filled before they’re due.")} />
      <DataView
        spec={spec}
        onRows={(rows) => {
          const open = rows.filter((r) => !r.done);
          return (
            <StatStrip
              stats={[
                { label: "Due in 14 days", value: String(open.filter((r) => r.dueInDays <= 14).length), tone: "danger" },
                { label: "Within 90 days", value: String(open.filter((r) => r.dueInDays > 14 && r.dueInDays <= 90).length), tone: "warning" },
                { label: "Certificates on file", value: String(rows.filter((r) => r.kind === "Certificate" || r.kind === "Licence").length) },
                { label: "Health", value: `${Math.round((rows.filter((r) => r.done || r.dueInDays > 14).length / rows.length) * 100)}%`, hint: "items not urgent" },
              ]}
            />
          );
        }}
      />
    </Page>
  );
}

/* ───────────────────────── Customer portal ───────────────────────── */

export function PortalScreen() {
  const toast = useToast();
  const [on, setOn] = useState({ book: true, order: true, invoices: true, loyalty: true, quotes: false });
  const tiles = [
    { k: "book" as const, label: pick("Book a table", "Book a call"), icon: <CalendarDays className="size-4" /> },
    { k: "order" as const, label: pick("Order ahead", "Project progress"), icon: <ShoppingBag className="size-4" /> },
    { k: "invoices" as const, label: "Bills & invoices", icon: <FileText className="size-4" /> },
    { k: "loyalty" as const, label: pick("Rewards · 7 of 10", "Send feedback & files"), icon: <Gift className="size-4" /> },
    { k: "quotes" as const, label: pick("Catering quotes", "Ask for a proposal"), icon: <Sparkles className="size-4" /> },
  ];
  const link = pick("emberandoak.krasisone.site/me", "krasis.krasisone.site/me");
  return (
    <Page wide>
      <ScreenHeader
        label={pick("Operations · customer portal", "Operations · client portal")}
        title={pick("Customer portal", "Client portal")}
        sub={pick("A page each customer opens from WhatsApp to book, order, pay and see their rewards — no app, no login.", "A page each client opens from WhatsApp to book a call, follow their project, pay invoices and send feedback — no app, no login.")}
        actions={
          <GlassButton
            size="sm"
            variant="secondary"
            leading={<Copy />}
            onClick={() => {
              void navigator.clipboard?.writeText(`https://${link}`).catch(() => {});
              toast.show({ title: "Link copied", detail: link, tone: "success" });
            }}
          >
            Copy link
          </GlassButton>
        }
      />
      <StatStrip
        stats={[
          { label: "Opened this week", value: pick("1,184", "86") },
          { label: pick("Bookings made", "Calls booked"), value: pick("96", "14"), tone: "success" },
          { label: pick("Orders placed", "Feedback rounds"), value: pick("141", "23") },
          { label: "Invoices paid", value: "11", hint: "via UPI" },
        ]}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHead title={pick("What customers can do", "What clients can do")} meta="Turn things on or off — the portal updates straight away." />
          <div className="space-y-3.5">
            <Switch checked={on.book} onCheckedChange={(v) => setOn((o) => ({ ...o, book: v }))} label={pick("Book a table", "Book a call")} description={pick("Live availability from Bookings", "Live availability from Meetings")} />
            <Switch checked={on.order} onCheckedChange={(v) => setOn((o) => ({ ...o, order: v }))} label={pick("Order ahead for pickup or delivery", "See project progress")} description={pick("Paid by UPI, lands in Orders", "Stage, preview link and launch date from Projects")} />
            <Switch checked={on.invoices} onCheckedChange={(v) => setOn((o) => ({ ...o, invoices: v }))} label="See and pay invoices" description={pick("For catering and corporate clients", "GST invoices, paid by UPI")} />
            <Switch checked={on.loyalty} onCheckedChange={(v) => setOn((o) => ({ ...o, loyalty: v }))} label={pick("Rewards card", "Feedback & files")} description={pick("10th coffee free", "Comments and logos land in the project")} />
            <Switch checked={on.quotes} onCheckedChange={(v) => setOn((o) => ({ ...o, quotes: v }))} label={pick("Ask for a catering quote", "Ask for a proposal")} description={pick("Goes to Opportunities", "Goes to Leads")} />
          </div>
        </Card>
        <div className="mx-auto w-full max-w-[320px]">
          <p className="k1-label mb-2 text-center">{pick("What Priya sees", "What Meher sees")}</p>
          <div className="overflow-hidden rounded-[32px] bg-[rgb(18_18_20)] p-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1),0_30px_80px_rgb(0_0_0/0.45)]">
            <div className="overflow-hidden rounded-[26px] bg-[rgb(24_22_20)]">
              <div className="relative h-28">
                <Image src={business.photo} alt="" fill sizes="320px" className="object-cover" />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent,rgb(24_22_20))]" />
                <p className="k1-serif absolute bottom-2 left-4 text-24 text-ink">{business.name}</p>
              </div>
              <div className="space-y-1.5 p-3">
                <p className="px-1 text-12 text-ink-2">{pick("Hi Priya", "Hi Meher")} — what would you like to do?</p>
                <AnimatePresence initial={false}>
                  {tiles
                    .filter((t) => on[t.k])
                    .map((t) => (
                      <motion.div
                        key={t.k}
                        layout
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={spring.snappy}
                        className="overflow-hidden"
                      >
                        <div className="flex items-center gap-2.5 rounded-[12px] bg-white/[0.06] px-3 py-2.5 text-13 text-ink">
                          <span className="text-accent-text">{t.icon}</span>
                          <span className="flex-1">{t.label}</span>
                          <ChevronRight className="size-4 text-ink-3" />
                        </div>
                      </motion.div>
                    ))}
                </AnimatePresence>
                <div className="px-1 pt-2">
                  <p className="k1-label">{pick("Popular today", "Our services")}</p>
                  <div className="mt-1.5 flex gap-1.5 overflow-hidden">
                    {menu.slice(0, 3).map((m) => (
                      <span key={m.name} className="shrink-0 rounded-full bg-white/[0.06] px-2.5 py-1 text-11 text-ink-2">
                        {m.name} · {inr(m.price)}
                      </span>
                    ))}
                  </div>
                </div>
                <p className="flex items-center justify-center gap-1.5 pt-2 text-[10px] text-ink-3">
                  <LogoIcon size={12} /> Powered by Krasis One
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}

/* ───────────────────────── Clean data ───────────────────────── */

const kindLabel: Record<DataIssue["kind"], { label: string; tone: Tone }> = {
  duplicate: { label: "Duplicate", tone: "accent" },
  missing: { label: "Missing info", tone: "warning" },
  typo: { label: "Spelling", tone: "info" },
  format: { label: "Format", tone: "neutral" },
};

export function CleanScreen() {
  const toast = useToast();
  const log = useDemo((s) => s.log);
  const [open, setOpen] = useState(dataIssues);
  const [fixed, setFixed] = useState(0);
  const total = 1324; // customer + vendor records
  const health = Math.round(86 + (fixed / dataIssues.length) * 14);

  function resolve(i: DataIssue, how: "fix" | "skip") {
    setOpen((o) => o.filter((x) => x.id !== i.id));
    if (how === "fix") {
      setFixed((f) => f + 1);
      toast.show({ title: "Fixed", detail: i.fix, tone: "success" });
      log(`Cleaned data: ${i.title}`, "site");
    }
  }

  return (
    <Page>
      <ScreenHeader
        label="Operations · clean data"
        title="Clean data"
        sub={pick("Duplicates, typos and gaps in your customers, menu and vendors. Krasis One finds them; you say yes.", "Duplicates, typos and gaps in your clients, services and vendors. Krasis One finds them; you say yes.")}
        actions={
          open.length > 0 && (
            <GlassButton
              size="sm"
              variant="primary"
              leading={<Wand2 />}
              onClick={() => {
                open.forEach((i) => log(`Cleaned data: ${i.title}`, "site"));
                setFixed(dataIssues.length);
                setOpen([]);
                toast.show({ title: `Fixed ${open.length} issues`, detail: "Every change can be undone for 30 days", tone: "success" });
              }}
            >
              Fix all {open.length}
            </GlassButton>
          )
        }
      />
      <StatStrip
        stats={[
          { label: "Data health", value: `${health}%`, tone: health > 95 ? "success" : undefined },
          { label: "Records checked", value: total.toLocaleString("en-IN") },
          { label: "Issues open", value: String(open.length), tone: open.length ? "warning" : "success" },
          { label: "Fixed", value: String(fixed) },
        ]}
      />
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/[0.07]" role="meter" aria-valuenow={health} aria-valuemin={0} aria-valuemax={100} aria-label="Data health">
        <motion.div className="h-full rounded-full bg-accent" animate={{ width: `${health}%` }} transition={spring.soft} />
      </div>
      <div className="space-y-2">
        <AnimatePresence initial={false}>
          {open.map((i) => (
            <motion.div key={i.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30, height: 0 }} transition={spring.soft}>
              <Card>
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <StatusTag tone={kindLabel[i.kind].tone}>{kindLabel[i.kind].label}</StatusTag>
                    <p className="mt-1 text-14 font-semibold text-ink">{i.title}</p>
                    <p className="mt-0.5 text-12 text-ink-2">{i.detail}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {i.records.map((r) => (
                        <span key={r} className="rounded-[7px] bg-white/[0.05] px-2 py-0.5 text-11 text-ink-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 self-end">
                    <GlassButton size="sm" variant="ghost" leading={<X />} onClick={() => resolve(i, "skip")}>
                      Leave it
                    </GlassButton>
                    <GlassButton size="sm" variant="primary" leading={i.kind === "duplicate" ? <Merge /> : <Check />} onClick={() => resolve(i, "fix")}>
                      {i.fix}
                    </GlassButton>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
        {open.length === 0 && (
          <Card className="py-12 text-center">
            <p className="k1-serif text-32 text-ink">Spotless.</p>
            <p className="mt-1 text-13 text-ink-2">Krasis One checks again every night.</p>
          </Card>
        )}
      </div>
    </Page>
  );
}
