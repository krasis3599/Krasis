"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, CalendarClock, Check, Copy, Download, Megaphone, Pause, Pencil, Play, Plus, Send, Sparkles, Star, Wand2, Zap } from "lucide-react";
import { BarChart, LineChart } from "@/components/glass/Charts";
import { GlassButton } from "@/components/glass/GlassButton";
import { Segmented } from "@/components/glass/Segmented";
import { Sheet } from "@/components/glass/Sheet";
import { Switch } from "@/components/glass/Switch";
import { useToast } from "@/components/glass/Toast";
import { Card, CardHead, Page, ScreenHeader } from "@/components/app/ui";
import { DataView, KV, StatStrip, StatusTag, type DataSpec, type Tone } from "@/components/app/DataView";
import { useAsk } from "@/components/app/sections/CommerceScreens";
import { useDemo } from "@/lib/store/demo";
import { useMounted } from "@/lib/hooks/useMounted";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { spring } from "@/lib/motion";
import { business, earnings, menu, weekTotal } from "@/lib/mock/emberOak";
import { salesTrend } from "@/lib/mock/operations";
import { downloadAllCsv, downloadCsv, downloadWeeklyPdf, tables as reportTables, weeklyPdfName } from "@/lib/reports/download";
import { adBudget, adDaily, ads, automations, campaigns, creatives, rating, reviews, site, type Ad, type Automation, type Campaign, type Creative, type Review } from "@/lib/mock/growth";
import { inr, inrCompact, num, pct } from "@/lib/format/money";
import { cn } from "@/lib/cn";
import { pick, studio } from "@/lib/tenant";

/** Where an item that went through Approvals stands now: still waiting, approved or declined. */
function useDecision() {
  const mounted = useMounted();
  const pending = useDemo((s) => s.approvals);
  const history = useDemo((s) => s.history);
  return (approvalId?: string): "waiting" | "approved" | "declined" | null => {
    if (!approvalId) return null;
    if (!mounted) return "waiting";
    if (pending.some((a) => a.id === approvalId)) return "waiting";
    return history.find((h) => h.id === approvalId)?.decision ?? "declined";
  };
}

function ApprovalLink({ children = "Review in Approvals" }: { children?: ReactNode }) {
  return (
    <Link href="/app/approvals" className="flex h-7 w-full items-center justify-center gap-1.5 rounded-full bg-accent text-12 font-medium text-accent-ink hover:brightness-110">
      {children} <ArrowUpRight className="size-3.5" />
    </Link>
  );
}

/* ───────────────────────── Campaigns ───────────────────────── */

const campStatus: { value: Campaign["status"]; label: string; tone: Tone }[] = [
  { value: "waiting", label: "Waiting for you", tone: "accent" },
  { value: "draft", label: "Draft", tone: "muted" },
  { value: "scheduled", label: "Scheduled", tone: "info" },
  { value: "running", label: "Sending", tone: "warning" },
  { value: "done", label: "Done", tone: "success" },
];

export function CampaignsScreen() {
  const ask = useAsk();
  const decision = useDecision();
  // Fold the Approvals state into the seed rows so both screens agree.
  const rows = campaigns.map((c): Campaign => {
    const d = decision(c.approvalId);
    if (d === "approved") return { ...c, status: "scheduled" };
    if (d === "declined") return { ...c, status: "draft", when: "Not scheduled" };
    return c;
  });
  const spec: DataSpec<Campaign> = {
    noun: "campaigns",
    rows,
    id: (r) => r.id,
    title: (r) => r.name,
    status: (r) => r.status,
    statuses: campStatus,
    search: (r) => `${r.name} ${r.offer} ${r.channel}`,
    columns: [
      {
        key: "n",
        label: "Campaign",
        render: (r) => (
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="relative size-9 shrink-0 overflow-hidden rounded-[8px]">
              <Image src={r.photo} alt="" fill sizes="36px" className="object-cover" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium">{r.name}</p>
              <p className="truncate text-12 text-ink-3">{r.offer}</p>
            </div>
          </div>
        ),
      },
      { key: "s", label: "Status", render: (r) => <StatusTag tone={campStatus.find((s) => s.value === r.status)!.tone}>{campStatus.find((s) => s.value === r.status)!.label}</StatusTag> },
      { key: "w", label: "When", hide: "md", render: (r) => <span className="text-12 text-ink-2">{r.when}</span> },
      { key: "a", label: "Reaches", align: "right", hide: "sm", render: (r) => num(r.audience) },
      { key: "r", label: "Brought in", align: "right", render: (r) => (r.revenue ? <span className="text-success">{inr(r.revenue)}</span> : <span className="text-ink-3">—</span>) },
    ],
    board: {
      meta: (r) => r.offer,
      foot: (r) => (
        <span className="flex items-center justify-between">
          <span className="text-ink-3">{r.when}</span>
          {r.revenue ? <span className="k1-num text-success">{inr(r.revenue)}</span> : <span className="k1-num text-ink-2">{num(r.audience)} people</span>}
        </span>
      ),
    },
    detail: (r) => (
      <>
        <div className="relative mb-3 aspect-[16/9] overflow-hidden rounded-[10px]">
          <Image src={r.photo} alt="" fill sizes="288px" className="object-cover" />
        </div>
        <p className="k1-label mb-1">Message on {r.channel}</p>
        <p className="mb-3 rounded-[10px] bg-white/[0.04] p-3 text-13 leading-relaxed text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">{r.message.replace("{name}", "Priya")}</p>
        <KV
          rows={[
            ["Goes to", `${num(r.audience)} ${r.channel === "Instagram" ? "followers" : "opted-in customers"}`],
            ["When", r.when],
            ["Cost", r.cost ? inr(r.cost) : "Free (organic post)"],
            ...(r.sent
              ? ([
                  ["Read", `${num(r.read!)} · ${pct(r.read! / r.sent)}`],
                  ["Replies", num(r.replies!)],
                  [pick("Visits it brought", "Calls it booked"), num(r.visits!)],
                  ["Brought in", inr(r.revenue!)],
                ] as [string, string][])
              : []),
          ]}
        />
        {r.status === "waiting" && (
          <div className="mt-3">
            <ApprovalLink />
          </div>
        )}
        <GlassButton size="sm" variant="ghost" className="mt-2 w-full" leading={<Pencil />} onClick={() => ask(`Change the ${r.name.toLowerCase()}`)}>
          Change it with Krasis One
        </GlassButton>
      </>
    ),
    actions: [
      { label: "Schedule it", icon: <CalendarClock />, primary: true, when: (r) => r.status === "draft", run: (r) => ({ patch: { status: "scheduled", when: "Mon 28 Dec, 11 am" }, toast: "Campaign scheduled", detail: `${r.name} · Mon 28 Dec, 11 am`, log: `Scheduled ${r.name}` }) },
      { label: "Send now", icon: <Send />, when: (r) => r.status === "scheduled", run: (r) => ({ patch: { status: "running", when: "Sending now" }, toast: "Sending now", detail: `${r.name} to ${num(r.audience)} people`, log: `Started sending ${r.name}` }) },
      { label: "Unschedule", icon: <Pause />, when: (r) => r.status === "scheduled", run: (r) => ({ patch: { status: "draft", when: "Not scheduled" }, toast: "Back to drafts", detail: r.name }) },
      { label: "Run it again", icon: <Play />, when: (r) => r.status === "done", run: (r) => ({ toast: "Copied to a new draft", detail: `${r.name} — check it in Drafts` }) },
    ],
  };

  const done = campaigns.filter((c) => c.status === "done");
  return (
    <Page wide>
      <ScreenHeader
        label="Growth · campaigns"
        title="Campaigns"
        sub="Offers and news to your customers on WhatsApp and Instagram. Nothing goes out to many people without your OK."
        actions={
          <GlassButton size="sm" variant="primary" leading={<Plus />} onClick={() => ask("Run a weekend offer")}>
            New campaign
          </GlassButton>
        }
      />
      <StatStrip
        stats={[
          { label: "Brought in this month", value: inr(done.reduce((t, c) => t + (c.revenue ?? 0), 0)), tone: "accent", hint: "From finished campaigns" },
          { label: "Read rate", value: pct(done.reduce((t, c) => t + c.read!, 0) / done.reduce((t, c) => t + c.sent!, 0)), hint: "WhatsApp is ~88%" },
          { label: pick("Visits from offers", "Calls from offers"), value: num(done.reduce((t, c) => t + c.visits!, 0)), tone: "success" },
          { label: "Cost of messages", value: inr(done.reduce((t, c) => t + c.cost, 0)), hint: "≈ ₹0.32 a message" },
        ]}
      />
      <DataView spec={spec} defaultView="board" />
    </Page>
  );
}

