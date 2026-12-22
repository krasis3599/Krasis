import "server-only";
import { syncAllMailboxes } from "./mailboxes";
import { z } from "zod";
import { audit, brandFeatures, rateLimit, requireArea, requireUser } from "./auth";
import { check, db } from "./db";
import { deliverEmail, deliverWhatsApp } from "./deliver";
import { env, ready } from "./env";
import { HttpError, json, parseJson, readBody } from "./http";
import { normalizeEmail, normalizePhone, safeLine } from "./phone";
import { conversationFor, getContact, isStop, setOptIn, upsertContact, type Contact } from "./store";
import { safeEqual } from "./whatsapp";

/**
 * Live automations: "when this happens, send that", per brand.
 *
 * Triggers fire from the inbound webhooks (a customer writes; a new customer appears) and
 * from the scheduler (customers who've gone quiet). Each one either sends at once or, with
 * "ask first", waits in Approvals. Before anything is sent — including when an approval is
 * finally accepted, hours later — the same rules as a hand-written message are checked again:
 *   • email: the brand has email switched on, and the customer hasn't said stop;
 *   • WhatsApp: the number is connected, the customer agreed to WhatsApp, and outside the
 *     24-hour reply window only an approved template goes out;
 *   • a cool-down per automation and customer, so nobody gets the same message twice.
 * If a rule says no, the run is recorded as "skipped" with the reason, so the brand sees why.
 */

const WINDOW_MS = 24 * 3600_000;
const uuid = z.uuid();

export type Automation = {
  id: string;
  business_id: string;
  name: string;
  trigger: "new_contact" | "inbound_message" | "quiet_days";
  quiet_days: number | null;
  channel: "email" | "whatsapp";
  subject: string | null;
  body: string;
  template_name: string | null;
  template_language: string | null;
  ask_first: boolean;
  active: boolean;
  cooldown_days: number;
};
const AUTOMATION = "id, business_id, name, trigger, quiet_days, channel, subject, body, template_name, template_language, ask_first, active, cooldown_days";

const firstName = (c: Contact) => (c.name ?? "").trim().split(/\s+/)[0] || "there";

/** Fill {name} and {brand} in a message. */
export function fill(text: string, c: Contact, brand: string): string {
  return text.replace(/\{name\}/gi, firstName(c)).replace(/\{brand\}/gi, brand);
}

/** Why this automation may not message this customer right now, or null if it may. */
async function blocker(a: Automation, c: Contact): Promise<{ reason: string; window?: boolean } | null> {
  const plan = await brandFeatures(a.business_id);
  if (!plan.includes("automations")) return { reason: "Automations aren't in this brand's plan." };
  if (a.channel === "whatsapp" && !plan.includes("whatsapp")) return { reason: "WhatsApp isn't in this brand's plan." };
  if (a.channel === "email") {
    if (!c.email) return { reason: "No email address for this customer." };
    if (c.email_opt_out) return { reason: "This customer asked for no more emails." };
    // Automations send from the brand's chosen address: a linked mailbox, or the built-in one.
    const biz = check(await db().from("businesses").select("email_sender").eq("id", a.business_id).single(), "business") as { email_sender: string | null };
    if (biz.email_sender) {
      if (!plan.includes("mailboxes")) return { reason: "Linked mailboxes aren't in this brand's plan." };
      const mb = check(await db().from("mailboxes").select("status, address").eq("id", biz.email_sender).eq("business_id", a.business_id).maybeSingle(), "mailbox") as { status: string; address: string } | null;
      if (!mb) return { reason: "The chosen mailbox isn't linked any more." };
      if (mb.status !== "active") return { reason: `${mb.address} needs to be linked again.` };
      if (!a.body.trim()) return { reason: "The automation has no message." };
      return null;
    }
    if (!plan.includes("email")) return { reason: "Email isn't in this brand's plan." };
    if (!ready.email()) return { reason: "Email isn't set up on the server yet." };
    const ch = check(await db().from("channels").select("active").eq("business_id", a.business_id).eq("kind", "email").maybeSingle(), "channel") as { active: boolean } | null;
    if (!ch?.active) return { reason: "Email is switched off for this brand." };
    if (!a.body.trim()) return { reason: "The automation has no message." };
    return null;
  }
  if (!c.phone) return { reason: "No WhatsApp number for this customer." };
  if (!ready.whatsapp()) return { reason: "WhatsApp isn't set up on the server yet." };
  const ch = check(await db().from("channels").select("active, whatsapp_phone_number_id").eq("business_id", a.business_id).eq("kind", "whatsapp").maybeSingle(), "channel") as {
    active: boolean;
    whatsapp_phone_number_id: string | null;
  } | null;
  if (!ch?.active || !ch.whatsapp_phone_number_id) return { reason: "This brand's WhatsApp number isn't connected." };
  const conv = check(await db().from("conversations").select("id, last_inbound_at").eq("business_id", a.business_id).eq("contact_id", c.id).eq("channel", "whatsapp").maybeSingle(), "conversation") as {
    id: string;
    last_inbound_at: string | null;
  } | null;
  const open = Boolean(conv?.last_inbound_at && Date.now() - new Date(conv.last_inbound_at).getTime() < WINDOW_MS - 5 * 60_000);
  if (open && conv && !c.whatsapp_opt_in) {
    // Their last message opened the 24-hour window, but if that message was "stop", say nothing.
    const last = check(
      await db().from("messages").select("body").eq("conversation_id", conv.id).eq("direction", "in").order("created_at", { ascending: false }).limit(1).maybeSingle(),
      "message",
    ) as { body: string } | null;
    if (last && isStop(last.body)) return { reason: "The customer said stop." };
  }
  if (open) return a.body.trim() || a.template_name ? null : { reason: "The automation has no message." };
  // Outside the window: WhatsApp needs both the customer's permission and an approved template.
  if (!c.whatsapp_opt_in) return { reason: "This customer hasn't agreed to WhatsApp messages." };
  if (!a.template_name || !a.template_language) return { reason: "Over 24 hours since they wrote, and this automation has no approved template.", window: true };
  return null;
}

