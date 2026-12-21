"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import {
  BadgeCheck,
  BookOpen,
  Boxes,
  CalendarDays,
  ChevronDown,
  FileSignature,
  Globe,
  Image as ImageIcon,
  Mail,
  Megaphone,
  MessageCircle,
  PhoneCall,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Star,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { useToast } from "@/components/glass/Toast";
import { Card, CardHead, Page, ScreenHeader } from "@/components/app/ui";
import { StatusTag, type Tone } from "@/components/app/DataView";
import { useUI } from "@/lib/store/ui";
import { send } from "@/lib/agent-sim/runner";
import { calendar, dayLabel, type CalEvent } from "@/lib/mock/operations";
import { useMounted } from "@/lib/hooks/useMounted";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { pick } from "@/lib/tenant";

function useAsk() {
  const setTalk = useUI((s) => s.setTalk);
  return (t: string) => {
    setTalk(true);
    void send(t);
  };
}

/* ───────────────────────── Calendar ───────────────────────── */

const kindStyle: Record<CalEvent["kind"], { label: string; tone: Tone; cls: string }> = {
  catering: { label: pick("Catering", "Client work"), tone: "accent", cls: "bg-[rgb(242_104_60/0.2)] shadow-[inset_2px_0_0_var(--k1-accent),inset_0_0_0_1px_rgb(242_104_60/0.3)]" },
  event: { label: pick("Event", "Meeting"), tone: "info", cls: "bg-info-tint shadow-[inset_2px_0_0_var(--k1-info),inset_0_0_0_1px_rgb(165_184_210/0.25)]" },
  staff: { label: pick("Staff", "Team"), tone: "neutral", cls: "bg-white/[0.07] shadow-[inset_2px_0_0_rgb(var(--k1-fg)/0.5),inset_0_0_0_1px_rgb(var(--k1-fg)/0.1)]" },
  delivery: { label: pick("Supplies", "Launch"), tone: "warning", cls: "bg-warning-tint shadow-[inset_2px_0_0_var(--k1-warning),inset_0_0_0_1px_rgb(221_180_102/0.25)]" },
  marketing: { label: "Marketing", tone: "success", cls: "bg-success-tint shadow-[inset_2px_0_0_var(--k1-success),inset_0_0_0_1px_rgb(163_201_169/0.25)]" },
};

const H0 = 7;
const H1 = 23;
const HOUR = 44;
const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const t12 = (t: string) => {
  const h = Number(t.slice(0, 2));
  const mm = t.slice(3);
  return `${h % 12 || 12}${mm !== "00" ? `:${mm}` : ""} ${h >= 12 ? "pm" : "am"}`;
};