/* ───────────────────────── Creatives ───────────────────────── */

const crStatus: Record<Creative["status"], { label: string; tone: Tone }> = {
  draft: { label: "Draft", tone: "accent" },
  scheduled: { label: "Scheduled", tone: "info" },
  posted: { label: "Posted", tone: "success" },
};

function CreativeArt({ c, className, uniform }: { c: Creative; className?: string; uniform?: boolean }) {
  return (
    <div className={cn("relative w-full overflow-hidden", uniform || c.format !== "Story" ? "aspect-[4/5]" : "aspect-[9/14]", className)}>
      <Image src={c.photo} alt="" fill sizes="(min-width: 1024px) 240px, 50vw" className="object-cover" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(0_0_0/0)_40%,rgb(12_10_8/0.82))]" />
      <div className="absolute inset-x-0 bottom-0 p-3">
        <p className="k1-serif text-24 leading-[1.05] text-ink">{c.overlay}</p>
        <p className="mt-1 text-[10px] font-medium tracking-[0.12em] text-ink-2 uppercase">{business.name}</p>
      </div>
    </div>
  );
}

export function CreativesScreen() {
  const ask = useAsk();
  const toast = useToast();
  const log = useDemo((s) => s.log);
  const [items, setItems] = useState(creatives);
  const [filter, setFilter] = useState<"all" | Creative["status"]>("all");
  const [sel, setSel] = useState<string | null>(null);
  const shown = items.filter((c) => filter === "all" || c.status === filter);
  const selected = items.find((c) => c.id === sel) ?? null;
  const patch = (id: string, p: Partial<Creative>) => setItems((all) => all.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const posted = items.filter((c) => c.status === "posted");

  return (
    <Page wide>
      <ScreenHeader
        label="Growth · creatives"
        title="Creatives"
        sub={pick("Posts, stories and reel covers made from your own photos, in your café’s look. Approve, and Krasis One posts at the best time.", "Posts, stories and reel covers made from your own work, in the Krasis look. Approve, and Krasis One posts at the best time.")}
        actions={
          <GlassButton size="sm" variant="primary" leading={<Wand2 />} onClick={() => ask("Make a Christmas post")}>
            Make a post
          </GlassButton>
        }
      />
      <StatStrip
        stats={[
          { label: "Drafts for you", value: String(items.filter((c) => c.status === "draft").length), tone: "accent" },
          { label: "Scheduled", value: String(items.filter((c) => c.status === "scheduled").length), tone: "info" },
          { label: "Reach this month", value: num(posted.reduce((t, c) => t + (c.reach ?? 0), 0)), hint: "Instagram, organic" },
          { label: "Saves", value: num(posted.reduce((t, c) => t + (c.saves ?? 0), 0)), tone: "success", hint: "People bookmarking you" },
        ]}
      />
      <Segmented
        size="sm"
        className="mb-3"
        ariaLabel="Filter creatives"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All" },
          { value: "draft", label: "Drafts" },
          { value: "scheduled", label: "Scheduled" },
          { value: "posted", label: "Posted" },
        ]}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <AnimatePresence initial={false}>
          {shown.map((c) => (
            <motion.button
              layout
              key={c.id}
              type="button"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={spring.snappy}
              onClick={() => setSel(c.id)}
              className="k1-surface flex flex-col items-stretch justify-start self-start overflow-hidden p-0 text-left outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--k1-accent)]"
            >
              <CreativeArt c={c} uniform />
              <div className="p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-13 font-medium text-ink">{c.title}</p>
                  <StatusTag tone={crStatus[c.status].tone}>{crStatus[c.status].label}</StatusTag>
                </div>
                <p className="mt-0.5 truncate text-12 text-ink-3">
                  {c.format} · {c.status === "posted" ? `${num(c.reach!)} reached` : c.when}
                </p>
              </div>
            </motion.button>
          ))}
        </AnimatePresence>
      </div>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSel(null)} title={selected?.title ?? ""} description={selected ? `${selected.format} · ${crStatus[selected.status].label}` : undefined} detents={[0.8, 0.95]}>
        {selected && (
          <div className="grid gap-4 sm:grid-cols-[220px_minmax(0,1fr)]">
            <CreativeArt c={selected} className="rounded-[12px]" />
            <div>
              <p className="k1-label mb-1">Caption</p>
              <p className="rounded-[10px] bg-white/[0.04] p-3 text-13 leading-relaxed text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">{selected.caption}</p>
              <div className="mt-3">
                <KV
                  rows={[
                    ["Format", selected.format],
                    ["When", selected.when],
                    ...(selected.status === "posted"
                      ? ([
                          ["Reached", num(selected.reach!)],
                          ["Likes", num(selected.likes!)],
                          ["Saves", num(selected.saves!)],
                        ] as [string, string][])
                      : []),
                  ]}
                />
              </div>
              <div className="mt-4 grid gap-1.5">
                {selected.status === "draft" && (
                  <GlassButton
                    size="sm"
                    variant="primary"
                    leading={<CalendarClock />}
                    onClick={() => {
                      patch(selected.id, { status: "scheduled", when: "Sun 20 Dec, 9 am" });
                      toast.show({ title: "Scheduled", detail: `${selected.title} · Sun 20 Dec, 9 am — best time for your followers`, tone: "success" });
                      log(`Scheduled the ${selected.title.toLowerCase()} post`, "campaign");
                    }}
                  >
                    Approve & schedule
                  </GlassButton>
                )}
                {selected.status !== "posted" && (
                  <GlassButton
                    size="sm"
                    variant="secondary"
                    leading={<Send />}
                    onClick={() => {
                      patch(selected.id, { status: "posted", when: "Just now", reach: 0, likes: 0, saves: 0 });
                      toast.show({ title: "Posted to Instagram", detail: selected.title, tone: "success" });
                      log(`Posted ${selected.title} to Instagram`, "campaign");
                    }}
                  >
                    Post now
                  </GlassButton>
                )}
                <GlassButton size="sm" variant="ghost" leading={<Sparkles />} onClick={() => ask(`Make another version of the ${selected.title.toLowerCase()} post`)}>
                  Ask for another version
                </GlassButton>
              </div>
            </div>
          </div>
        )}
      </Sheet>
    </Page>
  );
}