async function inCooldown(a: Automation, contactId: string): Promise<boolean> {
  const since = new Date(Date.now() - a.cooldown_days * 86_400_000).toISOString();
  const { count, error } = await db()
    .from("automation_runs")
    .select("id", { count: "exact", head: true })
    .eq("automation_id", a.id)
    .eq("contact_id", contactId)
    .in("status", ["waiting", "sent", "declined"])
    .gte("created_at", since);
  if (error) throw new HttpError(500, "server_error", "Couldn't check the automation history.");
  return (count ?? 0) > 0;
}

async function brandName(businessId: string) {
  return (check(await db().from("businesses").select("name").eq("id", businessId).single(), "business") as { name: string }).name;
}

/** Send one automation's message to one customer, now. Rules must have been checked. */
async function sendNow(a: Automation, c: Contact, by: string | null, key: string) {
  const brand = await brandName(a.business_id);
  if (a.channel === "email") {
    const body = `${fill(a.body, c, brand)}\n\n—\nDon't want these emails? Reply "stop".`;
    return deliverEmail({ businessId: a.business_id, businessName: brand, contact: c, subject: a.subject ? fill(a.subject, c, brand) : `A note from ${brand}`, body, sentBy: by, idempotencyKey: key });
  }
  const conv = await conversationFor(a.business_id, c.id, "whatsapp");
  const open = Boolean(conv.last_inbound_at && Date.now() - new Date(conv.last_inbound_at).getTime() < WINDOW_MS - 5 * 60_000);
  const useTemplate = !open || !a.body.trim();
  return deliverWhatsApp({
    businessId: a.business_id,
    contact: c,
    conv,
    body: useTemplate ? "" : fill(a.body, c, brand),
    template: useTemplate && a.template_name && a.template_language ? { name: a.template_name, language: a.template_language, params: [firstName(c)] } : null,
    sentBy: by,
  });
}