export function CalendarScreen() {
  const mounted = useMounted();
  const wide = useMediaQuery("(min-width: 1024px)", true);
  const ask = useAsk();
  const [sel, setSel] = useState<CalEvent | null>(null);
  const days = Array.from({ length: 7 }, (_, i) => i);
  const hours = Array.from({ length: H1 - H0 }, (_, i) => H0 + i);
  const label = (d: number) => (mounted ? dayLabel(d) : d === 0 ? "Today" : "");

  return (
    <Page wide>
      <ScreenHeader
        label="Business · calendar"
        title="This week"
        sub={pick("Catering, events, staff, supplies and posts in one place. Table bookings live in Bookings.", "Client work, meetings, team, launches and posts in one place. Discovery calls live in Meetings.")}
        actions={
          <GlassButton size="sm" variant="primary" leading={<Plus />} onClick={() => ask("Add a staff meeting on Monday at 4 pm")}>
            Add to calendar
          </GlassButton>
        }
      />
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1">
        {Object.values(kindStyle).map((k) => (
          <StatusTag key={k.label} tone={k.tone}>
            {k.label}
          </StatusTag>
        ))}
      </div>

      {wide ? (
        <div className="grid grid-cols-[minmax(0,1fr)_260px] gap-3">
          <Card className="overflow-hidden p-0">
            <div className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))] border-b border-white/[0.06]">
              <span />
              {days.map((d) => (
                <span key={d} suppressHydrationWarning className={cn("px-2 py-2 text-12", d === 0 ? "font-semibold text-accent-text" : "text-ink-2")}>
                  {label(d)}
                </span>
              ))}
            </div>
            <div className="k1-scroll max-h-[560px] overflow-y-auto">
              <div className="relative grid grid-cols-[52px_repeat(7,minmax(0,1fr))]" style={{ height: (H1 - H0) * HOUR }}>
                <div className="relative">
                  {hours.map((h) => (
                    <span key={h} className="k1-num absolute right-2 -translate-y-1/2 text-11 text-ink-3" style={{ top: (h - H0) * HOUR }}>
                      {h > H0 ? t12(`${String(h).padStart(2, "0")}:00`) : ""}
                    </span>
                  ))}
                </div>
                {days.map((d) => (
                  <div key={d} className={cn("relative border-l border-white/[0.05]", d === 0 && "bg-white/[0.02]")}>
                    {hours.map((h) => (
                      <span key={h} className="absolute inset-x-0 h-px bg-white/[0.04]" style={{ top: (h - H0) * HOUR }} />
                    ))}
                    {calendar
                      .filter((e) => e.dayOffset === d)
                      .map((e) => (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => setSel(e)}
                          className={cn("absolute inset-x-1 overflow-hidden rounded-[7px] px-1.5 py-1 text-left text-11 leading-tight text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent", kindStyle[e.kind].cls, sel?.id === e.id && "ring-1 ring-white/60")}
                          style={{ top: ((m(e.start) - H0 * 60) / 60) * HOUR + 1, height: Math.max(22, ((m(e.end) - m(e.start)) / 60) * HOUR - 2) }}
                        >
                          <span className="block truncate font-medium">{e.title}</span>
                          <span className="k1-num block truncate text-ink-3">
                            {t12(e.start)} – {t12(e.end)}
                          </span>
                        </button>
                      ))}
                  </div>
                ))}
              </div>
            </div>
          </Card>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={sel?.id ?? "none"} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={spring.snappy}>
              <Card>
                {sel ? (
                  <>
                    <StatusTag tone={kindStyle[sel.kind].tone}>{kindStyle[sel.kind].label}</StatusTag>
                    <p className="mt-1 text-14 font-semibold text-ink">{sel.title}</p>
                    <p className="k1-num mt-0.5 text-12 text-ink-2" suppressHydrationWarning>
                      {label(sel.dayOffset)} · {t12(sel.start)} – {t12(sel.end)}
                    </p>
                    <div className="mt-4 grid gap-1.5">
                      <GlassButton size="sm" variant="secondary" onClick={() => ask(`Move ${sel.title.split(" ·")[0]} to an hour later`)}>
                        Move it
                      </GlassButton>
                      {sel.kind === "catering" && (
                        <Link href="/app/jobs" className="inline-flex h-7 items-center justify-center rounded-[9px] text-12 text-ink-2 hover:bg-white/[0.06] hover:text-ink">
                          {pick("Open the job", "Open the project")}
                        </Link>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="py-6 text-center">
                    <p className="k1-serif text-24 text-ink-3">Pick something.</p>
                    <p className="mt-1 text-12 text-ink-3">{calendar.length} things this week.</p>
                  </div>
                )}
              </Card>
            </motion.div>
          </AnimatePresence>
        </div>
      ) : (
        <div className="space-y-3">
          {days.map((d) => {
            const list = calendar.filter((e) => e.dayOffset === d).sort((a, b) => a.start.localeCompare(b.start));
            if (!list.length) return null;
            return (
              <section key={d}>
                <p className="k1-label mb-1.5 px-1" suppressHydrationWarning>
                  {label(d)}
                </p>
                <Card className="space-y-1 p-1.5">
                  {list.map((e) => (
                    <div key={e.id} className={cn("rounded-[9px] px-2.5 py-2", kindStyle[e.kind].cls)}>
                      <p className="text-13 font-medium text-ink">{e.title}</p>
                      <p className="k1-num text-12 text-ink-3">
                        {t12(e.start)} – {t12(e.end)} · {kindStyle[e.kind].label}
                      </p>
                    </div>
                  ))}
                </Card>
              </section>
            );
          })}
        </div>
      )}
    </Page>
  );
}

/* ───────────────────────── Everything it does ───────────────────────── */

type Capability = { group: string; items: { icon: typeof Megaphone; title: string; body: string; try: string; href?: string }[] };

