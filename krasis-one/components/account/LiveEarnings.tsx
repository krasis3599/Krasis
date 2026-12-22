"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Check, Copy, Globe, Mail, Plus, RotateCcw, ShoppingBag, Trash2, Wallet, X } from "lucide-react";
import { Card, CardHead, Page, Reveal, ScreenHeader } from "@/components/app/ui";
import { BarChart, LineChart } from "@/components/glass/Charts";
import { GlassButton } from "@/components/glass/GlassButton";
import { Segmented } from "@/components/glass/Segmented";
import { Sheet } from "@/components/glass/Sheet";
import { TextField } from "@/components/glass/Field";
import { Delta } from "@/components/glass/StatCard";
import { useToast } from "@/components/glass/Toast";
import { api } from "@/lib/live/client";
import { inr } from "@/lib/format/money";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";

type Day = { day: string; paise: number; orders: number };
export type Order = { id: string; source: "website" | "shopify" | "razorpay" | "email" | "manual"; channel: string; ref: string | null; amountPaise: number; currency: string; status: "paid" | "pending" | "refunded" | "cancelled"; needsCheck: boolean; customer: string | null; summary: string | null; placedAt: string };
type HookKind = "website" | "shopify" | "razorpay";
export type Earnings = {
  summary: { today: Day; week: { paise: number; orders: number; previousPaise: number }; month: { paise: number; orders: number }; days: Day[]; channels: { channel: string; paise: number; orders: number }[] };
  recent: Order[];
  toCheck: Order[];
  hooks: { kind: HookKind; url: string; lastUsedAt: string | null; since: string }[];
  canStoreSecrets: boolean;
};

const rupees = (paise: number) => inr(Math.round(paise / 100));
const dayName = (d: string) => new Date(`${d}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" });
const dayShort = (d: string) => new Date(`${d}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** The brand's earnings, from the server (owner only). Reload after any change. */
export function useEarnings(businessId: string | null) {
  const [data, setData] = useState<Earnings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!businessId) return;
    try {
      setData(await api<Earnings>(`/api/orders?businessId=${businessId}`));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load earnings.");
    }
  }, [businessId]);
  useEffect(() => {
    // Loads from the server; the state is set when the answer comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const t = setInterval(() => void load(), 60_000);
    return () => clearInterval(t);
  }, [load]);
  return { data, error, reload: load };
}

