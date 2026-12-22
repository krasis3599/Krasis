import "server-only";
import { z } from "zod";
import { audit, membership, rateLimit, requireUser } from "./auth";
import { requireAdmin } from "./admin";
import { check, db } from "./db";
import { env, ready } from "./env";
import { sendEmail } from "./email";
import { HttpError, json, parseJson, readBody } from "./http";
import { safeLine } from "./phone";
import { pushTo } from "./push";

/**
 * Support tickets. A signed-in member of a brand raises one from the app's Support tab;
 * a Krasis admin accepts it in the admin panel and the two write back and forth until one
 * of them closes it. Owners see every ticket of their brand; staff see the ones they raised.
 * Every read and write goes through here: the tables have no browser access at all.
 */

export const SUPPORT_EMAIL = "contact@krasis.in";
const MAX_OPEN_PER_BRAND = 20;

const uuid = z.uuid();
const subject = z.string().trim().min(1, "Add a short subject.").max(120);
const body = z.string().trim().min(1, "Write a message first.").max(4000);

type Ticket = {
  id: string;
  business_id: string;
  opened_by: string | null;
  subject: string;
  status: "open" | "accepted" | "closed";
  accepted_by: string | null;
  accepted_at: string | null;
  closed_at: string | null;
  last_from: "customer" | "krasis";
  last_message_at: string;
  customer_seen_at: string | null;
  created_at: string;
};
type Message = { id: string; author_id: string | null; from_krasis: boolean; body: string; created_at: string };

const TICKET_COLS = "id, business_id, opened_by, subject, status, accepted_by, accepted_at, closed_at, last_from, last_message_at, customer_seen_at, created_at";

/** Names to show for a set of users (display name, else username). Never their login address. */
async function namesOf(ids: (string | null)[]): Promise<Map<string, string>> {
  const want = [...new Set(ids.filter((i): i is string => Boolean(i)))];
  if (!want.length) return new Map();
  const rows = check(await db().from("accounts").select("user_id, username, display_name").in("user_id", want), "accounts") as { user_id: string; username: string; display_name: string | null }[];
  return new Map(rows.map((r) => [r.user_id, r.display_name?.trim() || r.username]));
}

async function getTicket(id: string): Promise<Ticket> {
  const t = check(await db().from("support_tickets").select(TICKET_COLS).eq("id", id).maybeSingle(), "ticket") as Ticket | null;
  if (!t) throw new HttpError(404, "not_found", "That ticket doesn't exist.");
  return t;
}

/** The signed-in user may see this ticket: they raised it, or they own its brand. */
async function customerTicket(req: Request, id: string) {
  const user = await requireUser(req);
  const t = await getTicket(id);
  const m = await membership(user.id, t.business_id).catch(() => null);
  if (!m || (m.role !== "owner" && t.opened_by !== user.id)) throw new HttpError(404, "not_found", "That ticket doesn't exist.");
  return { user, t };
}

async function messagesOf(ticketId: string): Promise<Message[]> {
  return check(await db().from("support_messages").select("id, author_id, from_krasis, body, created_at").eq("ticket_id", ticketId).order("created_at", { ascending: true }).limit(500), "messages") as Message[];
}

async function addMessage(t: Ticket, authorId: string, fromKrasis: boolean, text: string) {
  const now = new Date().toISOString();
  check(await db().from("support_messages").insert({ ticket_id: t.id, author_id: authorId, from_krasis: fromKrasis, body: text }), "message");
  check(await db().from("support_tickets").update({ last_from: fromKrasis ? "krasis" : "customer", last_message_at: now }).eq("id", t.id), "ticket");
}

/** Tell Krasis by email. Best effort: a ticket is saved whether or not the email goes. */
async function notifyKrasis(t: Pick<Ticket, "id" | "business_id" | "subject">, who: string, brand: string, text: string, isNew: boolean) {
  if (!ready.email() || ready.emailTestMode()) return;
  try {
    await sendEmail({
      businessName: "Krasis One Support",
      businessId: t.business_id,
      to: SUPPORT_EMAIL,
      subject: `${isNew ? "New ticket" : "Reply"}: ${t.subject} (${brand})`,
      text: `${who} at ${brand} ${isNew ? "raised a support ticket" : "replied to their ticket"}.\n\n${text}\n\nAccept and answer it in the admin panel, under Support.`,
      idempotencyKey: `support-${t.id}-${Date.now()}`,
    });
  } catch {
    console.error("support notify failed");
  }
}

/** Krasis wrote and nobody on the brand has opened the ticket since. */
function unreadByCustomer(t: Ticket): boolean {
  return t.status !== "closed" && t.last_from === "krasis" && (!t.customer_seen_at || t.customer_seen_at < t.last_message_at);
}

