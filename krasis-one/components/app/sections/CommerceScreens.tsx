"use client";

import { Bike, Cake, ChefHat, Check, Gift, HeartHandshake, MessageCircle, PackageCheck, Phone, Sparkles } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { Page, ScreenHeader } from "@/components/app/ui";
import { DataView, KV, StatStrip, StatusTag, type DataSpec, type Tone } from "@/components/app/DataView";
import { time12 } from "@/components/app/ui";
import { useUI } from "@/lib/store/ui";
import { send } from "@/lib/agent-sim/runner";
import { customers, customersOnFile, optedIn, orderTotal, orders, type Customer, type Order, type Segment } from "@/lib/mock/growth";
import { inr, num } from "@/lib/format/money";
import { cn } from "@/lib/cn";
import { pick } from "@/lib/tenant";

export function useAsk() {
  const setTalk = useUI((s) => s.setTalk);
  return (t: string) => {
    setTalk(true);
    void send(t);
  };
}

/* ───────────────────────── Orders ───────────────────────── */

const orderStatus: { value: Order["status"]; label: string; tone: Tone }[] = [
  { value: "new", label: "New", tone: "accent" },
  { value: "preparing", label: "Preparing", tone: "warning" },
  { value: "ready", label: "Ready", tone: "info" },
  { value: "out", label: "Out for delivery", tone: "info" },
  { value: "done", label: "Done", tone: "success" },
];

const channelTone: Record<Order["channel"], string> = {
  Counter: "text-ink-2",
  Zomato: "text-ink-2",
  Swiggy: "text-ink-2",
  WhatsApp: "text-accent-text",
  Website: "text-accent-text",
};

const itemsLine = (x: Order) => x.items.map((i) => (i.qty > 1 ? `${i.qty}× ${i.name}` : i.name)).join(", ");