/* ───────────────────────── Ads ───────────────────────── */

const adStatus: { value: Ad["status"]; label: string; tone: Tone }[] = [
  { value: "waiting", label: "Waiting for you", tone: "accent" },
  { value: "running", label: "Running", tone: "success" },
  { value: "paused", label: "Paused", tone: "warning" },
  { value: "ended", label: "Ended", tone: "muted" },
];

export function AdsScreen() {
  const ask = useAsk();
  const decision = useDecision();
  const rows = ads.map((a): Ad => {
    const d = decision(a.approvalId);
    if (d === "approved") return { ...a, status: "running", when: "Running · day 1 of 5" };
    if (d === "declined") return { ...a, status: "paused", when: "Not started" };
    return a;
  });
  const spent = ads.reduce((t, a) => t + a.spent, 0);
  const ended = ads.filter((a) => a.status === "ended");
  const chats = ended.reduce((t, a) => t + (a.chats ?? 0), 0);

  const spec: DataSpec<Ad> = {
    noun: "ads",
    rows,
    id: (r) => r.id,
    title: (r) => r.name,
    status: (r) => r.status,
    statuses: adStatus,
    search: (r) => `${r.name} ${r.where}`,
    columns: [
      {
        key: "n",
        label: "Ad",
        render: (r) => (
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="relative size-9 shrink-0 overflow-hidden rounded-[8px]">
              <Image src={r.photo} alt="" fill sizes="36px" className="object-cover" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium">{r.name}</p>
              <p className="truncate text-12 text-ink-3">
                {r.where} · {r.radiusKm} km around Baner
              </p>
            </div>
          </div>
        ),
      },
      { key: "s", label: "Status", render: (r) => <StatusTag tone={adStatus.find((s) => s.value === r.status)!.tone}>{adStatus.find((s) => s.value === r.status)!.label}</StatusTag> },
      { key: "w", label: "When", hide: "md", render: (r) => <span className="text-12 text-ink-2">{r.when}</span> },
      { key: "c", label: "Chats", align: "right", hide: "sm", render: (r) => (r.chats ? num(r.chats) : "—") },
      { key: "sp", label: "Spent", align: "right", render: (r) => (r.spent ? inr(r.spent) : <span className="text-ink-3">{inr(r.perDay * r.days)} planned</span>) },
    ],
    detail: (r) => (
      <>
        <div className="relative mb-3 aspect-[16/9] overflow-hidden rounded-[10px]">
          <Image src={r.photo} alt="" fill sizes="288px" className="object-cover" />
        </div>
        <KV
          rows={[
            ["Where", `${r.where}, ${r.radiusKm} km around Baner`],
            ["Budget", `${inr(r.perDay)}/day · ${r.days} days`],
            ["Spent", inr(r.spent)],
            ...(r.reach
              ? ([
                  ["Reached", num(r.reach)],
                  ["Chats started", `${num(r.chats!)} · ${inr(Math.round(r.spent / r.chats!))} each`],
                  ["Bookings", num(r.bookings!)],
                  ["Brought in", `${inr(r.revenue!)} · ${(r.revenue! / r.spent).toFixed(1)}× spend`],
                ] as [string, string][])
              : []),
          ]}
        />
        {r.status === "waiting" && (
          <div className="mt-3">
            <ApprovalLink />
          </div>
        )}
      </>
    ),
    actions: [
      { label: "Pause", icon: <Pause />, when: (r) => r.status === "running", run: (r) => ({ patch: { status: "paused" }, toast: "Ad paused", detail: `${r.name} — no more spend until you resume` }) },
      { label: "Resume", icon: <Play />, primary: true, when: (r) => r.status === "paused" && !r.approvalId, run: (r) => ({ patch: { status: "running" }, toast: "Ad running again", detail: r.name }) },
      { label: "Run it again", icon: <Megaphone />, when: (r) => r.status === "ended", run: (r) => ({ toast: "Sent for your OK", detail: `${r.name} · ${inr(r.perDay * r.days)} — it’s in Approvals` }) },
    ],
  };

  return (
    <Page wide>
      <ScreenHeader
        label="Growth · ads"
        title="Ads"
        sub="Small, local Instagram and Facebook ads. You set the monthly limit; every new spend waits for your OK."
        actions={
          <GlassButton size="sm" variant="primary" leading={<Plus />} onClick={() => ask("Spend ₹2,000 on Instagram this weekend")}>
            New ad
          </GlassButton>
        }
      />
      <StatStrip
        stats={[
          { label: "Spent this month", value: `${inr(spent)} / ${inr(adBudget)}`, hint: `${inr(adBudget - spent)} left in your limit` },
          { label: "Chats from ads", value: num(chats), tone: "success", hint: `${inr(Math.round(spent / chats))} each` },
          { label: "Bookings", value: num(ended.reduce((t, a) => t + (a.bookings ?? 0), 0)) },
          { label: "Return", value: `${(ended.reduce((t, a) => t + (a.revenue ?? 0), 0) / spent).toFixed(1)}×`, tone: "accent", hint: "Sales per ₹1 spent" },
        ]}
      />
      <Card className="mb-3 p-5">
        <CardHead title="Daily spend, December" meta={`${inr(spent)} of your ${inr(adBudget)} limit`} />
        <BarChart data={adDaily.map((v, i) => ({ label: String(i + 1), value: v }))} format={inr} height={110} label="Ad spend per day" highlightLast={false} />
      </Card>
      <DataView spec={spec} />
    </Page>
  );
}