const cafeCapabilities: Capability[] = [
  {
    group: "Talks to your customers",
    items: [
      { icon: MessageCircle, title: "Answers every chat", body: "WhatsApp and Instagram, in English, Hindi, Marathi or Hinglish — day and night.", try: "What did customers ask today?", href: "/app/inbox" },
      { icon: PhoneCall, title: "Picks up your calls", body: "Takes bookings and orders on the phone and writes down the rest.", try: "Show me today's calls", href: "/app/calls" },
      { icon: Star, title: "Replies to reviews", body: "Thanks the happy ones; low stars wait for your OK.", try: "Reply to my reviews", href: "/app/reviews" },
    ],
  },
  {
    group: "Brings in business",
    items: [
      { icon: Megaphone, title: "Runs offers", body: "Plans the offer, picks who gets it, writes the message — you approve.", try: "Run a weekend offer", href: "/app/campaigns" },
      { icon: ImageIcon, title: "Makes posts", body: "Photos and captions in your brand, ready to post.", try: "Make a Christmas post", href: "/app/creatives" },
      { icon: Users, title: "Brings regulars back", body: "Win-backs, birthdays and thank-yous on autopilot.", try: "Bring back old customers", href: "/app/automations" },
      { icon: Globe, title: "Keeps your website right", body: "Hours, menu and offers change when you tell it.", try: "Change my hours to 11 pm", href: "/app/website" },
    ],
  },
  {
    group: "Runs the day",
    items: [
      { icon: CalendarDays, title: "Takes bookings", body: "Seats people, avoids clashes, reminds no-shows.", try: "Show me tonight's bookings", href: "/app/bookings" },
      { icon: FileSignature, title: "Quotes catering", body: "Prices from your menu, adds GST, sends a one-tap accept.", try: "Make a catering quote for 60 people", href: "/app/quotes" },
      { icon: Truck, title: "Dispatches deliveries", body: "Assigns riders and keeps customers updated.", try: "Who's out on deliveries?", href: "/app/dispatch" },
      { icon: Boxes, title: "Watches stock", body: "Reorders before you run out — with your OK.", try: "What's running low?", href: "/app/stock" },
    ],
  },
  {
    group: "Handles the money and paperwork",
    items: [
      { icon: Receipt, title: "Sends invoices", body: "GST invoices with a UPI link, and polite reminders.", try: "Who owes me money?", href: "/app/invoices" },
      { icon: Wallet, title: "Files your bills", body: "Send a photo; it reads the bill and keeps the GST credit.", try: "How much did I spend on coffee?", href: "/app/expenses" },
      { icon: BadgeCheck, title: "Keeps you compliant", body: "FSSAI, GST, fire and health cards — before they're due.", try: "What's due this month?", href: "/app/compliance" },
    ],
  },
];

const studioCapabilities: Capability[] = [
  {
    group: "Talks to your clients",
    items: [
      { icon: MessageCircle, title: "Answers every enquiry", body: "WhatsApp and Instagram, in English, Hindi, Marathi or Hinglish — day and night.", try: "Any new messages?", href: "/app/inbox" },
      { icon: PhoneCall, title: "Picks up your calls", body: "Books discovery calls on the phone and writes down the brief.", try: "Any missed calls?", href: "/app/calls" },
      { icon: Star, title: "Replies to reviews", body: "Thanks the happy ones; low stars wait for your OK.", try: "How are my reviews?", href: "/app/reviews" },
    ],
  },
  {
    group: "Brings in projects",
    items: [
      { icon: Megaphone, title: "Runs offers", body: "Plans the offer, picks which leads get it, writes the message — you approve.", try: "Run a New Year offer", href: "/app/campaigns" },
      { icon: ImageIcon, title: "Makes posts", body: "Case studies and launch posts from your own work, ready to post.", try: "Make a post about the Luminae launch", href: "/app/creatives" },
      { icon: Users, title: "Follows up leads", body: "Proposal follow-ups, payment reminders and review asks on autopilot.", try: "Follow up old leads", href: "/app/automations" },
      { icon: Globe, title: "Keeps your website right", body: "Packages, prices and portfolio change when you tell it.", try: "How is my website doing?", href: "/app/website" },
    ],
  },
  {
    group: "Runs the studio",
    items: [
      { icon: CalendarDays, title: "Books meetings", body: "Finds a free slot, sends the Meet link, reminds both sides.", try: "Show today's meetings", href: "/app/bookings" },
      { icon: FileSignature, title: "Writes proposals", body: "Prices from your packages, adds GST, sends a one-tap accept.", try: "Make a proposal for a Premium website", href: "/app/quotes" },
      { icon: Boxes, title: "Tracks every project", body: "Stages, launch dates and who's on what.", try: "Show projects in progress", href: "/app/jobs" },
    ],
  },
  {
    group: "Handles the money and paperwork",
    items: [
      { icon: Receipt, title: "Sends invoices", body: "GST invoices with a UPI link, and polite reminders.", try: "Which invoices are overdue?", href: "/app/invoices" },
      { icon: Wallet, title: "Files your bills", body: "Send a photo; it reads the bill and keeps the GST credit.", try: "Add a bill from Figma, ₹4,100, paid", href: "/app/expenses" },
      { icon: BadgeCheck, title: "Keeps you compliant", body: "GST, TDS, professional tax and domain renewals — before they're due.", try: "Anything due for compliance?", href: "/app/compliance" },
    ],
  },
];

