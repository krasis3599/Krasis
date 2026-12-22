import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { z } from "zod";
import { audit, brandFeatures, rateLimit, requireFeature, requireOwner, requireUser } from "./auth";
import { check, db } from "./db";
import { env, ready } from "./env";
import { HttpError, json, parseJson, readBody } from "./http";
import { seal, unseal } from "./mailboxes";
import { safeEqual } from "./whatsapp";
import { readOrderMail } from "./order-mail";
import { safeLine } from "./phone";

/**
 * Earnings: orders and payments a brand receives.
 *
 * They come in four ways: order and payment emails (read as mail arrives), the brand's website
 * (sites Krasis builds post each order with a secret token), Shopify and Razorpay (they sign
 * each webhook with a secret the owner pastes in), and orders the owner adds by hand.
 * Only the owner sees money. The same order is counted once (unique source + number).
 */

const uuid = z.uuid();
type Source = "website" | "shopify" | "razorpay" | "email" | "manual";
type Status = "paid" | "pending" | "refunded" | "cancelled";
type HookKind = "website" | "shopify" | "razorpay";

export type OrderIn = {
  businessId: string;
  source: Source;
  channel: string;
  externalId: string;
  amountPaise: number;
  currency?: string;
  status?: Status;
  needsCheck?: boolean;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  summary?: string | null;
  messageId?: string | null;
  placedAt?: Date;
};

const clip = (s: string | null | undefined, n: number) => (s ? safeLine(s, n) || null : null);

/**
 * Save an order, or update its status if the same order (same source and number) is already
 * there. A later event never brings a refunded or cancelled order back to paid.
 */
export async function recordOrder(o: OrderIn): Promise<"added" | "updated" | "same"> {
  const ext = o.externalId.slice(0, 200);
  const existing = check(await db().from("orders").select("id, status").eq("business_id", o.businessId).eq("source", o.source).eq("external_id", ext).maybeSingle(), "order") as { id: string; status: Status } | null;
  const status = o.status ?? "paid";
  if (existing) {
    const final = existing.status === "refunded" || existing.status === "cancelled";
    if (final || existing.status === status) return "same";
    check(await db().from("orders").update({ status, ...(o.amountPaise > 0 ? { amount_paise: o.amountPaise } : {}) }).eq("id", existing.id), "order");
    return "updated";
  }
  const { error } = await db().from("orders").insert({
    business_id: o.businessId,
    source: o.source,
    channel: safeLine(o.channel, 40) || "Order",
    external_id: ext,
    amount_paise: Math.max(0, Math.round(o.amountPaise)),
    currency: /^[A-Z]{3}$/.test(o.currency ?? "") ? o.currency : "INR",
    status,
    needs_check: Boolean(o.needsCheck),
    customer_name: clip(o.customerName, 120),
    customer_email: clip(o.customerEmail, 254),
    customer_phone: clip(o.customerPhone, 24),
    summary: clip(o.summary, 300),
    message_id: o.messageId ?? null,
    placed_at: (o.placedAt && !Number.isNaN(o.placedAt.getTime()) ? o.placedAt : new Date()).toISOString(),
  });
  // Two deliveries of the same order at once: the other one saved it.
  if (error?.code === "23505") return "same";
  if (error) check({ data: null, error }, "order");
  return "added";
}

/* ── Order emails ────────────────────────────────────────────────────────────────── */

/**
 * Called for every email that reaches the brand (built-in address or a linked mailbox).
 * Never throws: an email that can't be read as an order is just mail.
 */
export async function orderFromEmail(m: { businessId: string; from: string; subject: string | null; text: string; messageId: string | null; at?: Date; ownAddresses?: string[] }) {
  try {
    if (!(await brandFeatures(m.businessId)).includes("earnings")) return;
    const o = readOrderMail({ from: m.from, subject: m.subject, text: m.text, brandAddresses: m.ownAddresses });
    if (!o) return;
    // Without an order number the email itself is the order (one email, one order).
    const externalId = o.ref ?? `mail:${m.messageId ?? createHash("sha256").update(`${m.from}|${m.subject}|${m.text.slice(0, 500)}`).digest("hex").slice(0, 32)}`;
    // A refund email changes the order it refunds when we have it.
    await recordOrder({ businessId: m.businessId, source: o.source, channel: o.channel, externalId, amountPaise: o.amountPaise, status: o.status, needsCheck: o.needsCheck, customerName: o.customerName, customerEmail: null, summary: o.summary, messageId: m.messageId, placedAt: m.at });
  } catch (e) {
    console.error("order email failed:", e instanceof Error ? e.message.slice(0, 120) : "unknown");
  }
}