/* ───────────────────────── Reviews ───────────────────────── */

const revStatus: { value: Review["status"]; label: string; tone: Tone }[] = [
  { value: "waiting", label: "Waiting for you", tone: "accent" },
  { value: "drafted", label: "Reply drafted", tone: "info" },
  { value: "replied", label: "Replied", tone: "success" },
];

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${n} stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn("size-3", i <= n ? "fill-accent text-accent" : "text-white/25")} />
      ))}
    </span>
  );
}

export function ReviewsScreen() {
  const ask = useAsk();
  const decision = useDecision();
  const rows = reviews.map((r): Review => {
    const d = decision(r.approvalId);
    if (d === "approved") return { ...r, status: "replied" };
    if (d === "declined") return { ...r, status: "drafted" };
    return r;
  });
  const spec: DataSpec<Review> = {
    noun: "reviews",
    rows,
    id: (r) => r.id,
    title: (r) => `${r.author} · ${r.stars}★`,
    status: (r) => r.status,
    statuses: revStatus,
    search: (r) => `${r.author} ${r.text}`,
    columns: [
      {
        key: "r",
        label: "Review",
        render: (r) => (
          <div className="min-w-0 py-0.5">
            <p className="flex items-center gap-2">
              <span className="font-medium">{r.author}</span>
              <Stars n={r.stars} />
            </p>
            <p className="max-w-[460px] truncate text-12 text-ink-2">“{r.text}”</p>
          </div>
        ),
      },
      { key: "src", label: "On", hide: "md", render: (r) => <span className="text-12 text-ink-2">{r.source}</span> },
      { key: "d", label: "When", hide: "sm", render: (r) => <span className="text-12 text-ink-2">{r.daysAgo === 0 ? "Today" : r.daysAgo === 1 ? "Yesterday" : `${r.daysAgo} days ago`}</span> },
      { key: "s", label: "Reply", render: (r) => <StatusTag tone={revStatus.find((s) => s.value === r.status)!.tone}>{revStatus.find((s) => s.value === r.status)!.label}</StatusTag> },
    ],
    detail: (r) => (
      <>
        <Stars n={r.stars} />
        <p className="mt-1.5 text-13 leading-relaxed text-ink">“{r.text}”</p>
        <p className="mt-1 text-12 text-ink-3">
          {r.source} · {r.daysAgo === 0 ? "today" : r.daysAgo === 1 ? "yesterday" : `${r.daysAgo} days ago`}
        </p>
        {r.reply && (
          <>
            <p className="k1-label mt-4 mb-1">{r.status === "replied" ? "Your reply" : "Drafted reply"}</p>
            <p className="rounded-[10px] bg-white/[0.04] p-3 text-13 leading-relaxed text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">{r.reply}</p>
          </>
        )}
        {r.status === "waiting" && (
          <div className="mt-3">
            <ApprovalLink>Low stars wait for you — review</ApprovalLink>
          </div>
        )}
        {r.status !== "replied" && (
          <GlassButton size="sm" variant="ghost" className="mt-2 w-full" leading={<Pencil />} onClick={() => ask(`Rewrite the reply to ${r.author.split(" ")[0]}'s review`)}>
            Rewrite with Krasis One
          </GlassButton>
        )}
      </>
    ),
    actions: [{ label: "Post reply", icon: <Check />, primary: true, when: (r) => r.status === "drafted", run: (r) => ({ patch: { status: "replied" }, toast: "Reply posted", detail: `On ${r.source} to ${r.author}`, log: `Replied to ${r.author}’s ${r.stars}★ review` }) }],
  };

  return (
    <Page wide>
      <ScreenHeader
        label="Growth · reviews"
        title="Reviews"
        sub={pick("Google and Zomato reviews with replies drafted in your voice. 4★ and up can post on their own; 3★ and below always wait for you.", "Google reviews with replies drafted in your voice. 4★ and up can post on their own; 3★ and below always wait for you.")}
        actions={
          <GlassButton size="sm" variant="secondary" leading={<Sparkles />} onClick={() => ask("Reply to my reviews")}>
            Reply to new reviews
          </GlassButton>
        }
      />
      <StatStrip
        stats={[
          { label: "Google rating", value: `${rating.google} ★`, tone: "accent", hint: `${num(rating.count)} reviews` },
          ...(studio ? [] : [{ label: "Zomato", value: `${rating.zomato} ★` }]),
          { label: "New this month", value: pick("58", "6"), tone: "success", hint: pick("From the review follow-up", "From the review & referral ask") },
          { label: "Reply rate", value: "100%", hint: "Avg reply in 2 hours" },
        ]}
      />
      <DataView spec={spec} />
    </Page>
  );
}

/* ───────────────────────── Website ───────────────────────── */

