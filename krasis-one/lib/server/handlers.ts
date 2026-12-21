import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { audit, rateLimit, requireMember, requireUser } from "./auth";
import { check, db } from "./db";
import { env, ready } from "./env";
import { ensureSchema } from "./migrate";
import { HttpError, json, parseJson, readBody } from "./http";
import { normalizeEmail, normalizePhone, parseAddress, safeLine } from "./phone";
import { receivedEmailText, sendEmail, verifyEmailWebhook } from "./email";
import { lookupNumber, parseWebhook, safeEqual, sendTemplate, sendText, verifyMetaSignature } from "./whatsapp";
import { addMessage, applyStatus, conversationFor, getContact, getConversation, markFailed, markSent, setOptIn, upsertContact, type Contact, type Conversation } from "./store";

const uuid = z.uuid();
const WINDOW_MS = 24 * 3600_000;

const serverState = () => ({ email: ready.email(), emailTestMode: ready.email() && ready.emailTestMode(), emailInbound: ready.emailInbound(), whatsapp: ready.whatsapp() });

/* ── GET /api/config: public settings the app needs before sign-in ───────────────── */
export async function config(req: Request) {
  const e = env();
  // A freshly connected Supabase project has no tables yet: create them on first start.
  const schemaOk = ready.db() ? await ensureSchema() : false;
  const live = Boolean(ready.db() && e.SUPABASE_ANON_KEY && (schemaOk || !(e.POSTGRES_URL_NON_POOLING ?? e.POSTGRES_URL)));
  return json(req, {
    live,
    // Both values are public by design: the anon key can only read what RLS allows.
    supabaseUrl: live ? e.SUPABASE_URL : null,
    supabaseAnonKey: live ? e.SUPABASE_ANON_KEY : null,
    server: serverState(),
  });
}

/* ── GET /api/me: who am I, which businesses, what's switched on ─────────────────── */
export async function me(req: Request) {
  const user = await requireUser(req);
  const rows = check(await db().from("members").select("role, businesses ( id, name ), business_id").eq("user_id", user.id), "membership") as unknown as {
    role: string;
    business_id: string;
    businesses: { id: string; name: string } | null;
  }[];
  const ids = rows.map((r) => r.business_id);
  const channels = ids.length
    ? (check(await db().from("channels").select("business_id, kind, display_phone, email_reply_to, email_inbound, active").in("business_id", ids), "channels") as {
        business_id: string;
        kind: string;
        display_phone: string | null;
        email_reply_to: string | null;
        email_inbound: string | null;
        active: boolean;
      }[])
    : [];
  return json(req, {
    user: { id: user.id, email: user.email ?? null },
    businesses: rows.filter((r) => r.businesses).map((r) => ({ id: r.business_id, name: r.businesses!.name, role: r.role, channels: channels.filter((c) => c.business_id === r.business_id) })),
    server: serverState(),
  });
}

/* ── POST /api/me: create the signed-in owner's business ─────────────────────────── */
const createBusiness = z.object({ name: z.string().trim().min(1).max(120) });
export async function createMyBusiness(req: Request) {
  const user = await requireUser(req);
  await rateLimit(`biz:${user.id}`, 5, 3600);
  const { name } = createBusiness.parse(parseJson(await readBody(req, 4096)));
  const owned = (await db().from("members").select("business_id", { count: "exact", head: true }).eq("user_id", user.id).eq("role", "owner")).count ?? 0;
  if (owned >= 3) throw new HttpError(409, "limit", "You already have the most businesses allowed on one login.");
  const biz = check(await db().from("businesses").insert({ name: safeLine(name, 120) }).select("id, name").single(), "business") as { id: string; name: string };
  check(await db().from("members").insert({ business_id: biz.id, user_id: user.id, role: "owner" }), "membership");
  await audit(biz.id, user.id, "business_created");
  return json(req, { business: biz }, 201);
}