/** Run one automation for one customer: skip, queue for approval, or send. */
export async function runFor(a: Automation, c: Contact): Promise<"sent" | "waiting" | "skipped" | "failed" | "cooldown"> {
  if (await inCooldown(a, c.id)) return "cooldown";
  const no = await blocker(a, c);
  if (no) {
    // Record skips at most once per cool-down too, so the history stays readable.
    const since = new Date(Date.now() - a.cooldown_days * 86_400_000).toISOString();
    const { count } = await db().from("automation_runs").select("id", { count: "exact", head: true }).eq("automation_id", a.id).eq("contact_id", c.id).eq("status", "skipped").gte("created_at", since);
    if (!count) await db().from("automation_runs").insert({ automation_id: a.id, business_id: a.business_id, contact_id: c.id, status: "skipped", reason: no.reason });
    return "skipped";
  }
  // The cool-down check and the record happen together in the database, so two webhooks
  // arriving at once can't both send (see claim_automation_run in migration 0006).
  const claim = await db().rpc("claim_automation_run", { p_automation: a.id, p_business: a.business_id, p_contact: c.id, p_status: a.ask_first ? "waiting" : "sent", p_cooldown_days: a.cooldown_days });
  if (claim.error) {
    if (claim.error.code === "23505") return "cooldown";
    throw new HttpError(500, "server_error", "Couldn't record the automation.");
  }
  if (!claim.data) return "cooldown";
  if (a.ask_first) return "waiting";
  const run = { id: claim.data as string };
  try {
    const r = await sendNow(a, c, null, `auto:${run.id}`);
    await db().from("automation_runs").update({ message_id: r.messageId, decided_at: new Date().toISOString() }).eq("id", run.id);
    await audit(a.business_id, null, "automation_sent", { automation: a.id, contact: c.id, channel: a.channel });
    return "sent";
  } catch (e) {
    await db().from("automation_runs").update({ status: "failed", reason: e instanceof HttpError ? safeLine(e.message, 200) : "Couldn't send." }).eq("id", run.id);
    return "failed";
  }
}

async function active(businessId: string, trigger: Automation["trigger"]): Promise<Automation[]> {
  return check(await db().from("automations").select(AUTOMATION).eq("business_id", businessId).eq("trigger", trigger).eq("active", true), "automations") as Automation[];
}

/** From the inbound webhooks: a customer wrote. Never throws (a webhook must still succeed). */
export async function onInbound(businessId: string, contact: Contact, isNew: boolean) {
  try {
    const fresh = await getContact(businessId, contact.id);
    const list = [...(isNew ? await active(businessId, "new_contact") : []), ...(await active(businessId, "inbound_message"))];
    for (const a of list) await runFor(a, fresh);
  } catch (e) {
    console.error("automation on inbound failed:", e instanceof HttpError ? e.code : e instanceof Error ? e.name : "unknown");
  }
}