export function WebsiteScreen() {
  const toast = useToast();
  const mounted = useMounted();
  const hours = useDemo((s) => s.hours);
  const setHours = useDemo((s) => s.setHours);
  const log = useDemo((s) => s.log);
  const shownHours = mounted ? hours : business.hours;
  const [draft, setDraft] = useState<{ open: string; close: string } | null>(null);
  const [banner, setBanner] = useState(pick("Christmas cakes — pre-order by 23 Dec", "Sign by 31 Dec — Premium scroll animations free"));
  const [bannerOn, setBannerOn] = useState(true);
  const [booking, setBooking] = useState(true);
  const [soldOut, setSoldOut] = useState<Record<string, boolean>>({});
  const h = draft ?? shownHours;
  const field = "h-8 w-full rounded-[10px] bg-white/[0.05] px-2.5 text-13 text-ink outline-none shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] focus:shadow-[inset_0_0_0_1px_var(--k1-accent)]";

  return (
    <Page wide>
      <ScreenHeader
        label="Growth · website"
        title="Website"
        sub={`${site.url} — your site, Google profile and ${pick("booking page", "call booking page")}, kept up to date from here.`}
        actions={
          <>
            <GlassButton
              size="sm"
              variant="secondary"
              leading={<Copy />}
              onClick={() => {
                void navigator.clipboard?.writeText(`https://${site.url}`).catch(() => {});
                toast.show({ title: "Link copied", detail: site.url, tone: "success" });
              }}
            >
              Copy link
            </GlassButton>
          </>
        }
      />
      <StatStrip
        stats={[
          { label: "Visits this week", value: num(site.visitsWeek) },
          { label: pick("Bookings from the site", "Calls booked from the site"), value: num(site.bookingsWeek), tone: "success", hint: `${pct(site.conversion, 1)} of visits` },
          { label: pick("Orders from the site", "Enquiries from the site"), value: num(site.ordersWeek), hint: pick("No delivery-app commission", "Answered within 2 minutes") },
          { label: "Google searches", value: pick("4,880", "1,260"), hint: pick("“cafe in Baner” and similar", "“web designer in Pune” and similar") },
        ]}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">
          <Card>
            <CardHead title={pick("Opening hours", "Studio hours")} meta="Shown on the site, Google and in Krasis One’s replies" />
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-[120px] flex-1">
                <span className="k1-label">Opens</span>
                <input className={cn(field, "mt-1")} value={h.open} onChange={(e) => setDraft({ ...h, open: e.target.value })} />
              </label>
              <label className="min-w-[120px] flex-1">
                <span className="k1-label">Closes</span>
                <input className={cn(field, "mt-1")} value={h.close} onChange={(e) => setDraft({ ...h, close: e.target.value })} />
              </label>
              <GlassButton
                size="md"
                variant="primary"
                disabled={!draft}
                onClick={() => {
                  if (!draft) return;
                  setHours(draft);
                  setDraft(null);
                  toast.show({ title: "Hours updated", detail: `${draft.open} – ${draft.close} on the site and Google`, tone: "success" });
                  log(`Updated hours to ${draft.open} – ${draft.close}`, "site");
                }}
              >
                Save
              </GlassButton>
            </div>
          </Card>
          <Card>
            <CardHead title="Announcement" meta="A strip at the top of your site" />
            <Switch checked={bannerOn} onCheckedChange={setBannerOn} label="Show the announcement" />
            <input className={cn(field, "mt-3")} value={banner} onChange={(e) => setBanner(e.target.value)} aria-label="Announcement text" maxLength={70} />
          </Card>
          <Card>
            <CardHead title={pick("Menu", "Services & prices")} meta={pick("Mark something sold out and it disappears from online orders", "Switch a service off and it disappears from the pricing page")} />
            <ul className="divide-y divide-white/[0.06]">
              {menu.map((m) => (
                <li key={m.name} className="flex items-center gap-3 py-2">
                  <span className={cn("min-w-0 flex-1 truncate text-13", soldOut[m.name] ? "text-ink-3 line-through" : "text-ink")}>{m.name}</span>
                  <span className="k1-num text-12 text-ink-2">{inr(m.price)}</span>
                  <Switch hideLabel label={`${m.name} available`} checked={!soldOut[m.name]} onCheckedChange={(v) => setSoldOut((s) => ({ ...s, [m.name]: !v }))} />
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <Switch checked={booking} onCheckedChange={setBooking} label={pick("Online booking", "Book a call")} description={pick("The “Book a table” button and the booking page", "The “Book a discovery call” button and the booking page")} />
          </Card>
        </div>

        <div className="lg:sticky lg:top-0 lg:self-start">
          <p className="k1-label mb-2 text-center">Live preview</p>
          <div className="mx-auto w-full max-w-[320px] overflow-hidden rounded-[32px] bg-[rgb(18_18_20)] p-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1),0_30px_80px_rgb(0_0_0/0.45)]">
            <div className="overflow-hidden rounded-[26px] bg-[rgb(24_22_20)]">
              <AnimatePresence initial={false}>
                {bannerOn && banner && (
                  <motion.p initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={spring.snappy} className="overflow-hidden bg-accent text-center text-11 font-medium text-accent-ink">
                    <span className="block px-3 py-1.5">{banner}</span>
                  </motion.p>
                )}
              </AnimatePresence>
              <div className="relative h-36">
                <Image src={business.photo} alt="" fill sizes="320px" className="object-cover" />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent,rgb(24_22_20))]" />
                <div className="absolute bottom-2 left-4">
                  <p className="k1-serif text-24 leading-none text-ink">{business.name}</p>
                  <p className="mt-1 text-11 text-ink-2">
                    {business.area} · {pick("Open", "Studio")} {shownHours.open} – {shownHours.close}
                  </p>
                </div>
              </div>
              <div className="space-y-3 p-3">
                <div className="flex gap-1.5">
                  {booking && <span className="flex h-8 flex-1 items-center justify-center rounded-full bg-accent text-12 font-medium text-accent-ink">{pick("Book a table", "Book a call")}</span>}
                  <span className="flex h-8 flex-1 items-center justify-center rounded-full bg-white/[0.08] text-12 text-ink">{pick("Order online", "See our work")}</span>
                </div>
                <div>
                  <p className="k1-label mb-1 px-1">{pick("Menu", "Pricing")}</p>
                  <ul className="space-y-0.5">
                    {menu
                      .filter((m) => !soldOut[m.name])
                      .slice(0, 6)
                      .map((m) => (
                        <li key={m.name} className="flex justify-between gap-2 rounded-[8px] px-1 py-1 text-12">
                          <span className="truncate text-ink">{m.name}</span>
                          <span className="k1-num text-ink-2">{inr(m.price)}</span>
                        </li>
                      ))}
                  </ul>
                </div>
                <p className="flex items-center justify-center gap-1 px-1 text-11 text-ink-3">
                  <Star className="size-3 fill-accent text-accent" /> {rating.google} on Google · {num(rating.count)} reviews
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}

/* ───────────────────────── Reports ───────────────────────── */

const WEEK_LABEL = "14 – 20 Dec";

export function ReportsScreen() {
  const toast = useToast();
  const ask = useAsk();
  const mounted = useMounted();
  const bonus = useDemo((s) => s.bonusRevenue);
  const [weekly, setWeekly] = useState(true);
  const extra = mounted ? bonus : 0;
  const fromK1 = weekTotal + extra;
  const sales = salesTrend[salesTrend.length - 1]! + extra;
  const trend = earnings.trend.map((k, i, a) => Math.round(k * 1000) + (i === a.length - 1 ? extra : 0));
  const best = [...earnings.daily].sort((a, b) => b.amount - a.amount)[0]!;
  const [busy, setBusy] = useState(false);
  const getPdf = async () => {
    setBusy(true);
    try {
      await downloadWeeklyPdf(extra);
      toast.show({ title: "Weekly report downloaded", detail: weeklyPdfName, tone: "success" });
    } catch {
      toast.show({ title: "Couldn’t make the PDF", detail: "Try again in a moment", tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page wide>
      <ScreenHeader
        label="Growth · reports"
        title="This week, in one page"
        sub="Mon 14 – Sun 20 Dec · what Krasis One did and what it brought in. Sent to you on WhatsApp every Monday."
        actions={
          <>
            <GlassButton size="sm" variant="secondary" leading={<Download />} onClick={getPdf} disabled={busy}>
              {busy ? "Making PDF…" : "Download PDF"}
            </GlassButton>
            <GlassButton size="sm" variant="primary" leading={<Send />} onClick={() => toast.show({ title: "Sent to your WhatsApp", detail: "Weekly report · 14 – 20 Dec", tone: "success" })}>
              Send to me
            </GlassButton>
          </>
        }
      />
      <StatStrip
        stats={[
          { label: "Brought in by Krasis One", value: inr(fromK1), tone: "accent", hint: `${pct((fromK1 - earnings.lastWeek) / earnings.lastWeek, 0)} vs last week` },
          { label: "Total sales", value: inr(sales), hint: `${pct(fromK1 / sales)} came through Krasis One` },
          { label: "Best day", value: best.day === "Sun" ? "Sunday" : best.day, hint: `${inr(best.amount)} from Krasis One` },
          { label: "Measured", value: inr(earnings.measured + extra), tone: "success", hint: `${inr(earnings.estimated)} more estimated` },
        ]}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <CardHead title="What Krasis One brought in, last 12 weeks" meta={pick("Measured sales plus estimated repeat visits", "Measured projects and payments plus estimated referrals")} />
          <LineChart data={trend} labels={trend.map((_, i) => (i === trend.length - 1 ? "This week" : `${trend.length - 1 - i}w ago`))} format={inr} height={190} label="Weekly revenue from Krasis One" />
        </Card>
        <Card>
          <CardHead title="The week in one minute" />
          <ul className="space-y-2.5 text-13 leading-relaxed text-ink-2">
            {studio ? (
              <>
                <li>
                  <span className="text-ink">The December website offer</span> was the big win: 9 discovery calls and {inr(45000)} signed from one WhatsApp message to {num(172)} past leads.
                </li>
                <li>
                  <span className="text-ink">Proposal follow-ups</span> signed 2 projects ({inr(25000)}) and payment reminders collected {inr(22500)}.
                </li>
                <li>
                  <span className="text-ink">One launch</span> slipped by a week; a 3★ review said so. A dated plan on day one would fix it.
                </li>
                <li>
                  <span className="text-ink">Next:</span> the New Year offer is waiting for your OK; 2BHK launches Thursday.
                </li>
              </>
            ) : (
              <>
                <li>
                  <span className="text-ink">Sunday brunch</span> was the big win: 88 visits and {inr(38400)} from one WhatsApp message to {num(806)} people.
                </li>
                <li>
                  <span className="text-ink">Win-back</span> brought 41 regulars back after a month away — {inr(21800)}.
                </li>
                <li>
                  <span className="text-ink">Saturday</span> was busy and service slowed; one 3★ review said so. A second weekend barista would fix it.
                </li>
                <li>
                  <span className="text-ink">Next:</span> Christmas cake pre-orders go out Monday; New Year’s Eve still needs your OK.
                </li>
              </>
            )}
          </ul>
          <GlassButton size="sm" variant="ghost" className="mt-3 w-full" leading={<Sparkles />} onClick={() => ask("How did last week go?")}>
            Ask a question about this week
          </GlassButton>
        </Card>
        <Card className="p-5">
          <CardHead title="By day" meta="Revenue Krasis One brought in" />
          <BarChart data={earnings.daily.map((d) => ({ label: d.day, value: d.amount }))} format={inr} height={120} label="Revenue by day" />
        </Card>
        <Card>
          <CardHead title="Where it came from" meta={inr(weekTotal)} />
          <ul className="space-y-2.5">
            {earnings.breakdown.map((b) => (
              <li key={b.label}>
                <div className="flex items-baseline justify-between gap-2 text-13">
                  <span className="truncate text-ink">
                    {b.label}
                    {b.kind === "estimated" && <span className="ml-1.5 text-11 text-ink-3">estimated</span>}
                  </span>
                  <span className="k1-num text-ink">{inrCompact(b.amount)}</span>
                </div>
                <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-white/[0.07]">
                  <div className={cn("h-full rounded-full", b.kind === "measured" ? "bg-accent" : "bg-white/35")} style={{ width: `${(b.amount / earnings.breakdown[1]!.amount) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-white/[0.06] pt-3">
            <Switch checked={weekly} onCheckedChange={setWeekly} label="Every Monday on WhatsApp" description="9 am, this page as a short message + PDF" />
          </div>
        </Card>
        <Card className="xl:col-span-2">
          <CardHead
            title="Download reports"
            meta="Excel-ready CSV · opens in Excel, Google Sheets or Numbers"
            action={
              <GlassButton
                size="sm"
                variant="secondary"
                leading={<Download />}
                onClick={() => {
                  downloadAllCsv();
                  toast.show({ title: `${reportTables.length} files downloading`, detail: pick("Sales, orders, customers, campaigns, reviews, invoices, expenses", "Billing, clients, campaigns, reviews, invoices, expenses"), tone: "success" });
                }}
              >
                Download all
              </GlassButton>
            }
          />
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2 xl:grid-cols-3">
            <li>
              <button type="button" onClick={getPdf} disabled={busy} className="k1-surface flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06] disabled:opacity-60">
                <span className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-accent/15 text-accent-text">
                  <Download className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-13 text-ink">Weekly report</span>
                  <span className="block truncate text-11 text-ink-3">PDF · {WEEK_LABEL}</span>
                </span>
              </button>
            </li>
            {reportTables.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => {
                    downloadCsv(t);
                    toast.show({ title: `${t.title} downloaded`, detail: t.file, tone: "success" });
                  }}
                  className="k1-surface flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-white/[0.06] text-ink-2">
                    <Download className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-13 text-ink">{t.title}</span>
                    <span className="block truncate text-11 text-ink-3">Excel · {t.rows().length} rows</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Page>
  );
}

/* ───────────────────────── Automations ───────────────────────── */

const TRIGGERS = pick([
  "A regular hasn’t visited in 30 days",
  "A guest visits for the first time",
  "A table is booked",
  "A delivery order arrives",
  "A guest leaves a 4★ or 5★ review",
  "A guest leaves a 1–3★ review",
  "It’s a customer’s birthday week",
  "A slow hour is coming up",
], [
  "A lead hasn’t replied to a proposal in 3 days",
  "A new enquiry comes in",
  "A discovery call is booked",
  "A project is signed",
  "A website launches",
  "An invoice is overdue",
  "A client leaves a 1–3★ review",
  "A domain renews in 30 days",
]);
const ACTIONS = pick({
  thanks: { label: "Say thank you", action: "Send a thank-you on WhatsApp", message: "Thanks for coming to Ember & Oak, {name}! Hope to see you again soon ☕" },
  offer: { label: "Send an offer", action: "Send a WhatsApp offer", message: "Hi {name}! Here’s 10% off your next visit at Ember & Oak — just show this message. ☕" },
  review: { label: "Ask for a review", action: "Ask for a Google review", message: "Thanks for visiting, {name}! If you enjoyed it, a quick Google review helps us a lot: {review_link}" },
  remind: { label: "Send a reminder", action: "Send a friendly reminder", message: "Hi {name}, a quick reminder from Ember & Oak — see you soon! Reply if anything changes." },
  tell: { label: "Tell me", action: "Tell me on WhatsApp so I can step in", message: "Heads up: {name} — want me to do anything about it?" },
}, {
  thanks: { label: "Say thank you", action: "Send a thank-you on WhatsApp", message: "Thank you for choosing Krasis, {name}! It’s been a joy building with you. ✨" },
  offer: { label: "Send an offer", action: "Send a WhatsApp offer", message: "Hi {name}! Sign with Krasis this month and get ₹2,000 off any website. Reply YES and we’ll book a call." },
  review: { label: "Ask for a review", action: "Ask for a Google review", message: "Hi {name}! If you’re happy with the new site, a quick Google review would mean a lot: {review_link}" },
  remind: { label: "Send a reminder", action: "Send a friendly reminder", message: "Hi {name}, a quick reminder from Krasis — reply here if anything changes." },
  tell: { label: "Tell me", action: "Tell me on WhatsApp so I can step in", message: "Heads up: {name} — want me to do anything about it?" },
});
type ActionKey = keyof typeof ACTIONS;
const fill = (m: string) => m.replaceAll("{name}", "Neha").replaceAll("{time}", "7:30 pm").replaceAll("{party}", "4").replaceAll("{review_link}", pick("g.page/ember-oak", "g.page/krasis"));
const fieldCls = "w-full rounded-[10px] bg-white/[0.05] px-2.5 text-13 text-ink outline-none shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] focus:shadow-[inset_0_0_0_1px_var(--k1-accent)] placeholder:text-ink-3";

function Choice({ on, children, onClick }: { on: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn("rounded-full px-3 py-1.5 text-12 transition-colors", on ? "bg-accent text-accent-ink" : "bg-white/[0.06] text-ink-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] hover:bg-white/[0.1] hover:text-ink")}
    >
      {children}
    </button>
  );
}

function AutomationBuilder({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (v: boolean) => void; onCreate: (a: Automation) => void }) {
  const [trigger, setTrigger] = useState(TRIGGERS[1]!);
  const [act, setAct] = useState<ActionKey>("thanks");
  const [message, setMessage] = useState<string>(ACTIONS.thanks.message);
  const [edited, setEdited] = useState(false);
  const [name, setName] = useState("");
  const [askFirst, setAskFirst] = useState(false);
  const choose = (k: ActionKey) => {
    setAct(k);
    if (!edited) setMessage(ACTIONS[k].message);
  };
  const reset = () => {
    setTrigger(TRIGGERS[1]!);
    setAct("thanks");
    setMessage(ACTIONS.thanks.message);
    setEdited(false);
    setName("");
    setAskFirst(false);
  };
  const create = () => {
    onCreate({
      id: `au-new-${Date.now()}`,
      name: name.trim() || `${ACTIONS[act].label} · ${trigger.toLowerCase().replace(/^a |^an |^it’s a /, "")}`.slice(0, 48),
      trigger,
      action: ACTIONS[act].action,
      on: true,
      askFirst,
      sentMonth: 0,
      result: "Just switched on",
      message: message.trim() || ACTIONS[act].message,
    });
    reset();
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="New automation" description="Pick the moment and what Krasis One should do. It runs on its own from the next customer it fits." detents={[0.92]}>
      <div className="space-y-5 pb-2">
        <div>
          <p className="k1-label mb-2">1 · When</p>
          <div className="flex flex-wrap gap-1.5">
            {TRIGGERS.map((t) => (
              <Choice key={t} on={trigger === t} onClick={() => setTrigger(t)}>
                {t}
              </Choice>
            ))}
          </div>
        </div>
        <div>
          <p className="k1-label mb-2">2 · Then</p>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(ACTIONS) as ActionKey[]).map((k) => (
              <Choice key={k} on={act === k} onClick={() => choose(k)}>
                {ACTIONS[k].label}
              </Choice>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <p className="k1-label">3 · The message</p>
            <p className="text-11 text-ink-3">{"{name}"} becomes the customer’s first name</p>
          </div>
          <textarea
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              setEdited(true);
            }}
            rows={3}
            maxLength={400}
            aria-label="Message"
            className={cn(fieldCls, "resize-none py-2 leading-relaxed")}
          />
          <p className="mt-2 text-11 text-ink-3">Preview</p>
          <p className="mt-1 max-w-[440px] rounded-[12px] rounded-tl-[4px] bg-white/[0.07] px-3 py-2 text-13 leading-relaxed text-ink">{fill(message || ACTIONS[act].message)}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="k1-label">Name (optional)</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={48} placeholder="e.g. First-visit thank-you" className={cn(fieldCls, "mt-2 h-9")} />
          </label>
          <div className="pt-1">
            <Switch checked={askFirst} onCheckedChange={setAskFirst} label="Ask me first" description="Each message waits in Approvals" />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-white/[0.06] pt-4">
          <GlassButton size="md" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </GlassButton>
          <GlassButton size="md" variant="primary" leading={<Zap />} onClick={create}>
            Turn it on
          </GlassButton>
        </div>
      </div>
    </Sheet>
  );
}

export function AutomationsScreen() {
  const toast = useToast();
  const mounted = useMounted();
  const stored = useDemo((s) => s.automations);
  const patch = useDemo((s) => s.patchAutomation);
  const add = useDemo((s) => s.addAutomation);
  const remove = useDemo((s) => s.removeAutomation);
  const items = mounted ? stored : automations;
  const [open, setOpen] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const wide = useMediaQuery("(min-width: 640px)", true);
  const on = items.filter((a) => a.on);

  return (
    <Page wide>
      <ScreenHeader
        label="Growth · automations"
        title="Automations"
        sub="Messages that send themselves at the right moment — thank-yous, reminders, birthdays and win-backs. Turn any of them off in one tap."
        actions={
          <GlassButton size="sm" variant="primary" leading={<Plus />} onClick={() => setBuilding(true)}>
            New automation
          </GlassButton>
        }
      />
      <AutomationBuilder
        open={building}
        onOpenChange={setBuilding}
        onCreate={(a) => {
          add(a);
          setOpen(a.id);
          toast.show({ title: `${a.name} is on`, detail: a.askFirst ? "Each message will wait in Approvals" : "Starts with the next customer it fits", tone: "success" });
        }}
      />
      <StatStrip
        stats={[
          { label: "Running", value: `${on.length} of ${items.length}`, tone: "success" },
          { label: "Messages this month", value: num(on.reduce((t, a) => t + a.sentMonth, 0)), hint: "All within WhatsApp’s rules" },
          { label: "Brought in this week", value: inr(on.reduce((t, a) => t + (a.revenue ?? 0), 0)), tone: "accent", hint: "Win-back + review follow-up" },
          { label: "Ask you first", value: String(items.filter((a) => a.askFirst && a.on).length), hint: "Wait in Approvals" },
        ]}
      />
      <div className="space-y-2">
        {items.map((a) => {
          const expanded = open === a.id;
          const isEditing = editing?.id === a.id;
          return (
            <Card key={a.id} className={cn("p-0 transition-opacity", !a.on && "opacity-70")}>
              <div className="flex items-center gap-3 p-3.5 sm:p-4">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-[10px]", a.on ? "bg-accent/15 text-accent-text" : "bg-white/[0.06] text-ink-3")}>
                  <Zap className="size-4" />
                </span>
                <button type="button" onClick={() => setOpen(expanded ? null : a.id)} aria-expanded={expanded} className="min-w-0 flex-1 text-left outline-none">
                  <p className="text-14 font-medium text-ink">{a.name}</p>
                  <p className="mt-0.5 text-12 text-ink-2">
                    <span className="text-ink-3">When</span> {a.trigger.charAt(0).toLowerCase() + a.trigger.slice(1)} <span className="text-ink-3">→</span> {a.action.charAt(0).toLowerCase() + a.action.slice(1)}
                  </p>
                </button>
                {wide && (
                  <div className="w-[150px] shrink-0 text-right">
                    <p className={cn("k1-num text-13", a.on ? "text-ink" : "text-ink-3")}>{a.on ? a.result : "Off"}</p>
                    <p className="text-11 text-ink-3">{a.on ? `${num(a.sentMonth)} sent this month` : "Not sending"}</p>
                  </div>
                )}
                <Switch
                  hideLabel
                  label={`${a.name} on`}
                  checked={a.on}
                  onCheckedChange={(v) => {
                    patch(a.id, { on: v, result: v && a.result === "Off" ? "Just switched on" : a.result });
                    toast.show({ title: v ? `${a.name} is on` : `${a.name} is off`, detail: v ? "Starts with the next customer it fits" : "No more messages from this one", tone: v ? "success" : "info" });
                  }}
                />
              </div>
              <AnimatePresence initial={false}>
                {expanded && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring.snappy} className="overflow-hidden">
                    <div className="grid gap-4 border-t border-white/[0.06] p-4 md:grid-cols-[minmax(0,1fr)_280px]">
                      <div>
                        <p className="k1-label mb-1">The message</p>
                        {isEditing ? (
                          <>
                            <textarea
                              autoFocus
                              value={editing.text}
                              onChange={(e) => setEditing({ id: a.id, text: e.target.value })}
                              rows={3}
                              maxLength={400}
                              aria-label={`${a.name} message`}
                              className={cn(fieldCls, "resize-none py-2 leading-relaxed")}
                            />
                            <div className="mt-2 flex gap-2">
                              <GlassButton
                                size="sm"
                                variant="primary"
                                leading={<Check />}
                                onClick={() => {
                                  if (editing.text.trim()) patch(a.id, { message: editing.text.trim() });
                                  setEditing(null);
                                  toast.show({ title: "Message saved", detail: `${a.name} uses it from now on`, tone: "success" });
                                }}
                              >
                                Save
                              </GlassButton>
                              <GlassButton size="sm" variant="ghost" onClick={() => setEditing(null)}>
                                Cancel
                              </GlassButton>
                            </div>
                          </>
                        ) : (
                          <p className="rounded-[10px] bg-white/[0.04] p-3 text-13 leading-relaxed text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">{fill(a.message)}</p>
                        )}
                        <p className="mt-1.5 text-11 text-ink-3">Sent in each customer’s own language — English, Hindi or Marathi.</p>
                      </div>
                      <div>
                        {!wide && (
                          <p className="mb-2 text-12 text-ink-2">
                            {a.on ? a.result : "Off"} · {num(a.sentMonth)} sent this month
                          </p>
                        )}
                        <Switch checked={a.askFirst} onCheckedChange={(v) => patch(a.id, { askFirst: v })} label="Ask me first" description="Each message waits in Approvals" />
                        {!isEditing && (
                          <GlassButton size="sm" variant="secondary" className="mt-3 w-full" leading={<Pencil />} onClick={() => setEditing({ id: a.id, text: a.message })}>
                            Change the message
                          </GlassButton>
                        )}
                        {a.id.startsWith("au-new") && (
                          <GlassButton
                            size="sm"
                            variant="ghost"
                            className="mt-2 w-full"
                            onClick={() => {
                              remove(a.id);
                              toast.show({ title: "Automation deleted", detail: a.name, tone: "info" });
                            }}
                          >
                            Delete
                          </GlassButton>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          );
        })}
      </div>
    </Page>
  );
}