/** Tell the person who raised the ticket, and the brand's owners, that Krasis replied. */
async function notifyCustomer(t: Ticket) {
  const owners = check(await db().from("members").select("user_id").eq("business_id", t.business_id).eq("role", "owner").eq("status", "active"), "members") as { user_id: string }[];
  await pushTo([...(t.opened_by ? [t.opened_by] : []), ...owners.map((o) => o.user_id)], {
    title: "Krasis replied",
    body: t.subject,
    url: `/app/help?ticket=${t.id}`,
    tag: `support-${t.id}`,
  });
}

async function brandName(businessId: string): Promise<string> {
  const b = check(await db().from("businesses").select("name").eq("id", businessId).maybeSingle(), "business") as { name: string } | null;
  return b?.name ?? "a brand";
}

/* ── Customer side ───────────────────────────────────────────────────────────────── */

/** GET /api/support?businessId=: the tickets this user can see for the brand. */
export async function supportList(req: Request) {
  const user = await requireUser(req);
  const businessId = uuid.parse(new URL(req.url).searchParams.get("businessId"));
  const m = await membership(user.id, businessId);
  let q = db().from("support_tickets").select(TICKET_COLS).eq("business_id", businessId);
  if (m.role !== "owner") q = q.eq("opened_by", user.id);
  const rows = check(await q.order("last_message_at", { ascending: false }).limit(200), "tickets") as Ticket[];
  const names = await namesOf(rows.map((r) => r.opened_by));
  return json(req, {
    email: SUPPORT_EMAIL,
    pushKey: env().VAPID_PUBLIC_KEY ?? null,
    unread: rows.filter(unreadByCustomer).length,
    tickets: rows.map((t) => ({
      id: t.id,
      subject: t.subject,
      status: t.status,
      waiting: unreadByCustomer(t),
      lastMessageAt: t.last_message_at,
      createdAt: t.created_at,
      openedBy: t.opened_by === user.id ? "You" : (names.get(t.opened_by ?? "") ?? "Someone on your team"),
    })),
  });
}

/** POST /api/support: raise a ticket. */
const newBody = z.object({ businessId: uuid, subject, body });
export async function supportNew(req: Request) {
  const user = await requireUser(req);
  await rateLimit(`support-new:${user.id}`, 10, 3600);
  const b = newBody.parse(parseJson(await readBody(req, 16 * 1024)));
  await membership(user.id, b.businessId);
  const { count } = await db().from("support_tickets").select("id", { count: "exact", head: true }).eq("business_id", b.businessId).neq("status", "closed");
  if ((count ?? 0) >= MAX_OPEN_PER_BRAND) throw new HttpError(429, "too_many", "Your brand has a lot of open tickets. Close some first, or email us.");
  const now = new Date().toISOString();
  const t = check(
    await db().from("support_tickets").insert({ business_id: b.businessId, opened_by: user.id, subject: safeLine(b.subject, 120), last_from: "customer", last_message_at: now }).select(TICKET_COLS).single(),
    "ticket",
  ) as Ticket;
  check(await db().from("support_messages").insert({ ticket_id: t.id, author_id: user.id, from_krasis: false, body: b.body }), "message");
  await audit(b.businessId, user.id, "support_ticket_opened", { ticket: t.id });
  const who = (await namesOf([user.id])).get(user.id) ?? "Someone";
  await notifyKrasis(t, who, await brandName(b.businessId), b.body, true);
  return json(req, { ok: true, id: t.id }, 201);
}

function threadView(t: Ticket, msgs: Message[], names: Map<string, string>, me: string, side: "customer" | "krasis") {
  return {
    ticket: {
      id: t.id,
      subject: t.subject,
      status: t.status,
      createdAt: t.created_at,
      acceptedAt: t.accepted_at,
      closedAt: t.closed_at,
      acceptedBy: t.accepted_by ? (side === "krasis" ? (names.get(t.accepted_by) ?? "An admin") : "Krasis") : null,
    },
    messages: msgs.map((m) => ({
      id: m.id,
      fromKrasis: m.from_krasis,
      mine: m.author_id === me,
      // Customers see "Krasis" for every admin; admins see who wrote what.
      author: m.author_id === me ? "You" : m.from_krasis && side === "customer" ? "Krasis" : (names.get(m.author_id ?? "") ?? (m.from_krasis ? "Krasis" : "Customer")),
      body: m.body,
      createdAt: m.created_at,
    })),
  };
}

/** GET /api/support/thread?id=: one ticket with its messages. */
export async function supportThread(req: Request) {
  const id = uuid.parse(new URL(req.url).searchParams.get("id"));
  const { user, t } = await customerTicket(req, id);
  // Opening the ticket reads Krasis's replies.
  if (unreadByCustomer(t)) check(await db().from("support_tickets").update({ customer_seen_at: new Date().toISOString() }).eq("id", t.id), "ticket");
  const msgs = await messagesOf(t.id);
  const names = await namesOf(msgs.filter((m) => !m.from_krasis).map((m) => m.author_id));
  return json(req, threadView(t, msgs, names, user.id, "customer"));
}