export function OrdersScreen() {
  const ask = useAsk();
  const spec: DataSpec<Order> = {
    noun: "orders",
    rows: orders,
    id: (r) => r.id,
    title: (r) => `#${r.number} · ${r.customer}`,
    status: (r) => r.status,
    statuses: orderStatus,
    search: (r) => `${r.number} ${r.customer} ${r.channel} ${itemsLine(r)}`,
    columns: [
      { key: "n", label: "Order", width: "84px", render: (r) => <span className="k1-num text-ink-2">#{r.number}</span> },
      {
        key: "c",
        label: "Customer",
        render: (r) => (
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-medium">
              {r.customer}
              {r.late && <span className="rounded-full bg-danger/15 px-1.5 text-[10px] font-semibold tracking-wide text-danger uppercase">Late</span>}
            </p>
            <p className="max-w-[340px] truncate text-12 text-ink-3">{itemsLine(r)}</p>
          </div>
        ),
      },
      { key: "ch", label: "From", hide: "md", render: (r) => <span className={cn("text-12", channelTone[r.channel])}>{r.channel} · {r.kind}</span> },
      { key: "t", label: "Placed", hide: "sm", render: (r) => <span className="k1-num text-12 text-ink-2">{time12(r.placed)}</span> },
      { key: "s", label: "Status", render: (r) => <StatusTag tone={orderStatus.find((s) => s.value === r.status)!.tone}>{orderStatus.find((s) => s.value === r.status)!.label}</StatusTag> },
      { key: "a", label: "Total", align: "right", render: (r) => inr(orderTotal(r)) },
    ],
    board: {
      meta: (r) => itemsLine(r),
      foot: (r) => (
        <span className="flex items-center justify-between">
          <span className="text-ink-3">{r.channel} · {time12(r.placed)}</span>
          <span className="k1-num text-ink">{inr(orderTotal(r))}</span>
        </span>
      ),
      total: (rows) => inr(rows.reduce((t, r) => t + orderTotal(r), 0)),
    },
    detail: (r) => (
      <>
        <ul className="mb-3 divide-y divide-white/[0.06] rounded-[10px] bg-white/[0.03] px-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
          {r.items.map((i) => (
            <li key={i.name} className="flex items-center justify-between gap-3 py-2 text-13">
              <span className="text-ink">
                <span className="k1-num text-ink-3">{i.qty}×</span> {i.name}
              </span>
              <span className="k1-num text-ink-2">{inr(i.qty * i.price)}</span>
            </li>
          ))}
        </ul>
        <KV
          rows={[
            ["Total (incl. 5% GST)", inr(orderTotal(r))],
            ["From", `${r.channel} · ${r.kind}`],
            ["Placed", time12(r.placed)],
            ["Paid", r.channel === "Counter" ? "At the counter" : r.channel === "Zomato" || r.channel === "Swiggy" ? `Via ${r.channel}` : "UPI · paid"],
          ]}
        />
        {r.note && <p className={cn("mt-3 text-12", r.late ? "text-danger" : "text-ink-2")}>{r.note}</p>}
        {r.late && (
          <GlassButton size="sm" variant="ghost" className="mt-2 w-full" leading={<MessageCircle />} onClick={() => ask(`Say sorry to ${r.customer.split(" ")[0]} — the cold brew is 2 minutes away`)}>
            Ask Krasis One to say sorry
          </GlassButton>
        )}
      </>
    ),
    actions: [
      { label: "Accept & start", icon: <ChefHat />, primary: true, when: (r) => r.status === "new", run: (r) => ({ patch: { status: "preparing" }, toast: "Order accepted", detail: `#${r.number} is in the kitchen`, log: `Accepted order #${r.number} from ${r.customer}` }) },
      { label: "Mark ready", icon: <PackageCheck />, primary: true, when: (r) => r.status === "preparing", run: (r) => ({ patch: { status: "ready", late: false }, toast: "Marked ready", detail: r.kind === "Pickup" ? `${r.customer.split(" ")[0]} gets a WhatsApp that it’s ready` : `#${r.number} is waiting for a rider`, log: `Order #${r.number} ready` }) },
      { label: "Hand to rider", icon: <Bike />, primary: true, when: (r) => r.status === "ready" && r.kind === "Delivery", run: (r) => ({ patch: { status: "out" }, toast: "Out for delivery", detail: `#${r.number} · tracking sent to ${r.customer.split(" ")[0]}` }) },
      { label: "Picked up", icon: <Check />, primary: true, when: (r) => r.status === "ready" && r.kind !== "Delivery", run: (r) => ({ patch: { status: "done" }, toast: "Order complete", detail: `#${r.number} · ${inr(orderTotal(r))}` }) },
      { label: "Delivered", icon: <Check />, primary: true, when: (r) => r.status === "out", run: (r) => ({ patch: { status: "done" }, toast: "Delivered", detail: `#${r.number} · ${inr(orderTotal(r))}` }) },
    ],
  };

  return (
    <Page wide>
      <ScreenHeader
        label="Business · orders"
        title="Orders"
        sub="Counter, Zomato, Swiggy, WhatsApp and your website in one queue. Krasis One tells customers when their order is ready."
        actions={
          <GlassButton size="sm" variant="secondary" leading={<Sparkles />} onClick={() => ask("How did last week go?")}>
            How are sales?
          </GlassButton>
        }
      />
      <DataView
        spec={spec}
        defaultView="board"
        onRows={(rows) => {
          const sales = rows.reduce((t, r) => t + orderTotal(r), 0);
          const open = rows.filter((r) => r.status !== "done");
          const late = rows.filter((r) => r.late).length;
          return (
            <StatStrip
              stats={[
                { label: "Orders today", value: String(rows.length), hint: `${rows.filter((r) => r.channel !== "Counter").length} online` },
                { label: "Order sales today", value: inr(sales), hint: `Avg ${inr(sales / rows.length)}` },
                { label: "In progress", value: String(open.length), tone: open.length ? "accent" : undefined, hint: late ? `${late} running late` : "All on time" },
                { label: "Direct (no commission)", value: String(rows.filter((r) => r.channel === "WhatsApp" || r.channel === "Website").length), tone: "success", hint: "WhatsApp + website" },
              ]}
            />
          );
        }}
      />
    </Page>
  );
}

/* ───────────────────────── Customers ───────────────────────── */

const segStatus: { value: Segment; label: string; tone: Tone }[] = [
  { value: "vip", label: "VIP", tone: "accent" },
  { value: "regular", label: pick("Regular", "Client"), tone: "success" },
  { value: "new", label: pick("New", "New lead"), tone: "info" },
  { value: "lapsing", label: pick("Slipping away", "Gone quiet"), tone: "warning" },
];

const lastSeen = (d: number) => (d === 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`);

export function CustomersScreen() {
  const ask = useAsk();
  const spec: DataSpec<Customer> = {
    noun: "customers",
    rows: customers,
    id: (r) => r.id,
    title: (r) => r.name,
    status: (r) => r.segment,
    statuses: segStatus,
    search: (r) => `${r.name} ${r.phone} ${r.favourite}`,
    columns: [
      {
        key: "n",
        label: "Customer",
        render: (r) => (
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.08] text-11 font-semibold text-ink-2">
              {r.name
                .split(" ")
                .map((p) => p[0])
                .join("")}
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium">{r.name}</p>
              <p className="truncate text-12 text-ink-3">Loves {r.favourite}</p>
            </div>
          </div>
        ),
      },
      { key: "s", label: "Group", render: (r) => <StatusTag tone={segStatus.find((s) => s.value === r.segment)!.tone}>{segStatus.find((s) => s.value === r.segment)!.label}</StatusTag> },
      { key: "v", label: pick("Visits", "Projects"), align: "right", hide: "sm", render: (r) => String(r.visits) },
      { key: "l", label: pick("Last visit", "Last contact"), hide: "md", render: (r) => <span className={cn("text-12", r.lastDays >= 30 ? "text-warning" : "text-ink-2")}>{lastSeen(r.lastDays)}</span> },
      { key: "lang", label: "Speaks", hide: "lg", render: (r) => <span className="text-12 text-ink-2">{r.lang}</span> },
      { key: "ltv", label: pick("Spent", "Billed"), align: "right", render: (r) => inr(r.ltv) },
    ],
    detail: (r) => (
      <>
        <KV
          rows={[
            ["Phone", r.phone],
            [pick("Visits", "Projects"), String(r.visits)],
            [pick("Spent with you", "Billed so far"), inr(r.ltv)],
            [pick("Last visit", "Last contact"), lastSeen(r.lastDays)],
            [pick("Favourite", "Interested in"), r.favourite],
            ["Language", r.lang],
            ...(r.birthday ? ([["Birthday", r.birthday]] as [string, string][]) : []),
            ["WhatsApp offers", r.optedIn ? "Opted in" : "Not opted in"],
          ]}
        />
        {r.note && <p className="mt-3 text-12 text-ink-2">{r.note}</p>}
        <GlassButton size="sm" variant="ghost" className="mt-2 w-full" leading={<Sparkles />} onClick={() => ask(`What should I do for ${r.name}?`)}>
          Ask about {r.name.split(" ")[0]}
        </GlassButton>
      </>
    ),
    actions: [
      { label: pick("Send a win-back offer", "Send a follow-up"), icon: <Gift />, primary: true, when: (r) => r.segment === "lapsing" && r.optedIn, run: (r) => ({ patch: { segment: "regular" as Segment }, toast: pick("Win-back sent", "Follow-up sent"), detail: pick(`Free dessert offer to ${r.name.split(" ")[0]} on WhatsApp`, `A fresh call slot to ${r.name} on WhatsApp`), log: pick(`Sent a win-back offer to ${r.name}`, `Followed up with ${r.name}`) }) },
      { label: "Make VIP", icon: <HeartHandshake />, when: (r) => r.segment !== "vip", run: (r) => ({ patch: { segment: "vip" as Segment }, toast: `${r.name.split(" ")[0]} is now a VIP`, detail: pick("Gets first dibs on events and a birthday treat", "Gets priority support and first look at new work") }) },
      { label: "Send a thank-you", icon: <MessageCircle />, when: (r) => r.optedIn && r.segment !== "lapsing", run: (r) => ({ toast: "Thank-you sent", detail: `To ${r.name} on WhatsApp`, log: pick(`Thanked ${r.name} for visiting`, `Thanked ${r.name}`) }) },
      { label: "Plan a birthday treat", icon: <Cake />, when: (r) => !!r.birthday, run: (r) => ({ toast: "Birthday treat set", detail: `${r.name.split(" ")[0]} gets a free slice the week of ${r.birthday}` }) },
      { label: "Ask to opt in", icon: <Phone />, when: (r) => !r.optedIn, run: (r) => ({ patch: { optedIn: true }, toast: "Opt-in request sent", detail: `${r.name.split(" ")[0]} can reply YES to get offers` }) },
    ],
  };

  return (
    <Page wide>
      <ScreenHeader
        label={pick("Business · customers", "Business · clients")}
        title={pick("Customers", "Clients")}
        sub={pick("Everyone who has booked, ordered or messaged — grouped so you know who to thank and who to win back.", "Every client and lead who has called, messaged or signed — grouped so you know who to thank and who to follow up.")}
        actions={
          <GlassButton size="sm" variant="secondary" leading={<Gift />} onClick={() => ask("Bring back old customers")}>
            Win back the quiet ones
          </GlassButton>
        }
      />
      <DataView
        spec={spec}
        onRows={(rows) => (
          <StatStrip
            stats={[
              { label: "On file", value: num(customersOnFile), hint: `${num(optedIn)} get WhatsApp offers` },
              { label: "VIPs", value: String(rows.filter((r) => r.segment === "vip").length), tone: "accent", hint: pick("Top spenders", "Most billed") },
              { label: "New this week", value: pick("38", "11"), tone: "success", hint: pick("From bookings and orders", "Enquiries from chat, calls and the site") },
              { label: pick("Slipping away", "Gone quiet"), value: String(rows.filter((r) => r.segment === "lapsing").length), tone: "warning", hint: pick("30+ days since last visit", "30+ days since last contact") },
            ]}
          />
        )}
      />
    </Page>
  );
}
