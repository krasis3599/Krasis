import "server-only";
import { check, db } from "./db";
import { sendEmail } from "./email";
import { brandFeatures } from "./auth";
import { senderFor, sendViaMailbox } from "./mailboxes";
import { HttpError } from "./http";
import { sendTemplate, sendText } from "./whatsapp";
import { addMessage, conversationFor, markFailed, markSent, type Contact, type Conversation } from "./store";

/**
 * Sending one message, after the caller has checked the rules (consent, the 24-hour window,
 * templates). Used by hand-written messages and by automations, so both behave the same:
 * the message is saved as "queued" first, then marked sent or failed.
 */

export async function deliverEmail(o: {
  businessId: string;
  businessName: string;
  contact: Contact;
  conv?: Conversation | null;
  subject?: string | null;
  body: string;
  sentBy: string | null;
  idempotencyKey: string;
  attachment?: { filename: string; content: string } | null;
  /** "builtin", a mailbox id, or leave out: the mailbox the customer wrote to, else the brand's default. */
  via?: string | null;
}) {
  if (!o.contact.email) throw new HttpError(422, "no_email", "This customer has no email address.");
  if (!o.body) throw new HttpError(422, "empty", "Write a message first.");
  const conv = o.conv ?? (await conversationFor(o.businessId, o.contact.id, "email", o.subject));
  const subject = o.subject || (conv.subject ? (/^re:/i.test(conv.subject) ? conv.subject : `Re: ${conv.subject}`) : `A message from ${o.businessName}`);
  const mb = await senderFor(o.businessId, { via: o.via, conversationId: o.conv?.id ?? null });
  if (mb) {
    const msg = await addMessage({ businessId: o.businessId, conversationId: conv.id, channel: "email", direction: "out", body: o.body, subject, status: "queued", sentBy: o.sentBy, mailboxId: mb.id });
    try {
      const id = await sendViaMailbox(mb, { brand: o.businessName, to: o.contact.email, subject, text: o.body, attachment: o.attachment ?? null });
      await markSent(msg!.id, id);
    } catch (e) {
      await markFailed(msg!.id, e instanceof HttpError ? e.code : "send_failed");
      throw e;
    }
    return { conversationId: conv.id, messageId: msg!.id, from: mb.address };
  }
  if (!(await brandFeatures(o.businessId)).includes("email")) throw new HttpError(403, "not_in_plan", "The built-in email address isn't in your plan. Send from a linked mailbox, or contact Krasis.");
  const chan = check(await db().from("channels").select("email_reply_to, email_inbound, active").eq("business_id", o.businessId).eq("kind", "email").maybeSingle(), "channel") as {
    email_reply_to: string | null;
    email_inbound: string | null;
    active: boolean;
  } | null;
  if (!chan?.active) throw new HttpError(409, "email_not_on", "Switch on email in Settings first.");
  const msg = await addMessage({ businessId: o.businessId, conversationId: conv.id, channel: "email", direction: "out", body: o.body, subject, status: "queued", sentBy: o.sentBy });
  try {
    const id = await sendEmail({ businessName: o.businessName, businessId: o.businessId, to: o.contact.email, subject, text: o.body, replyTo: chan.email_inbound ?? chan.email_reply_to, attachment: o.attachment ?? null, idempotencyKey: o.idempotencyKey });
    await markSent(msg!.id, id);
  } catch (e) {
    await markFailed(msg!.id, e instanceof HttpError ? e.code : "send_failed");
    throw e;
  }
  return { conversationId: conv.id, messageId: msg!.id, from: "builtin" };
}

export async function whatsappNumber(businessId: string): Promise<string> {
  const chan = check(await db().from("channels").select("whatsapp_phone_number_id, active").eq("business_id", businessId).eq("kind", "whatsapp").maybeSingle(), "channel") as {
    whatsapp_phone_number_id: string | null;
    active: boolean;
  } | null;
  if (!chan?.whatsapp_phone_number_id || !chan.active) throw new HttpError(409, "whatsapp_not_connected", "This brand's WhatsApp number isn't connected yet. Krasis connects it for you.");
  return chan.whatsapp_phone_number_id;
}

export async function deliverWhatsApp(o: {
  businessId: string;
  contact: Contact;
  conv: Conversation;
  body: string;
  template?: { name: string; language: string; params: string[] } | null;
  sentBy: string | null;
}) {
  if (!o.contact.phone) throw new HttpError(422, "no_phone", "This customer has no WhatsApp number.");
  const numberId = await whatsappNumber(o.businessId);
  const text = o.template ? `[Template: ${o.template.name}]${o.template.params.length ? ` ${o.template.params.join(" · ")}` : ""}` : o.body;
  if (!text) throw new HttpError(422, "empty", "Write a message first.");
  const msg = await addMessage({ businessId: o.businessId, conversationId: o.conv.id, channel: "whatsapp", direction: "out", body: text, template: o.template?.name ?? null, status: "queued", sentBy: o.sentBy });
  try {
    const id = o.template ? await sendTemplate(numberId, o.contact.phone, o.template) : await sendText(numberId, o.contact.phone, o.body);
    await markSent(msg!.id, id);
  } catch (e) {
    await markFailed(msg!.id, e instanceof HttpError ? e.code : "send_failed");
    throw e;
  }
  return { conversationId: o.conv.id, messageId: msg!.id };
}