/* ── GET|POST /api/cron/automations: the scheduler's "quiet customers" pass ──────── */
export async function cronAutomations(req: Request) {
  const secret = env().CRON_SECRET;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!secret || !got || !safeEqual(got, secret)) return new Response("Forbidden", { status: 403, headers: { "cache-control": "no-store" } });
  // New mail in linked mailboxes first, so inbound automations see it.
  const started = Date.now();
  // The whole run has about 240 seconds: up to half for new mail, the rest for quiet customers.
  const mail = await syncAllMailboxes(120_000).catch(() => 0);
  const list = check(await db().from("automations").select(AUTOMATION).eq("trigger", "quiet_days").eq("active", true).order("updated_at", { ascending: true }).limit(500), "automations") as Automation[];
  const tally = { mail, automations: list.length, sent: 0, waiting: 0, skipped: 0, failed: 0 };
  for (const a of list) {
    if (Date.now() - started > 240_000) break; // leave time to answer; the next run picks up the rest
    const { data, error } = await db().rpc("quiet_contacts_for", { p_automation: a.id, p_days: a.quiet_days ?? 30, p_cooldown_days: a.cooldown_days, p_limit: 100 });
    if (error) continue;
    for (const id of (data ?? []) as string[]) {
      const c = await getContact(a.business_id, id).catch(() => null);
      if (!c) continue;
      const r = await runFor(a, c);
      if (r !== "cooldown") tally[r]++;
    }
  }
  return new Response(JSON.stringify(tally), { status: 200, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

/* ── POST /api/automations: create or change one ─────────────────────────────────── */
const automationBody = z
  .object({
    businessId: uuid,
    id: uuid.optional(),
    name: z.string().trim().min(1).max(80),
    trigger: z.enum(["new_contact", "inbound_message", "quiet_days"]),
    quietDays: z.number().int().min(7).max(365).optional(),
    channel: z.enum(["email", "whatsapp"]),
    subject: z.string().trim().max(200).optional(),
    body: z.string().trim().max(2000).default(""),
    templateName: z.string().regex(/^[a-z0-9_]{1,120}$/).optional().or(z.literal("")),
    templateLanguage: z.string().regex(/^[a-z]{2,3}(_[A-Z]{2})?$/).optional().or(z.literal("")),
    askFirst: z.boolean().default(true),
    active: z.boolean().default(false),
    cooldownDays: z.number().int().min(1).max(365).default(30),
  })
  .refine((b) => b.trigger !== "quiet_days" || b.quietDays, { message: "Say how many quiet days." })
  .refine((b) => b.body || (b.channel === "whatsapp" && b.templateName), { message: "Write the message." });

export async function saveAutomation(req: Request) {
  const user = await requireUser(req);
  await rateLimit(`auto:${user.id}`, 60, 3600);
  const b = automationBody.parse(parseJson(await readBody(req, 16_384)));
  await requireArea(user.id, b.businessId, "automations", "edit");
  const row = {
    business_id: b.businessId,
    name: safeLine(b.name, 80),
    trigger: b.trigger,
    quiet_days: b.trigger === "quiet_days" ? b.quietDays : null,
    channel: b.channel,
    subject: b.channel === "email" ? safeLine(b.subject ?? "", 200) || null : null,
    body: b.body,
    template_name: b.channel === "whatsapp" ? b.templateName || null : null,
    template_language: b.channel === "whatsapp" && b.templateName ? b.templateLanguage || "en" : null,
    ask_first: b.askFirst,
    active: b.active,
    cooldown_days: b.cooldownDays,
    updated_at: new Date().toISOString(),
  };
  let id = b.id;
  if (id) {
    const res = check(await db().from("automations").update(row).eq("id", id).eq("business_id", b.businessId).select("id"), "automation") as unknown[];
    if (!res.length) throw new HttpError(404, "not_found", "That automation isn't in this brand.");
  } else {
    const { count } = await db().from("automations").select("id", { count: "exact", head: true }).eq("business_id", b.businessId);
    if ((count ?? 0) >= 50) throw new HttpError(409, "too_many", "A brand can have up to 50 automations.");
    id = (check(await db().from("automations").insert({ ...row, created_by: user.id }).select("id").single(), "automation") as { id: string }).id;
  }
  await audit(b.businessId, user.id, b.id ? "automation_changed" : "automation_created", { automation: id, active: b.active, trigger: b.trigger, channel: b.channel });
  return json(req, { ok: true, id });
}

const deleteBody = z.object({ businessId: uuid, id: uuid });
export async function deleteAutomation(req: Request) {
  const user = await requireUser(req);
  await rateLimit(`auto:${user.id}`, 60, 3600);
  const b = deleteBody.parse(parseJson(await readBody(req, 2048)));
  await requireArea(user.id, b.businessId, "automations", "edit");
  check(await db().from("automations").delete().eq("id", b.id).eq("business_id", b.businessId), "automation");
  await audit(b.businessId, user.id, "automation_deleted", { automation: b.id });
  return json(req, { ok: true });
}

/* ── POST /api/automations/decide: an approval answered ──────────────────────────── */
const decideBody = z.object({ businessId: uuid, runId: uuid, decision: z.enum(["send", "decline"]) });
export async function decide(req: Request) {
  const user = await requireUser(req);
  await rateLimit(`decide:${user.id}`, 120, 3600);
  const b = decideBody.parse(parseJson(await readBody(req, 2048)));
  await requireArea(user.id, b.businessId, "automations", "edit");
  // Claim the approval first, so two people (or two taps) can't both send it.
  const claimed = check(
    await db()
      .from("automation_runs")
      .update({ status: b.decision === "send" ? "sent" : "declined", decided_at: new Date().toISOString(), decided_by: user.id })
      .eq("id", b.runId)
      .eq("business_id", b.businessId)
      .eq("status", "waiting")
      .select("id, automation_id, contact_id"),
    "run",
  ) as { id: string; automation_id: string; contact_id: string }[];
  if (!claimed.length) throw new HttpError(409, "already_decided", "Someone already answered this one.");
  const run = claimed[0]!;
  if (b.decision === "decline") {
    await audit(b.businessId, user.id, "automation_declined", { run: run.id });
    return json(req, { ok: true, status: "declined" });
  }
  const a = check(await db().from("automations").select(AUTOMATION).eq("id", run.automation_id).eq("business_id", b.businessId).single(), "automation") as Automation;
  const c = await getContact(b.businessId, run.contact_id);
  if (!a.active) {
    await db().from("automation_runs").update({ status: "skipped", reason: "The automation was switched off." }).eq("id", run.id);
    throw new HttpError(409, "not_allowed_now", "Not sent: this automation was switched off.");
  }
  // The rules may have changed since it was queued (the 24-hour window, a "stop").
  const no = await blocker(a, c);
  if (no) {
    await db().from("automation_runs").update({ status: "skipped", reason: no.reason }).eq("id", run.id);
    throw new HttpError(409, "not_allowed_now", `Not sent: ${no.reason}`);
  }
  try {
    const r = await sendNow(a, c, user.id, `auto:${run.id}`);
    await db().from("automation_runs").update({ message_id: r.messageId }).eq("id", run.id);
    await audit(b.businessId, user.id, "automation_approved", { run: run.id, channel: a.channel });
    return json(req, { ok: true, status: "sent", conversationId: r.conversationId });
  } catch (e) {
    await db().from("automation_runs").update({ status: "failed", reason: e instanceof HttpError ? safeLine(e.message, 200) : "Couldn't send." }).eq("id", run.id);
    throw e;
  }
}

/* ── POST /api/contacts: add a customer by hand ──────────────────────────────────── */
const contactBody = z
  .object({
    businessId: uuid,
    name: z.string().trim().max(120).optional(),
    email: z.string().trim().max(254).optional(),
    phone: z.string().trim().max(24).optional(),
    whatsappOptIn: z.boolean().default(false),
  })
  .refine((b) => b.email || b.phone, { message: "Add an email or a phone number." });

export async function addContact(req: Request) {
  const user = await requireUser(req);
  await rateLimit(`contact:${user.id}`, 120, 3600);
  const b = contactBody.parse(parseJson(await readBody(req, 4096)));
  await requireArea(user.id, b.businessId, "customers", "edit");
  const email = b.email ? normalizeEmail(b.email) : null;
  if (b.email && !email) throw new HttpError(422, "bad_email", "That email address doesn't look right.");
  const phone = b.phone ? normalizePhone(b.phone) : null;
  if (b.phone && !phone) throw new HttpError(422, "bad_phone", "That phone number doesn't look right. Include the country code if it's not Indian.");
  const c = await upsertContact(b.businessId, { email, phone, name: b.name ? safeLine(b.name, 120) : null, createdBy: user.id });
  // A contact found by phone may still need the email (or the other way round).
  const patch: Record<string, string> = {};
  if (email && !c.email) patch.email = email;
  if (phone && !c.phone) patch.phone = phone;
  if (Object.keys(patch).length) {
    const up = await db().from("contacts").update(patch).eq("id", c.id);
    if (up.error?.code === "23505") throw new HttpError(409, "duplicate", "Another customer already has that email or number.");
  }
  if (b.whatsappOptIn && phone) {
    await setOptIn(c.id);
    await audit(b.businessId, user.id, "whatsapp_opt_in_recorded", { contact: c.id });
  }
  await audit(b.businessId, user.id, c.created ? "contact_added" : "contact_updated", { contact: c.id });
  if (c.created) {
    const fresh = await getContact(b.businessId, c.id);
    for (const a of await active(b.businessId, "new_contact")) await runFor(a, fresh).catch(() => undefined);
  }
  return json(req, { ok: true, id: c.id, created: Boolean(c.created) });
}

/** Mark a customer's preferences (from the Customers screen). */
const prefsBody = z.object({ businessId: uuid, contactId: uuid, whatsappOptIn: z.boolean().optional(), emailOptOut: z.boolean().optional() });
export async function contactPrefs(req: Request) {
  const user = await requireUser(req);
  await rateLimit(`contact:${user.id}`, 120, 3600);
  const b = prefsBody.parse(parseJson(await readBody(req, 2048)));
  const m = await requireArea(user.id, b.businessId, "customers", "edit");
  const c = await getContact(b.businessId, b.contactId);
  // A customer who said stop to email gets email again only if the owner says so.
  if (b.emailOptOut === false && c.email_opt_out && m.role !== "owner") throw new HttpError(403, "owner_only", "This customer asked for no more emails. Only the owner can switch email back on.");
  const patch: Record<string, unknown> = {};
  if (b.whatsappOptIn !== undefined) Object.assign(patch, b.whatsappOptIn ? { whatsapp_opt_in: true, opt_in_at: new Date().toISOString() } : { whatsapp_opt_in: false, opt_in_at: null });
  if (b.emailOptOut !== undefined) patch.email_opt_out = b.emailOptOut;
  if (Object.keys(patch).length) check(await db().from("contacts").update(patch).eq("id", c.id), "contact");
  await audit(b.businessId, user.id, "contact_prefs", { contact: c.id, ...b, businessId: undefined, contactId: undefined });
  return json(req, { ok: true });
}

