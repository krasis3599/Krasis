import "server-only";
import { check, db } from "./db";
import { HttpError } from "./http";

export type Channel = "email" | "whatsapp";
export type Contact = { id: string; business_id: string; name: string | null; email: string | null; phone: string | null; whatsapp_opt_in: boolean; email_opt_out: boolean; created_at: string };
export type Conversation = { id: string; business_id: string; contact_id: string; channel: Channel; subject: string | null; last_inbound_at: string | null };
export type Message = { id: string; conversation_id: string; channel: Channel; direction: "in" | "out"; subject: string | null; body: string; status: string; created_at: string };

const CONTACT = "id, business_id, name, email, phone, whatsapp_opt_in, email_opt_out, created_at";
const CONVERSATION = "id, business_id, contact_id, channel, subject, last_inbound_at";
const MESSAGE = "id, conversation_id, channel, direction, subject, body, status, created_at";

/** Find a customer by email or phone within one business, or add them (`created` says which). */
export async function upsertContact(businessId: string, c: { email?: string | null; phone?: string | null; name?: string | null; createdBy?: string | null }): Promise<Contact & { created?: boolean }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let q = db().from("contacts").select(CONTACT).eq("business_id", businessId);
    q = c.phone ? q.eq("phone", c.phone) : q.ilike("email", c.email!.replace(/[%_\\]/g, "\\$&"));
    const found = check(await q.maybeSingle(), "contact") as Contact | null;
    if (found) {
      if (c.name && !found.name) {
        check(await db().from("contacts").update({ name: c.name }).eq("id", found.id), "contact");
        found.name = c.name;
      }
      return found;
    }
    const ins = await db().from("contacts").insert({ business_id: businessId, email: c.email ?? null, phone: c.phone ?? null, name: c.name ?? null, created_by: c.createdBy ?? null }).select(CONTACT).single();
    if (ins.error?.code === "23505") continue; // someone else added them a moment ago
    return { ...(check(ins, "contact") as Contact), created: true };
  }
  throw new HttpError(409, "busy", "Please try again.");
}

export async function getContact(businessId: string, id: string): Promise<Contact> {
  const c = check(await db().from("contacts").select(CONTACT).eq("business_id", businessId).eq("id", id).maybeSingle(), "contact") as Contact | null;
  if (!c) throw new HttpError(404, "not_found", "That customer isn't in this business.");
  return c;
}

/** "Stop" from a customer: no more automated email, and no WhatsApp until they agree again. */
export async function setStopped(contactId: string, channel: Channel) {
  const patch = channel === "email" ? { email_opt_out: true } : { whatsapp_opt_in: false, opt_in_at: null };
  check(await db().from("contacts").update(patch).eq("id", contactId), "contact");
  // Anything an automation queued for them on that channel is dropped, so an approval made
  // after the "stop" can't still send it.
  const { data: autos } = await db().from("automations").select("id").eq("channel", channel);
  const ids = ((autos ?? []) as { id: string }[]).map((a) => a.id);
  if (ids.length)
    await db().from("automation_runs").update({ status: "skipped", reason: "The customer said stop." }).eq("contact_id", contactId).eq("status", "waiting").in("automation_id", ids);
}

/** The contact behind an email we sent (for bounces and spam complaints). */
export async function contactOfMessage(channel: Channel, providerId: string): Promise<string | null> {
  const m = check(await db().from("messages").select("conversation_id").eq("channel", channel).eq("provider_id", providerId).maybeSingle(), "message") as { conversation_id: string } | null;
  if (!m) return null;
  const c = check(await db().from("conversations").select("contact_id").eq("id", m.conversation_id).maybeSingle(), "conversation") as { contact_id: string } | null;
  return c?.contact_id ?? null;
}

/** True if a message is just the customer asking to stop (STOP, unsubscribe, …). */
export function isStop(text: string): boolean {
  return /^\s*(stop|stop all|unsubscribe|opt[ -]?out|cancel|end|quit|band karo|बंद करो|बंद)\s*[.!]*\s*$/i.test(text.split(/\r?\n/)[0] ?? "");
}

export async function setOptIn(contactId: string) {
  check(await db().from("contacts").update({ whatsapp_opt_in: true, opt_in_at: new Date().toISOString() }).eq("id", contactId), "contact");
}

export async function conversationFor(businessId: string, contactId: string, channel: Channel, subject?: string | null): Promise<Conversation> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const found = check(await db().from("conversations").select(CONVERSATION).eq("business_id", businessId).eq("contact_id", contactId).eq("channel", channel).maybeSingle(), "conversation") as Conversation | null;
    if (found) return found;
    const ins = await db().from("conversations").insert({ business_id: businessId, contact_id: contactId, channel, subject: subject ?? null }).select(CONVERSATION).single();
    if (ins.error?.code === "23505") continue;
    return check(ins, "conversation") as Conversation;
  }
  throw new HttpError(409, "busy", "Please try again.");
}

export async function getConversation(businessId: string, id: string): Promise<Conversation> {
  const c = check(await db().from("conversations").select(CONVERSATION).eq("business_id", businessId).eq("id", id).maybeSingle(), "conversation") as Conversation | null;
  if (!c) throw new HttpError(404, "not_found", "That conversation isn't in this business.");
  return c;
}

/** Store a message. Returns null if this provider message was already stored (a webhook retry). */
export async function addMessage(m: {
  businessId: string;
  conversationId: string;
  channel: Channel;
  direction: "in" | "out";
  body: string;
  subject?: string | null;
  template?: string | null;
  providerId?: string | null;
  status: string;
  sentBy?: string | null;
  at?: Date;
  mailboxId?: string | null;
}): Promise<Message | null> {
  const ins = await db()
    .from("messages")
    .insert({
      business_id: m.businessId,
      conversation_id: m.conversationId,
      channel: m.channel,
      direction: m.direction,
      body: m.body,
      subject: m.subject ?? null,
      template: m.template ?? null,
      provider_id: m.providerId ?? null,
      status: m.status,
      sent_by: m.sentBy ?? null,
      ...(m.mailboxId ? { mailbox_id: m.mailboxId } : {}),
      ...(m.at ? { created_at: m.at.toISOString() } : {}),
    })
    .select(MESSAGE)
    .single();
  if (ins.error?.code === "23505") return null;
  const row = check(ins, "message") as Message;
  const bump = await db().rpc("bump_conversation", { p_conversation: m.conversationId, p_inbound: m.direction === "in", p_at: (m.at ?? new Date()).toISOString() });
  if (bump.error) console.error("bump failed:", bump.error.code ?? "");
  return row;
}

export async function markSent(id: string, providerId: string) {
  check(await db().from("messages").update({ status: "sent", provider_id: providerId }).eq("id", id), "message");
}

export async function markFailed(id: string, error: string) {
  check(await db().from("messages").update({ status: "failed", error: error.slice(0, 300) }).eq("id", id), "message");
}

const ORDER = ["queued", "sent", "delivered", "read"];
/** Apply a delivery status from a webhook, never moving backwards (read → delivered). */
export async function applyStatus(channel: Channel, providerId: string, status: "sent" | "delivered" | "read" | "failed", error?: string | null) {
  const row = check(await db().from("messages").select("id, status").eq("channel", channel).eq("provider_id", providerId).maybeSingle(), "message") as { id: string; status: string } | null;
  if (!row) return;
  if (status !== "failed" && ORDER.indexOf(status) <= ORDER.indexOf(row.status)) return;
  if (status === "failed" && row.status === "read") return;
  check(await db().from("messages").update({ status, ...(error ? { error: error.slice(0, 300) } : {}) }).eq("id", row.id), "message");
}