/* ── POST /api/channels: owner connects WhatsApp / sets email ────────────────────── */
const channelBody = z.discriminatedUnion("kind", [
  z.object({ businessId: uuid, kind: z.literal("whatsapp"), phoneNumberId: z.string().regex(/^[0-9]{5,30}$/) }),
  z.object({ businessId: uuid, kind: z.literal("email"), replyTo: z.string().max(254).optional() }),
]);
export async function setChannel(req: Request) {
  const user = await requireUser(req);
  await rateLimit(`chan:${user.id}`, 20, 3600);
  const b = channelBody.parse(parseJson(await readBody(req, 4096)));
  await requireMember(user.id, b.businessId, "owner");
  if (b.kind === "whatsapp") {
    // Only numbers the server's WhatsApp token can really send from are accepted.
    const n = await lookupNumber(b.phoneNumberId);
    const res = await db().from("channels").upsert({ business_id: b.businessId, kind: "whatsapp", whatsapp_phone_number_id: b.phoneNumberId, display_phone: safeLine(n.display, 40), active: true, updated_at: new Date().toISOString() });
    if (res.error?.code === "23505") throw new HttpError(409, "taken", "That WhatsApp number is already connected to another business.");
    check(res, "channel");
    await audit(b.businessId, user.id, "whatsapp_connected", { display: n.display });
    return json(req, { ok: true, display: n.display, name: n.name });
  }
  if (!ready.email()) throw new HttpError(503, "email_off", "Email isn't set up on the server yet.");
  const replyTo = b.replyTo ? normalizeEmail(b.replyTo) : null;
  if (b.replyTo && !replyTo) throw new HttpError(422, "bad_email", "That reply-to address doesn't look right.");
  const existing = check(await db().from("channels").select("email_inbound").eq("business_id", b.businessId).eq("kind", "email").maybeSingle(), "channel") as { email_inbound: string | null } | null;
  // Each business gets its own unguessable receiving address, so replies come back to its inbox.
  const inbound = existing?.email_inbound ?? (ready.emailInbound() ? `inbox-${randomBytes(6).toString("hex")}@${env().EMAIL_INBOUND_DOMAIN}` : null);
  check(await db().from("channels").upsert({ business_id: b.businessId, kind: "email", email_reply_to: replyTo, email_inbound: inbound, active: true, updated_at: new Date().toISOString() }), "channel");
  await audit(b.businessId, user.id, "email_configured");
  return json(req, { ok: true, inbound });
}

/* ── POST /api/messages/send: one message to one customer ────────────────────────── */
const sendBody = z
  .object({
    businessId: uuid,
    requestId: uuid, // the app's own id for this send, so a double tap never sends twice
    channel: z.enum(["email", "whatsapp"]),
    conversationId: uuid.optional(),
    contactId: uuid.optional(),
    to: z.object({ name: z.string().trim().max(120).optional(), email: z.string().max(254).optional(), phone: z.string().max(24).optional() }).optional(),
    subject: z.string().trim().max(200).optional(),
    body: z.string().trim().max(4096).default(""),
    template: z.object({ name: z.string().regex(/^[a-z0-9_]{1,120}$/), language: z.string().regex(/^[a-z]{2,3}(_[A-Z]{2})?$/), params: z.array(z.string().trim().min(1).max(500)).max(10).default([]) }).optional(),
    optIn: z.boolean().optional(),
    attachment: z.object({ filename: z.string().regex(/^[\w ,.()-]{1,100}\.pdf$/i), content: z.string().max(2_800_000).regex(/^[A-Za-z0-9+/]+={0,2}$/) }).optional(),
  })
  .refine((b) => b.conversationId || b.contactId || b.to, "Say who to send to.");