export const capabilities = pick(cafeCapabilities, studioCapabilities);

export function CapabilitiesScreen() {
  const ask = useAsk();
  return (
    <Page>
      <ScreenHeader label="Workspace · everything it does" title="Everything Krasis One does" sub="One chat, a whole team’s worth of work. Tap “Try it” to see each one happen." />
      <div className="space-y-6">
        {capabilities.map((g) => (
          <section key={g.group}>
            <p className="k1-label mb-2 px-1">{g.group}</p>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {g.items.map((c) => {
                const Icon = c.icon;
                return (
                  <Card key={c.title} className="flex flex-col">
                    <span className="grid size-8 place-items-center rounded-[9px] bg-white/[0.06] text-accent-text shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)]">
                      <Icon className="size-4" strokeWidth={1.7} />
                    </span>
                    <p className="mt-3 text-14 font-semibold text-ink">{c.title}</p>
                    <p className="mt-1 flex-1 text-12 leading-relaxed text-ink-2">{c.body}</p>
                    <div className="mt-3 flex items-center gap-1.5">
                      <GlassButton size="sm" variant="secondary" onClick={() => ask(c.try)}>
                        Try it
                      </GlassButton>
                      {c.href && (
                        <Link href={c.href} className="inline-flex h-7 items-center rounded-[9px] px-2.5 text-12 text-ink-3 hover:bg-white/[0.05] hover:text-ink">
                          Open
                        </Link>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        ))}
        <Card className="flex flex-wrap items-center gap-3">
          <ShieldCheck className="size-5 text-success" />
          <p className="min-w-0 flex-1 text-13 text-ink-2">
            <b className="text-ink">It always asks before it spends money or messages a crowd.</b> You set what can skip you in Approvals.
          </p>
          <Link href="/app/approvals" className="text-12 text-accent-text hover:underline">
            Approval rules
          </Link>
        </Card>
      </div>
    </Page>
  );
}

/* ───────────────────────── Help & support ───────────────────────── */

const faqs = [
  { q: "How do I connect WhatsApp?", a: "Settings → Connections → WhatsApp Business. Scan the code with the phone your business uses. Your chats keep working on the phone too." },
  { q: "Will it ever spend money without asking?", a: "No. Offers to more than 20 people, refunds and reorders always wait in Approvals. You choose any exceptions in the rules there." },
  { q: "Can I reply to a customer myself?", a: "Any time. Open the chat in Inbox and tap Take over. Krasis One stays quiet until you hand it back." },
  { q: "Which languages does it speak?", a: "English, Hindi, Marathi and Hinglish — it answers in whatever the customer writes in, including voice notes." },
  { q: "How is “Krasis One made you” worked out?", a: "Measured is money from bookings, orders and invoices that came through its chats, calls and campaigns. Estimated is repeat visits and review effects, and is always labelled." },
  { q: "Can my staff use it?", a: "Yes. Add them in Settings → Team. They can clock in, see bookings and take over chats, but can't approve spending." },
  { q: "Is my customers' data safe?", a: "Data stays in India, is never sold and is never shared with other businesses. Krasis One refuses any request for other customers' details." },
];

const guides = [
  { title: "Your first week with Krasis One", mins: 4 },
  { title: "Setting approval rules", mins: 2 },
  { title: pick("Taking catering orders end to end", "From enquiry to launch, end to end"), mins: 5 },
  { title: "GST invoices and reminders", mins: 3 },
];

export function HelpScreen() {
  const toast = useToast();
  const ask = useAsk();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(0);
  const shown = faqs.map((f, i) => ({ ...f, i })).filter((f) => !q || `${f.q} ${f.a}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Page>
      <ScreenHeader label="Workspace · help" title="How can we help?" sub="Ask Krasis One first — it knows the app. A real person is a tap away." />
      <label className="mb-4 flex h-10 items-center gap-2 rounded-[12px] bg-white/[0.05] px-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] focus-within:shadow-[inset_0_0_0_1px_var(--k1-accent)]">
        <Search className="size-4 text-ink-3" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions" aria-label="Search help" className="h-full min-w-0 flex-1 bg-transparent text-14 text-ink outline-none placeholder:text-ink-3" />
      </label>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card className="p-1.5">
          {shown.length === 0 && (
            <div className="p-6 text-center">
              <p className="text-13 text-ink-2">No answer for “{q}” yet.</p>
              <GlassButton size="sm" variant="secondary" className="mt-3" onClick={() => ask(q)}>
                Ask Krasis One
              </GlassButton>
            </div>
          )}
          {shown.map((f) => (
            <div key={f.i} className="border-b border-white/[0.05] last:border-b-0">
              <button type="button" aria-expanded={open === f.i} onClick={() => setOpen(open === f.i ? null : f.i)} className="flex w-full items-center gap-3 rounded-[9px] px-3 py-3 text-left hover:bg-white/[0.03]">
                <span className="flex-1 text-13 font-medium text-ink">{f.q}</span>
                <ChevronDown className={cn("size-4 text-ink-3 transition-transform", open === f.i && "rotate-180")} />
              </button>
              <AnimatePresence initial={false}>
                {open === f.i && (
                  <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring.snappy} className="overflow-hidden px-3 text-13 leading-relaxed text-ink-2">
                    <span className="block pb-3">{f.a}</span>
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          ))}
        </Card>
        <div className="space-y-3">
          <Card>
            <CardHead title="Talk to a person" meta="Mon–Sat, 9 am – 9 pm IST · usually under 5 minutes" />
            <div className="grid gap-1.5">
              <GlassButton size="sm" variant="primary" leading={<MessageCircle />} onClick={() => toast.show({ title: "Opening WhatsApp support", detail: "Ananya from Krasis will reply shortly", tone: "agent" })}>
                WhatsApp us
              </GlassButton>
              <GlassButton size="sm" variant="secondary" leading={<PhoneCall />} onClick={() => toast.show({ title: "We’ll call you back", detail: "Within 15 minutes, on your business number", tone: "success" })}>
                Request a call back
              </GlassButton>
              <GlassButton size="sm" variant="ghost" leading={<Mail />} onClick={() => toast.show({ title: "Email: help@krasis.in", tone: "info" })}>
                Email
              </GlassButton>
            </div>
          </Card>
          <Card>
            <CardHead title="Short guides" />
            <ul className="-mx-1">
              {guides.map((g) => (
                <li key={g.title}>
                  <button type="button" onClick={() => toast.show({ title: g.title, detail: `${g.mins}-minute guide`, icon: <BookOpen className="size-4" /> })} className="k1-row flex w-full items-center gap-2.5 rounded-[8px] px-1.5 py-2 text-left">
                    <BookOpen className="size-3.5 text-ink-3" />
                    <span className="flex-1 text-13 text-ink">{g.title}</span>
                    <span className="k1-num text-11 text-ink-3">{g.mins} min</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="flex items-center gap-2.5">
            <span className="k1-live-dot" aria-hidden="true" />
            <p className="flex-1 text-12 text-ink-2">All systems working</p>
            <span className="text-11 text-ink-3">WhatsApp · Instagram · Google</span>
          </Card>
        </div>
      </div>
    </Page>
  );
}