/** Compact card on Home. */
export function EarningsCard({ businessId }: { businessId: string }) {
  const { data } = useEarnings(businessId);
  const s = data?.summary;
  const last7 = s?.days.slice(-7) ?? [];
  return (
    <Card>
      <CardHead title="Earnings" meta="Paid orders from your website, Shopify, Razorpay and order emails" action={<Link href="/app/revenue" className="flex items-center gap-1 text-12 text-accent-text hover:underline">Open <ArrowRight className="size-3" /></Link>} />
      {!s ? (
        <p className="py-4 text-center text-12 text-ink-3">Loading…</p>
      ) : (
        <div className="grid items-end gap-4 sm:grid-cols-[auto_1fr]">
          <div>
            <p className="k1-label">Last 7 days</p>
            <p className="k1-num mt-1 text-[30px] leading-none font-semibold text-ink">{rupees(s.week.paise)}</p>
            <p className="mt-1.5 text-12 text-ink-2">
              Today <b className="k1-num font-medium text-ink">{rupees(s.today.paise)}</b> · {s.week.orders} {s.week.orders === 1 ? "order" : "orders"}
            </p>
            {s.week.previousPaise > 0 && <Delta value={(s.week.paise - s.week.previousPaise) / s.week.previousPaise} suffix="vs the 7 days before" />}
          </div>
          {s.week.paise > 0 ? (
            <BarChart data={last7.map((d) => ({ label: dayName(d.day), value: d.paise / 100 }))} format={inr} label="Earnings by day, last 7 days" height={84} />
          ) : (
            <p className="text-12 text-ink-3 sm:text-right">No paid orders in the last 7 days. Connect your website or shop on the Earnings page.</p>
          )}
        </div>
      )}
    </Card>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return (
    <div className="k1-surface min-w-0 p-3 sm:p-4">
      <p className="k1-label truncate">{label}</p>
      <p className="k1-num mt-2 truncate text-[17px] leading-none font-semibold text-ink sm:text-[28px]">{value}</p>
      {sub && <div className="mt-1.5 text-11 text-ink-2 sm:text-12">{sub}</div>}
    </div>
  );
}

const sourceIcon = (s: Order["source"]) => (s === "email" ? <Mail className="size-3.5" /> : s === "website" ? <Globe className="size-3.5" /> : s === "manual" ? <Wallet className="size-3.5" /> : <ShoppingBag className="size-3.5" />);

function OrderRow({ o, actions }: { o: Order; actions?: React.ReactNode }) {
  const off = o.status === "refunded" || o.status === "cancelled";
  return (
    <li className="flex items-center gap-2.5 border-b border-white/[0.06] py-2 last:border-0">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/[0.07] text-ink-2">
        {sourceIcon(o.source)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-13 text-ink">
          {o.channel}
          {o.ref && <span className="text-ink-3"> · {o.ref}</span>}
          {o.customer && <span className="text-ink-2"> · {o.customer}</span>}
        </span>
        <span className="block truncate text-12 text-ink-3">
          {when(o.placedAt)}
          {o.summary && ` · ${o.summary}`}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className={cn("k1-num block text-13", off ? "text-ink-3 line-through" : "text-ink")}>{rupees(o.amountPaise)}</span>
        {o.status !== "paid" && <span className={cn("block text-11", o.status === "pending" ? "text-accent-text" : "text-ink-3")}>{o.status}</span>}
      </span>
      {actions}
    </li>
  );
}

function AddSale({ open, onOpenChange, businessId, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; businessId: string; onDone: () => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [where, setWhere] = useState<"Counter" | "Phone" | "WhatsApp" | "Other">("Counter");
  const [customer, setCustomer] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const value = Number(amount.replace(/[,₹\s]/g, ""));
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/api/orders/add", { businessId, amount: value, channel: where, customer: customer.trim() || undefined, summary: note.trim() || undefined });
      toast.show({ title: `${inr(value)} added`, tone: "success" });
      setAmount("");
      setCustomer("");
      setNote("");
      onOpenChange(false);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't add it.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Add a sale" description="For orders that don't come through your website, shop or email: counter sales, phone orders, cash.">
      <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), void save())}>
        <TextField label="Amount (₹)" inputMode="decimal" required autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1,250" />
        <div>
          <p className="k1-label mb-1.5">Where</p>
          <Segmented ariaLabel="Where the sale came from" value={where} onChange={setWhere} options={[{ value: "Counter", label: "Counter" }, { value: "Phone", label: "Phone" }, { value: "WhatsApp", label: "WhatsApp" }, { value: "Other", label: "Other" }]} />
        </div>
        <TextField label="Customer (optional)" value={customer} onChange={(e) => setCustomer(e.target.value)} maxLength={120} />
        <TextField label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="2 cakes for Saturday" />
        {error && (
          <p role="alert" className="flex gap-2 text-12 text-danger">
            <AlertTriangle className="mt-px size-3.5 shrink-0" /> {error}
          </p>
        )}
        <GlassButton type="submit" variant="primary" size="lg" wide className="w-full" loading={busy} disabled={!(value > 0)}>
          Add sale
        </GlassButton>
      </form>
    </Sheet>
  );
}