/* ── Webhooks: POST /api/orders/hook?h=<hook id> ──────────────────────────────────── */

type Hook = { id: string; business_id: string; kind: HookKind; token_hash: string | null; sealed_secret: string | null };

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const hmac = (secret: string, raw: string) => createHmac("sha256", secret).update(raw);
const OK = () => new Response("OK", { status: 200 });

const websiteOrder = z.object({
  id: z.union([z.string().min(1).max(120), z.number().int()]).transform(String),
  amount: z.number().nonnegative().max(1e10).optional(),
  amountPaise: z.number().int().nonnegative().max(1e12).optional(),
  currency: z.string().regex(/^[A-Za-z]{3}$/).transform((s) => s.toUpperCase()).optional(),
  status: z.enum(["paid", "pending", "refunded", "cancelled"]).optional(),
  customer: z.object({ name: z.string().max(120).optional(), email: z.string().max(254).optional(), phone: z.string().max(24).optional() }).optional(),
  summary: z.string().max(300).optional(),
  placedAt: z.iso.datetime({ offset: true }).optional(),
}).refine((o) => o.amount !== undefined || o.amountPaise !== undefined, { message: "amount" });

const money = (s: unknown) => {
  const n = typeof s === "number" ? s : Number(String(s ?? "").replace(/,/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
};

async function shopifyOrder(hook: Hook, raw: string, headers: Headers) {
  const topic = (headers.get("x-shopify-topic") ?? "").toLowerCase();
  const p = parseJson(raw) as Record<string, unknown>;
  if (topic === "refunds/create") {
    const orderId = String(p.order_id ?? "");
    if (!orderId) return;
    const row = check(await db().from("orders").select("id, external_id").eq("business_id", hook.business_id).eq("source", "shopify").like("external_id", `%~${orderId}`).maybeSingle(), "order") as { id: string } | null;
    if (row) check(await db().from("orders").update({ status: "refunded" }).eq("id", row.id), "order");
    return;
  }
  if (!["orders/create", "orders/paid", "orders/updated", "orders/cancelled"].includes(topic)) return;
  const id = String(p.id ?? "");
  if (!id) return;
  const name = typeof p.name === "string" ? p.name : `#${p.order_number ?? id}`;
  const fin = String(p.financial_status ?? "");
  const status: Status = topic === "orders/cancelled" || p.cancelled_at ? "cancelled" : fin === "refunded" ? "refunded" : fin === "paid" || fin === "partially_refunded" ? "paid" : "pending";
  const c = (p.customer ?? {}) as Record<string, unknown>;
  const items = Array.isArray(p.line_items) ? (p.line_items as { title?: string; quantity?: number }[]).slice(0, 5).map((i) => `${i.quantity ?? 1}× ${i.title ?? "item"}`).join(", ") : "";
  // "#1042~5524…": the number the owner knows plus Shopify's id, so refunds find it.
  await recordOrder({
    businessId: hook.business_id, source: "shopify", channel: "Shopify", externalId: `${name}~${id}`,
    amountPaise: money(p.current_total_price ?? p.total_price), currency: typeof p.currency === "string" ? p.currency : "INR", status,
    customerName: [c.first_name, c.last_name].filter((x) => typeof x === "string").join(" ") || null,
    customerEmail: typeof p.email === "string" ? p.email : null, customerPhone: typeof p.phone === "string" ? p.phone : null,
    summary: items ? `${name}: ${items}` : name, placedAt: typeof p.created_at === "string" ? new Date(p.created_at) : undefined,
  });
}

async function razorpayEvent(hook: Hook, raw: string) {
  const e = parseJson(raw) as { event?: string; payload?: { payment?: { entity?: Record<string, unknown> }; refund?: { entity?: Record<string, unknown> } } };
  const pay = e.payload?.payment?.entity;
  if (e.event === "payment.captured" && pay && typeof pay.id === "string") {
    const notes = (pay.notes ?? {}) as Record<string, unknown>;
    await recordOrder({
      businessId: hook.business_id, source: "razorpay", channel: "Razorpay", externalId: pay.id,
      amountPaise: Number(pay.amount) || 0, currency: typeof pay.currency === "string" ? pay.currency : "INR", status: "paid",
      customerName: typeof notes.name === "string" ? notes.name : null,
      customerEmail: typeof pay.email === "string" ? pay.email : null, customerPhone: typeof pay.contact === "string" ? pay.contact : null,
      summary: typeof pay.description === "string" ? pay.description : null,
      placedAt: typeof pay.created_at === "number" ? new Date(pay.created_at * 1000) : undefined,
    });
    return;
  }
  const refunded = e.event === "refund.processed" ? e.payload?.refund?.entity?.payment_id : e.event === "payment.refunded" ? pay?.id : null;
  if (typeof refunded === "string") check(await db().from("orders").update({ status: "refunded" }).eq("business_id", hook.business_id).eq("source", "razorpay").eq("external_id", refunded), "order");
}

export async function orderHook(req: Request) {
  const id = uuid.safeParse(new URL(req.url).searchParams.get("h"));
  if (!id.success) throw new HttpError(404, "no_hook", "Unknown link.");
  await rateLimit(`orderhook:${id.data}`, 600, 3600);
  const raw = await readBody(req, 512 * 1024);
  const hook = check(await db().from("order_hooks").select("id, business_id, kind, token_hash, sealed_secret").eq("id", id.data).maybeSingle(), "hook") as Hook | null;
  if (!hook) throw new HttpError(404, "no_hook", "Unknown link.");

  if (hook.kind === "website") {
    const token = /^Bearer ([A-Za-z0-9_-]{20,200})$/.exec(req.headers.get("authorization") ?? "")?.[1];
    if (!token || !safeEqual(sha256(token), hook.token_hash ?? "")) throw new HttpError(401, "bad_token", "That token isn't right.");
  } else {
    const secret = unseal<{ s: string }>(hook.sealed_secret ?? "", `orderhook:${hook.id}`).s;
    const ok = hook.kind === "shopify"
      ? safeEqual(hmac(secret, raw).digest("base64"), req.headers.get("x-shopify-hmac-sha256") ?? "")
      : safeEqual(hmac(secret, raw).digest("hex"), req.headers.get("x-razorpay-signature") ?? "");
    if (!ok) throw new HttpError(401, "bad_signature", "Signature doesn't match.");
  }
  if (!(await brandFeatures(hook.business_id)).includes("earnings")) return OK();
  await db().from("order_hooks").update({ last_used_at: new Date().toISOString() }).eq("id", hook.id);

  if (hook.kind === "website") {
    const o = websiteOrder.parse(parseJson(raw));
    const result = await recordOrder({
      businessId: hook.business_id, source: "website", channel: "Website", externalId: o.id,
      amountPaise: o.amountPaise ?? Math.round((o.amount ?? 0) * 100), currency: o.currency, status: o.status ?? "paid",
      customerName: o.customer?.name, customerEmail: o.customer?.email, customerPhone: o.customer?.phone, summary: o.summary,
      placedAt: o.placedAt ? new Date(o.placedAt) : undefined,
    });
    return json(req, { ok: true, result });
  }
  if (hook.kind === "shopify") await shopifyOrder(hook, raw, req.headers);
  else await razorpayEvent(hook, raw);
  return OK();
}

/* ── Owner: GET /api/orders?businessId=… (the dashboard) ─────────────────────────── */

type Row = { id: string; source: Source; channel: string; external_id: string; amount_paise: number; currency: string; status: Status; needs_check: boolean; customer_name: string | null; summary: string | null; placed_at: string };
const ROW = "id, source, channel, external_id, amount_paise, currency, status, needs_check, customer_name, summary, placed_at";

/** India time: the owner's "today" starts at midnight IST. */
const IST = 330 * 60_000;
const dayKey = (d: Date) => new Date(d.getTime() + IST).toISOString().slice(0, 10);

async function ownerWithEarnings(req: Request, businessId: string) {
  const user = await requireUser(req);
  const m = await requireOwner(user.id, businessId);
  requireFeature(m, "earnings");
  return user;
}

const hookUrl = (req: Request, id: string) => `${env().APP_URL ?? new URL(req.url).origin}/api/orders/hook?h=${id}`;

/** Summaries of what counts: paid orders the owner doesn't need to check. */
export function summarize(rows: Pick<Row, "amount_paise" | "status" | "needs_check" | "placed_at" | "channel">[], now = new Date()) {
  const counted = rows.filter((r) => r.status === "paid" && !r.needs_check);
  const today = dayKey(now);
  const days: { day: string; paise: number; orders: number }[] = [];
  for (let i = 29; i >= 0; i--) days.push({ day: dayKey(new Date(now.getTime() - i * 86_400_000)), paise: 0, orders: 0 });
  const byDay = new Map(days.map((d) => [d.day, d]));
  const channels = new Map<string, { paise: number; orders: number }>();
  for (const r of counted) {
    const d = byDay.get(dayKey(new Date(r.placed_at)));
    if (d) { d.paise += r.amount_paise; d.orders++; }
    if (d) { const c = channels.get(r.channel) ?? { paise: 0, orders: 0 }; c.paise += r.amount_paise; c.orders++; channels.set(r.channel, c); }
  }
  const sum = (n: number) => days.slice(30 - n).reduce((a, d) => ({ paise: a.paise + d.paise, orders: a.orders + d.orders }), { paise: 0, orders: 0 });
  const prev7 = counted.filter((r) => { const t = now.getTime() - new Date(r.placed_at).getTime(); return t >= 7 * 86_400_000 && t < 14 * 86_400_000; }).reduce((a, r) => a + r.amount_paise, 0);
  return {
    today: byDay.get(today) ?? { day: today, paise: 0, orders: 0 },
    week: { ...sum(7), previousPaise: prev7 },
    month: sum(30),
    days,
    channels: [...channels.entries()].map(([channel, v]) => ({ channel, ...v })).sort((a, b) => b.paise - a.paise),
  };
}

export async function orderList(req: Request) {
  const businessId = uuid.parse(new URL(req.url).searchParams.get("businessId"));
  await ownerWithEarnings(req, businessId);
  const since = new Date(Date.now() - 31 * 86_400_000).toISOString();
  const rows = check(await db().from("orders").select(ROW).eq("business_id", businessId).gte("placed_at", since).order("placed_at", { ascending: false }).limit(5000), "orders") as Row[];
  const toCheck = check(await db().from("orders").select(ROW).eq("business_id", businessId).eq("needs_check", true).neq("status", "cancelled").order("placed_at", { ascending: false }).limit(50), "orders") as Row[];
  const hooks = check(await db().from("order_hooks").select("id, kind, last_used_at, created_at").eq("business_id", businessId), "hooks") as { id: string; kind: HookKind; last_used_at: string | null; created_at: string }[];
  const view = (r: Row) => ({ id: r.id, source: r.source, channel: r.channel, ref: r.source === "shopify" ? r.external_id.split("~")[0] : r.external_id.startsWith("mail:") || r.external_id.startsWith("man:") ? null : r.external_id, amountPaise: r.amount_paise, currency: r.currency, status: r.status, needsCheck: r.needs_check, customer: r.customer_name, summary: r.summary, placedAt: r.placed_at });
  return json(req, {
    summary: summarize(rows),
    recent: rows.filter((r) => !r.needs_check).slice(0, 40).map(view),
    toCheck: toCheck.map(view),
    hooks: hooks.map((h) => ({ kind: h.kind, url: hookUrl(req, h.id), lastUsedAt: h.last_used_at, since: h.created_at })),
    canStoreSecrets: ready.mailboxes(),
  });
}

/* ── Owner: POST /api/orders/add (an order taken by hand) ─────────────────────────── */

const addBody = z.object({
  businessId: uuid,
  amount: z.number().positive().max(1e9),
  channel: z.string().trim().min(1).max(40).optional(),
  customer: z.string().trim().max(120).optional(),
  summary: z.string().trim().max(300).optional(),
  placedAt: z.iso.datetime({ offset: true }).optional(),
});

export async function orderAdd(req: Request) {
  const b = addBody.parse(parseJson(await readBody(req, 4096)));
  const user = await ownerWithEarnings(req, b.businessId);
  await rateLimit(`orderadd:${user.id}`, 120, 3600);
  const placed = b.placedAt ? new Date(b.placedAt) : new Date();
  if (placed.getTime() > Date.now() + 86_400_000) throw new HttpError(422, "future", "That date is in the future.");
  await recordOrder({ businessId: b.businessId, source: "manual", channel: b.channel ?? "In person", externalId: `man:${randomBytes(9).toString("base64url")}`, amountPaise: Math.round(b.amount * 100), customerName: b.customer, summary: b.summary, placedAt: placed });
  await audit(b.businessId, user.id, "order_added", { amount: b.amount });
  return json(req, { ok: true }, 201);
}

/* ── Owner: POST /api/orders/update (confirm / not an order / refunded / remove) ──── */

const updateBody = z.object({ businessId: uuid, id: uuid, action: z.enum(["confirm", "dismiss", "refunded", "remove"]) });

export async function orderUpdate(req: Request) {
  const b = updateBody.parse(parseJson(await readBody(req, 1024)));
  const user = await ownerWithEarnings(req, b.businessId);
  const row = check(await db().from("orders").select("id, source").eq("business_id", b.businessId).eq("id", b.id).maybeSingle(), "order") as { id: string; source: Source } | null;
  if (!row) throw new HttpError(404, "no_order", "That order isn't there any more.");
  if (b.action === "confirm") check(await db().from("orders").update({ needs_check: false }).eq("id", row.id), "order");
  // "Not an order" keeps the row (cancelled) so the same email isn't counted again on the next read.
  else if (b.action === "dismiss") check(await db().from("orders").update({ needs_check: false, status: "cancelled" }).eq("id", row.id), "order");
  else if (b.action === "refunded") check(await db().from("orders").update({ status: "refunded" }).eq("id", row.id), "order");
  else {
    if (row.source !== "manual") throw new HttpError(409, "not_manual", "Only orders you added can be removed. Mark it refunded or not an order.");
    check(await db().from("orders").delete().eq("id", row.id), "order");
  }
  await audit(b.businessId, user.id, `order_${b.action}`, { order: row.id });
  return json(req, { ok: true });
}

/* ── Owner: POST /api/orders/hooks (connect the website, Shopify or Razorpay) ──────── */

const hookBody = z.discriminatedUnion("action", [
  z.object({ businessId: uuid, action: z.literal("website") }),
  z.object({ businessId: uuid, action: z.enum(["shopify", "razorpay"]), secret: z.string().trim().min(8).max(300) }),
  z.object({ businessId: uuid, action: z.literal("remove"), kind: z.enum(["website", "shopify", "razorpay"]) }),
]);

export async function orderHooks(req: Request) {
  const b = hookBody.parse(parseJson(await readBody(req, 2048)));
  const user = await ownerWithEarnings(req, b.businessId);
  await rateLimit(`orderhooks:${user.id}`, 30, 3600);
  if (b.action === "remove") {
    check(await db().from("order_hooks").delete().eq("business_id", b.businessId).eq("kind", b.kind), "hook");
    await audit(b.businessId, user.id, "order_hook_removed", { kind: b.kind });
    return json(req, { ok: true });
  }
  // A new link each time: the old one stops working.
  check(await db().from("order_hooks").delete().eq("business_id", b.businessId).eq("kind", b.action), "hook");
  const id = crypto.randomUUID();
  let token: string | null = null;
  if (b.action === "website") {
    token = `k1o_${randomBytes(24).toString("base64url")}`;
    check(await db().from("order_hooks").insert({ id, business_id: b.businessId, kind: "website", token_hash: sha256(token) }), "hook");
  } else {
    if (!ready.mailboxes()) throw new HttpError(503, "not_ready", "The server can't keep secrets yet. Ask Krasis.");
    check(await db().from("order_hooks").insert({ id, business_id: b.businessId, kind: b.action, sealed_secret: seal({ s: b.secret }, `orderhook:${id}`) }), "hook");
  }
  await audit(b.businessId, user.id, "order_hook_set", { kind: b.action });
  // The website token is shown once and never stored in a form that can be read back.
  return json(req, { ok: true, url: hookUrl(req, id), token }, 201);
}