export async function send(req: Request) {
  const user = await requireUser(req);
  await rateLimit(`send:${user.id}`, 30, 60);
  const b = sendBody.parse(parseJson(await readBody(req, 3_000_000)));
  await requireMember(user.id, b.businessId);
  await rateLimit(`send-biz:${b.businessId}`, 500, 3600);
  const biz = check(await db().from("businesses").select("name").eq("id", b.businessId).single(), "business") as { name: string };

  // Who it's going to.
  let conv: Conversation | null = b.conversationId ? await getConversation(b.businessId, b.conversationId) : null;
  if (conv && conv.channel !== b.channel) throw new HttpError(422, "wrong_channel", "That conversation is on a different channel.");
  let contact: Contact;
  if (conv) contact = await getContact(b.businessId, conv.contact_id);
  else if (b.contactId) contact = await getContact(b.businessId, b.contactId);
  else if (b.channel === "email") {
    const email = normalizeEmail(b.to?.email ?? "");
    if (!email) throw new HttpError(422, "bad_email", "That email address doesn't look right.");
    contact = await upsertContact(b.businessId, { email, name: b.to?.name || null });
  } else {
    const phone = normalizePhone(b.to?.phone ?? "");
    if (!phone) throw new HttpError(422, "bad_phone", "That phone number doesn't look right. Include the country code if it's not Indian.");
    contact = await upsertContact(b.businessId, { phone, name: b.to?.name || null });
  }

  if (b.channel === "email") {
    if (!contact.email) throw new HttpError(422, "no_email", "This customer has no email address.");
    if (!b.body) throw new HttpError(422, "empty", "Write a message first.");
    conv ??= await conversationFor(b.businessId, contact.id, "email", b.subject);
    const subject = b.subject || (conv.subject ? (/^re:/i.test(conv.subject) ? conv.subject : `Re: ${conv.subject}`) : `A message from ${biz.name}`);
    const chan = check(await db().from("channels").select("email_reply_to, email_inbound").eq("business_id", b.businessId).eq("kind", "email").maybeSingle(), "channel") as { email_reply_to: string | null; email_inbound: string | null } | null;
    const msg = await addMessage({ businessId: b.businessId, conversationId: conv.id, channel: "email", direction: "out", body: b.body, subject, status: "queued", sentBy: user.id });
    try {
      const id = await sendEmail({ businessName: biz.name, businessId: b.businessId, to: contact.email, subject, text: b.body, replyTo: chan?.email_inbound ?? chan?.email_reply_to, attachment: b.attachment ?? null, idempotencyKey: b.requestId });
      await markSent(msg!.id, id);
    } catch (e) {
      await markFailed(msg!.id, e instanceof HttpError ? e.code : "send_failed");
      throw e;
    }
    await audit(b.businessId, user.id, "email_sent", { conversation: conv.id, attachment: Boolean(b.attachment) });
    return json(req, { ok: true, conversationId: conv.id, messageId: msg!.id });
  }

  // WhatsApp
  if (!contact.phone) throw new HttpError(422, "no_phone", "This customer has no WhatsApp number.");
  const chan = check(await db().from("channels").select("whatsapp_phone_number_id, active").eq("business_id", b.businessId).eq("kind", "whatsapp").maybeSingle(), "channel") as { whatsapp_phone_number_id: string | null; active: boolean } | null;
  if (!chan?.whatsapp_phone_number_id || !chan.active) throw new HttpError(409, "whatsapp_not_connected", "Connect your WhatsApp number in Settings first.");
  conv ??= await conversationFor(b.businessId, contact.id, "whatsapp");
  const recentInbound = conv.last_inbound_at && Date.now() - new Date(conv.last_inbound_at).getTime() < WINDOW_MS;
  // WhatsApp's rules: you may reply freely for 24 hours after the customer writes; to start a
  // conversation you need their permission and an approved template.
  if (!recentInbound) {
    if (!contact.whatsapp_opt_in) {
      if (!b.optIn) throw new HttpError(409, "needs_opt_in", "This customer hasn't agreed to WhatsApp messages. Confirm they have before messaging them.");
      await setOptIn(contact.id);
      await audit(b.businessId, user.id, "whatsapp_opt_in_recorded", { contact: contact.id });
    }
    if (!b.template) throw new HttpError(409, "needs_template", "It's been over 24 hours since this customer wrote, so WhatsApp only allows an approved template.");
  }
  const text = b.template ? `[Template: ${b.template.name}]${b.template.params.length ? ` ${b.template.params.join(" · ")}` : ""}` : b.body;
  if (!text) throw new HttpError(422, "empty", "Write a message first.");
  const msg = await addMessage({ businessId: b.businessId, conversationId: conv.id, channel: "whatsapp", direction: "out", body: text, template: b.template?.name ?? null, status: "queued", sentBy: user.id });
  try {
    const id = b.template ? await sendTemplate(chan.whatsapp_phone_number_id, contact.phone, b.template) : await sendText(chan.whatsapp_phone_number_id, contact.phone, b.body);
    await markSent(msg!.id, id);
  } catch (e) {
    await markFailed(msg!.id, e instanceof HttpError ? e.code : "send_failed");
    throw e;
  }
  await audit(b.businessId, user.id, "whatsapp_sent", { conversation: conv.id, template: b.template?.name ?? null });
  return json(req, { ok: true, conversationId: conv.id, messageId: msg!.id });
}

/* ── POST /api/messages/read: clear a conversation's unread count ────────────────── */
const readBodySchema = z.object({ businessId: uuid, conversationId: uuid });
export async function markRead(req: Request) {
  const user = await requireUser(req);
  await rateLimit(`read:${user.id}`, 120, 60);
  const b = readBodySchema.parse(parseJson(await readBody(req, 2048)));
  await requireMember(user.id, b.businessId);
  check(await db().from("conversations").update({ unread: 0 }).eq("business_id", b.businessId).eq("id", b.conversationId), "conversation");
  return json(req, { ok: true });
}