/** POST /api/support/reply: the customer writes on their ticket. */
const replyBody = z.object({ id: uuid, body });
export async function supportReply(req: Request) {
  const b = replyBody.parse(parseJson(await readBody(req, 16 * 1024)));
  const { user, t } = await customerTicket(req, b.id);
  await rateLimit(`support-reply:${user.id}`, 60, 3600);
  if (t.status === "closed") throw new HttpError(409, "closed", "This ticket is closed. Raise a new one if you still need help.");
  await addMessage(t, user.id, false, b.body);
  const who = (await namesOf([user.id])).get(user.id) ?? "Someone";
  await notifyKrasis(t, who, await brandName(t.business_id), b.body, false);
  return json(req, { ok: true });
}

/** POST /api/support/close: the customer closes their ticket. */
const idBody = z.object({ id: uuid });
export async function supportClose(req: Request) {
  const b = idBody.parse(parseJson(await readBody(req, 1024)));
  const { user, t } = await customerTicket(req, b.id);
  if (t.status !== "closed") {
    check(await db().from("support_tickets").update({ status: "closed", closed_at: new Date().toISOString() }).eq("id", t.id), "ticket");
    await audit(t.business_id, user.id, "support_ticket_closed", { ticket: t.id });
  }
  return json(req, { ok: true });
}

/* ── Krasis side (admin panel) ───────────────────────────────────────────────────── */

/** GET /api/admin/support: every ticket, newest activity first. */
export async function adminSupportList(req: Request) {
  const admin = await requireAdmin(req);
  const rows = check(await db().from("support_tickets").select(TICKET_COLS).order("last_message_at", { ascending: false }).limit(500), "tickets") as Ticket[];
  const names = await namesOf(rows.flatMap((r) => [r.opened_by, r.accepted_by]));
  const ids = [...new Set(rows.map((r) => r.business_id))];
  const brands = new Map(ids.length ? (check(await db().from("businesses").select("id, name").in("id", ids), "businesses") as { id: string; name: string }[]).map((b) => [b.id, b.name]) : []);
  return json(req, {
    me: admin.user_id,
    tickets: rows.map((t) => ({
      id: t.id,
      subject: t.subject,
      status: t.status,
      brand: brands.get(t.business_id) ?? "Unknown brand",
      openedBy: names.get(t.opened_by ?? "") ?? "Unknown",
      acceptedBy: t.accepted_by ? (names.get(t.accepted_by) ?? "An admin") : null,
      acceptedByMe: t.accepted_by === admin.user_id,
      waiting: t.status !== "closed" && t.last_from === "customer",
      lastMessageAt: t.last_message_at,
      createdAt: t.created_at,
    })),
  });
}

/** GET /api/admin/support/thread?id= */
export async function adminSupportThread(req: Request) {
  const admin = await requireAdmin(req);
  const t = await getTicket(uuid.parse(new URL(req.url).searchParams.get("id")));
  const msgs = await messagesOf(t.id);
  const names = await namesOf([...msgs.map((m) => m.author_id), t.accepted_by]);
  return json(req, { ...threadView(t, msgs, names, admin.user_id, "krasis"), brand: await brandName(t.business_id) });
}

/** POST /api/admin/support/action: accept, reply, close or reopen a ticket. */
const actionBody = z.discriminatedUnion("action", [
  z.object({ action: z.literal("accept"), id: uuid }),
  z.object({ action: z.literal("reply"), id: uuid, body }),
  z.object({ action: z.literal("close"), id: uuid }),
  z.object({ action: z.literal("reopen"), id: uuid }),
]);
export async function adminSupportAction(req: Request) {
  const admin = await requireAdmin(req);
  const b = actionBody.parse(parseJson(await readBody(req, 16 * 1024)));
  const t = await getTicket(b.id);
  const now = new Date().toISOString();
  switch (b.action) {
    case "accept":
      if (t.status === "closed") throw new HttpError(409, "closed", "This ticket is closed. Reopen it first.");
      if (t.status === "accepted" && t.accepted_by && t.accepted_by !== admin.user_id) throw new HttpError(409, "taken", "Another admin has already accepted this ticket.");
      check(await db().from("support_tickets").update({ status: "accepted", accepted_by: admin.user_id, accepted_at: t.accepted_at ?? now }).eq("id", t.id), "ticket");
      break;
    case "reply":
      if (t.status === "open") throw new HttpError(409, "not_accepted", "Accept the ticket before you reply.");
      if (t.status === "closed") throw new HttpError(409, "closed", "This ticket is closed. Reopen it first.");
      await addMessage(t, admin.user_id, true, b.body);
      await notifyCustomer(t);
      break;
    case "close":
      if (t.status !== "closed") check(await db().from("support_tickets").update({ status: "closed", closed_at: now }).eq("id", t.id), "ticket");
      break;
    case "reopen":
      if (t.status === "closed") check(await db().from("support_tickets").update({ status: t.accepted_by ? "accepted" : "open", closed_at: null }).eq("id", t.id), "ticket");
      break;
  }
  await audit(t.business_id, admin.user_id, `support_${b.action}`, { ticket: t.id });
  return json(req, { ok: true });
}