function CopyLine({ label, value }: { label: string; value: string }) {
  const toast = useToast();
  return (
    <div>
      <p className="k1-label mb-1">{label}</p>
      <div className="flex items-center gap-2 rounded-[10px] bg-white/[0.05] px-3 py-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)]">
        <code className="min-w-0 flex-1 truncate text-12 text-ink">{value}</code>
        <button type="button" aria-label={`Copy ${label}`} className="text-ink-2 hover:text-ink" onClick={() => void navigator.clipboard.writeText(value).then(() => toast.show({ title: "Copied", tone: "success" }))}>
          <Copy className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

const HOW: Record<HookKind, { title: string; steps: string[] }> = {
  website: {
    title: "Your website",
    steps: [
      "For websites Krasis builds. Send this link and key to Krasis (or your developer) and every paid order on your site shows up here.",
      "The site sends each order from its server: POST to the link with the header Authorization: Bearer <key> and a JSON body like {\"id\": \"A-102\", \"amount\": 1250, \"customer\": {\"name\": \"Riya\"}}.",
    ],
  },
  shopify: {
    title: "Shopify",
    steps: [
      "In Shopify: Settings → Notifications → Webhooks. Copy the signing secret shown there (\"Your webhooks will be signed with…\") and paste it below.",
      "Then create a webhook for each of: Order creation, Order payment, Order cancellation and Refund create. Format JSON, and paste the link we give you as the URL.",
    ],
  },
  razorpay: {
    title: "Razorpay",
    steps: [
      "In Razorpay: Account & Settings → Webhooks → Add new webhook. Choose a secret (or use the one we make for you) and paste it below too.",
      "Paste the link we give you as the Webhook URL, tick payment.captured and refund.processed, and save.",
    ],
  },
};

function ConnectSheet({ kind, onClose, businessId, connected, onDone }: { kind: HookKind | null; onClose: () => void; businessId: string; connected: boolean; onDone: () => void }) {
  const toast = useToast();
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string; token: string | null } | null>(null);
  const reset = () => (setSecret(""), setError(null), setResult(null));
  const connect = async () => {
    if (!kind) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ url: string; token: string | null }>("/api/orders/hooks", kind === "website" ? { businessId, action: "website" } : { businessId, action: kind, secret: secret.trim() });
      setResult(r);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't connect it.");
    } finally {
      setBusy(false);
    }
  };
  const disconnect = async () => {
    if (!kind) return;
    setBusy(true);
    try {
      await api("/api/orders/hooks", { businessId, action: "remove", kind });
      toast.show({ title: `${HOW[kind].title} disconnected`, detail: "Its link stops working at once.", tone: "success" });
      onDone();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't disconnect it.");
    } finally {
      setBusy(false);
    }
  };
  const make = () => {
    const b = new Uint8Array(24);
    crypto.getRandomValues(b);
    setSecret(Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""));
  };
  const how = kind ? HOW[kind] : null;
  return (
    <Sheet open={kind !== null} onOpenChange={(o) => !o && (onClose(), setTimeout(reset, 300))} title={how ? `Connect ${how.title}` : ""} description="Orders it sends are checked with a secret, so nobody else can add to your earnings.">
      {how && kind && (
        <div className="space-y-4">
          <ol className="list-decimal space-y-2 pl-4 text-13 text-ink-2">
            {how.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          {result ? (
            <div className="space-y-3">
              <CopyLine label="Link" value={result.url} />
              {result.token && <CopyLine label="Key (shown once)" value={result.token} />}
              {kind === "razorpay" && <CopyLine label="Secret (paste the same in Razorpay)" value={secret.trim()} />}
              <p className="flex gap-2 text-12 text-ink-3">
                <Check className="mt-px size-3.5 shrink-0 text-success" /> Connected. {result.token ? "Copy the key now: for safety we can't show it again." : "New orders will show up here as they come in."}
              </p>
            </div>
          ) : (
            <form className="space-y-3" onSubmit={(e) => (e.preventDefault(), void connect())}>
              {kind !== "website" && (
                <div className="flex items-end gap-2">
                  <TextField className="flex-1" label={kind === "shopify" ? "Shopify signing secret" : "Webhook secret"} type="password" autoComplete="off" required value={secret} onChange={(e) => setSecret(e.target.value)} />
                  {kind === "razorpay" && (
                    <GlassButton type="button" variant="ghost" size="md" onClick={make}>
                      Make one
                    </GlassButton>
                  )}
                </div>
              )}
              {connected && <p className="text-12 text-ink-3">Already connected. Connecting again makes a new link and the old one stops working.</p>}
              {error && (
                <p role="alert" className="flex gap-2 text-12 text-danger">
                  <AlertTriangle className="mt-px size-3.5 shrink-0" /> {error}
                </p>
              )}
              <GlassButton type="submit" variant="primary" size="lg" wide className="w-full" loading={busy} disabled={kind !== "website" && secret.trim().length < 8}>
                {kind === "website" ? "Make a link and key" : "Connect"}
              </GlassButton>
              {connected && (
                <GlassButton type="button" variant="ghost" size="md" wide className="w-full" leading={<X />} onClick={() => void disconnect()} disabled={busy}>
                  Disconnect {how.title}
                </GlassButton>
              )}
            </form>
          )}
        </div>
      )}
    </Sheet>
  );
}