/* ── /api/webhooks/whatsapp ──────────────────────────────────────────────────────── */
/** Meta's one-time subscription check. */
export async function whatsappVerify(req: Request) {
  const u = new URL(req.url);
  const token = env().WHATSAPP_VERIFY_TOKEN;
  const challenge = u.searchParams.get("hub.challenge") ?? "";
  if (!token || u.searchParams.get("hub.mode") !== "subscribe" || !safeEqual(u.searchParams.get("hub.verify_token") ?? "", token) || !/^[A-Za-z0-9_-]{1,200}$/.test(challenge)) {
    return new Response("Forbidden", { status: 403, headers: { "cache-control": "no-store" } });
  }
  return new Response(challenge, { status: 200, headers: { "content-type": "text/plain", "cache-control": "no-store" } });
}

export async function whatsappEvent(req: Request) {
  const secret = env().WHATSAPP_APP_SECRET;
  if (!secret) return new Response("Not configured", { status: 503 });
  const raw = await readBody(req, 1_000_000);
  if (!verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"), secret)) return new Response("Bad signature", { status: 401 });
  const { inbound, statuses } = parseWebhook(parseJson(raw));
  const owners = new Map<string, string | null>();
  const ownerOf = async (pid: string) => {
    if (!owners.has(pid)) {
      const row = check(await db().from("channels").select("business_id").eq("kind", "whatsapp").eq("whatsapp_phone_number_id", pid).eq("active", true).maybeSingle(), "channel") as { business_id: string } | null;
      owners.set(pid, row?.business_id ?? null);
    }
    return owners.get(pid)!;
  };
  for (const m of inbound) {
    const bid = await ownerOf(m.phoneNumberId);
    if (!bid) continue; // a number no business has connected: ignore
    const contact = await upsertContact(bid, { phone: m.from, name: m.name ? safeLine(m.name, 120) : null });
    const conv = await conversationFor(bid, contact.id, "whatsapp");
    await addMessage({ businessId: bid, conversationId: conv.id, channel: "whatsapp", direction: "in", body: m.text, providerId: m.id, status: "received", at: m.at });
  }
  for (const s of statuses) if (await ownerOf(s.phoneNumberId)) await applyStatus("whatsapp", s.id, s.status, s.error);
  return new Response("OK", { status: 200, headers: { "cache-control": "no-store" } });
}

/* ── POST /api/webhooks/email (Resend) ───────────────────────────────────────────── */
export async function emailEvent(req: Request) {
  const raw = await readBody(req, 1_000_000);
  const event = verifyEmailWebhook(raw, req.headers) as unknown as { type: string; data: Record<string, unknown> };
  const data = event.data;
  const emailId = typeof data.email_id === "string" ? data.email_id.slice(0, 200) : null;
  if (!emailId) return new Response("OK", { status: 200 });

  if (event.type === "email.received") {
    const to = (Array.isArray(data.to) ? data.to : []).concat(Array.isArray(data.received_for) ? data.received_for : []).filter((x): x is string => typeof x === "string");
    const addresses = to.map((t) => parseAddress(t).email).filter((x): x is string => Boolean(x));
    if (!addresses.length) return new Response("OK", { status: 200 });
    const chan = check(await db().from("channels").select("business_id").eq("kind", "email").in("email_inbound", addresses).limit(1).maybeSingle(), "channel") as { business_id: string } | null;
    if (!chan) return new Response("OK", { status: 200 });
    const from = parseAddress(typeof data.from === "string" ? data.from : "");
    if (!from.email) return new Response("OK", { status: 200 });
    const contact = await upsertContact(chan.business_id, { email: from.email, name: from.name ? safeLine(from.name, 120) : null });
    const content = await receivedEmailText(emailId);
    const subject = safeLine(content.subject || (typeof data.subject === "string" ? data.subject : ""), 300) || null;
    const conv = await conversationFor(chan.business_id, contact.id, "email", subject);
    await addMessage({ businessId: chan.business_id, conversationId: conv.id, channel: "email", direction: "in", body: content.text, subject, providerId: emailId, status: "received" });
    return new Response("OK", { status: 200 });
  }

  const map: Record<string, "sent" | "delivered" | "failed"> = { "email.sent": "sent", "email.delivered": "delivered", "email.bounced": "failed", "email.failed": "failed", "email.complained": "failed", "email.suppressed": "failed" };
  const status = map[event.type];
  if (status) await applyStatus("email", emailId, status, status === "failed" ? event.type.replace("email.", "") : null);
  return new Response("OK", { status: 200 });
}