export function LiveEarnings({ biz }: { biz: { id: string; name: string } }) {
  const toast = useToast();
  const { data, error, reload } = useEarnings(biz.id);
  const [range, setRange] = useState<"30d" | "7d">("30d");
  const [adding, setAdding] = useState(false);
  const [connect, setConnect] = useState<HookKind | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const act = async (o: Order, action: "confirm" | "dismiss" | "refunded" | "remove") => {
    setBusy(o.id + action);
    try {
      await api("/api/orders/update", { businessId: biz.id, id: o.id, action });
      toast.show({ title: action === "confirm" ? "Counted" : action === "dismiss" ? "Left out" : action === "refunded" ? "Marked refunded" : "Removed", tone: "success" });
      await reload();
    } catch (e) {
      toast.show({ title: "Couldn't change it", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    } finally {
      setBusy(null);
    }
  };

  const s = data?.summary;
  const hook = (k: HookKind) => data?.hooks.find((h) => h.kind === k);

  return (
    <Page>
      <ScreenHeader
        label="Earnings"
        title={s ? rupees(s.month.paise) : "Earnings"}
        sub={`Paid orders at ${biz.name} in the last 30 days, from your website, Shopify, Razorpay, order emails and sales you add.`}
        actions={
          <GlassButton variant="primary" size="md" leading={<Plus />} onClick={() => setAdding(true)}>
            Add a sale
          </GlassButton>
        }
      />

      {error && !data && (
        <Card>
          <p className="flex items-center gap-2 text-13 text-danger">
            <AlertTriangle className="size-4" /> {error}
          </p>
        </Card>
      )}
      {!data && !error && <p className="py-10 text-center text-12 text-ink-3">Loading…</p>}

      {s && data && (
        <>
          <Reveal i={0} className="grid grid-cols-3 gap-2 sm:gap-3">
            <Tile label="Today" value={rupees(s.today.paise)} sub={`${s.today.orders} ${s.today.orders === 1 ? "order" : "orders"}`} />
            <Tile label="Last 7 days" value={rupees(s.week.paise)} sub={s.week.previousPaise > 0 ? <><span className="sm:hidden"><Delta value={(s.week.paise - s.week.previousPaise) / s.week.previousPaise} suffix="" /></span><span className="max-sm:hidden"><Delta value={(s.week.paise - s.week.previousPaise) / s.week.previousPaise} suffix="vs the 7 days before" /></span></> : `${s.week.orders} ${s.week.orders === 1 ? "order" : "orders"}`} />
            <Tile label="Last 30 days" value={rupees(s.month.paise)} sub={`${s.month.orders} ${s.month.orders === 1 ? "order" : "orders"}${s.month.orders ? ` · average ${rupees(s.month.paise / s.month.orders)}` : ""}`} />
          </Reveal>

          <AnimatePresence initial={false}>
            {data.toCheck.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={spring.soft} className="mt-3">
                <Card>
                  <CardHead title={`Check ${data.toCheck.length === 1 ? "this email" : `these ${data.toCheck.length} emails`}`} meta="They look like orders or payments, but from a sender we don't know. They count once you say so." />
                  <ul>
                    {data.toCheck.map((o) => (
                      <OrderRow
                        key={o.id}
                        o={o}
                        actions={
                          <span className="flex shrink-0 gap-1">
                            <GlassButton size="sm" variant="secondary" leading={<Check />} loading={busy === o.id + "confirm"} onClick={() => void act(o, "confirm")}>
                              Count it
                            </GlassButton>
                            <GlassButton size="sm" variant="ghost" aria-label="Not an order" loading={busy === o.id + "dismiss"} onClick={() => void act(o, "dismiss")}>
                              Not an order
                            </GlassButton>
                          </span>
                        }
                      />
                    ))}
                  </ul>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <Reveal i={1}>
              <Card className="h-full">
                <CardHead title="By day" action={<Segmented size="sm" ariaLabel="Range" value={range} onChange={setRange} options={[{ value: "30d", label: "30D" }, { value: "7d", label: "7D" }]} />} />
                {s.month.paise === 0 ? (
                  <p className="py-10 text-center text-13 text-ink-2">No paid orders yet. Connect where your orders come from, below, or add a sale.</p>
                ) : range === "30d" ? (
                  <LineChart data={s.days.map((d) => d.paise / 100)} labels={s.days.map((d) => dayShort(d.day))} format={(v) => inr(Math.round(v))} label="Earnings by day, last 30 days" height={150} />
                ) : (
                  <BarChart data={s.days.slice(-7).map((d) => ({ label: dayName(d.day), value: d.paise / 100, tip: `${d.orders} ${d.orders === 1 ? "order" : "orders"}` }))} format={inr} label="Earnings by day, last 7 days" height={150} />
                )}
              </Card>
            </Reveal>
            <Reveal i={2}>
              <Card className="h-full">
                <CardHead title="Where it came from" meta="Last 30 days" />
                {s.channels.length === 0 ? (
                  <p className="text-13 text-ink-2">Nothing yet.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {s.channels.map((c) => (
                      <li key={c.channel}>
                        <div className="flex items-baseline justify-between gap-3 text-13">
                          <span className="text-ink">{c.channel}</span>
                          <span className="k1-num text-ink">{rupees(c.paise)}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                          <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(2, (c.paise / s.month.paise) * 100)}%` }} />
                        </div>
                        <p className="mt-0.5 text-11 text-ink-3">{c.orders} {c.orders === 1 ? "order" : "orders"}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </Reveal>
          </div>

          <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <Reveal i={3}>
              <Card className="h-full">
                <CardHead title="Latest orders" meta={data.recent.length ? `Last ${data.recent.length}` : undefined} />
                {data.recent.length === 0 ? (
                  <p className="py-6 text-center text-13 text-ink-2">Orders show up here as they come in.</p>
                ) : (
                  <ul>
                    {data.recent.map((o) => (
                      <OrderRow
                        key={o.id}
                        o={o}
                        actions={
                          o.source === "manual" ? (
                            <button type="button" aria-label="Remove this sale" className="grid size-7 shrink-0 place-items-center rounded-[8px] text-ink-3 hover:bg-white/[0.06] hover:text-ink" disabled={busy !== null} onClick={() => void act(o, "remove")}>
                              <Trash2 className="size-3.5" />
                            </button>
                          ) : o.status === "paid" ? (
                            <button type="button" aria-label="Mark refunded" title="Mark refunded" className="grid size-7 shrink-0 place-items-center rounded-[8px] text-ink-3 hover:bg-white/[0.06] hover:text-ink" disabled={busy !== null} onClick={() => void act(o, "refunded")}>
                              <RotateCcw className="size-3.5" />
                            </button>
                          ) : (
                            <span className="size-7 shrink-0" />
                          )
                        }
                      />
                    ))}
                  </ul>
                )}
              </Card>
            </Reveal>
            <Reveal i={4}>
              <Card className="h-full">
                <CardHead title="Where orders come from" meta="Connected sources send each order here as it happens" />
                <ul className="space-y-1">
                  {(["website", "shopify", "razorpay"] as const).map((k) => {
                    const h = hook(k);
                    const needsSecret = k !== "website" && !data.canStoreSecrets;
                    return (
                      <li key={k}>
                        <button
                          type="button"
                          disabled={needsSecret}
                          onClick={() => setConnect(k)}
                          className="flex w-full items-center gap-2.5 rounded-[9px] px-1.5 py-2 text-left hover:bg-white/[0.04] disabled:opacity-50"
                        >
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/[0.07] text-ink-2">{k === "website" ? <Globe className="size-3.5" /> : <ShoppingBag className="size-3.5" />}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-13 text-ink">{HOW[k].title}</span>
                            <span className="block truncate text-12 text-ink-3">{h ? (h.lastUsedAt ? `Connected · last order ${when(h.lastUsedAt)}` : "Connected · waiting for the first order") : needsSecret ? "Ask Krasis to switch this on" : "Not connected"}</span>
                          </span>
                          {h ? <Check className="size-4 text-success" /> : <span className="text-12 text-accent-text">Connect</span>}
                        </button>
                      </li>
                    );
                  })}
                  <li className="flex items-start gap-2.5 px-1.5 py-2">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/[0.07] text-ink-2">
                      <Mail className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1 text-12 text-ink-2">
                      <span className="block text-13 text-ink">Order emails</span>
                      Always on. Receipts from Razorpay, PhonePe, Paytm and others, new-order emails from Shopify, Wix and Dukaan, and Swiggy and Zomato orders count as they reach your Krasis address or a{" "}
                      <Link href="/app/settings#mailboxes" className="text-accent-text hover:underline">
                        linked mailbox
                      </Link>
                      .
                    </span>
                  </li>
                </ul>
              </Card>
            </Reveal>
          </div>
        </>
      )}

      <AddSale open={adding} onOpenChange={setAdding} businessId={biz.id} onDone={() => void reload()} />
      <ConnectSheet kind={connect} onClose={() => setConnect(null)} businessId={biz.id} connected={Boolean(connect && hook(connect))} onDone={() => void reload()} />
    </Page>
  );
}
