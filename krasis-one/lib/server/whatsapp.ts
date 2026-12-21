import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env, ready } from "./env";
import { HttpError } from "./http";

/** Constant-time string comparison (no early exit that leaks how much matched). */
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Meta signs every webhook: X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(raw body, app secret). */
export function verifyMetaSignature(raw: string, header: string | null, secret: string): boolean {
  if (!header || !/^sha256=[0-9a-f]{64}$/.test(header)) return false;
  const expected = "sha256=" + createHmac("sha256", secret).update(raw, "utf8").digest("hex");
  return safeEqual(header, expected);
}

const graph = (path: string) => `${env().GRAPH_API_BASE.replace(/\/$/, "")}/${env().GRAPH_API_VERSION}/${path}`;

async function call(path: string, init?: RequestInit): Promise<unknown> {
  if (!ready.whatsapp()) throw new HttpError(503, "whatsapp_off", "WhatsApp isn't set up on the server yet.");
  const res = await fetch(graph(path), {
    ...init,
    headers: { authorization: `Bearer ${env().WHATSAPP_TOKEN}`, "content-type": "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: { code?: number; message?: string } };
  if (!res.ok) {
    const code = body.error?.code;
    console.error("whatsapp api error:", res.status, code ?? "");
    // A few errors the owner can act on; everything else stays generic.
    if (code === 131047) throw new HttpError(409, "window_closed", "It's been over 24 hours since this customer wrote. Send an approved template instead.");
    if (code === 131026 || code === 131030) throw new HttpError(422, "not_on_whatsapp", "That number can't receive WhatsApp messages.");
    if (code === 132001) throw new HttpError(422, "bad_template", "That template doesn't exist or isn't approved yet.");
    if (code === 190) throw new HttpError(503, "whatsapp_token", "The server's WhatsApp access has expired.");
    throw new HttpError(502, "whatsapp_failed", "WhatsApp didn't accept that message.");
  }
  return body;
}

const sent = z.object({ messages: z.array(z.object({ id: z.string().max(200) })).min(1) });

export async function sendText(phoneNumberId: string, to: string, body: string): Promise<string> {
  const r = sent.parse(await call(`${phoneNumberId}/messages`, { method: "POST", body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { body, preview_url: false } }) }));
  return r.messages[0]!.id;
}

export async function sendTemplate(phoneNumberId: string, to: string, t: { name: string; language: string; params: string[] }): Promise<string> {
  const template = {
    name: t.name,
    language: { code: t.language },
    ...(t.params.length ? { components: [{ type: "body", parameters: t.params.map((text) => ({ type: "text", text })) }] } : {}),
  };
  const r = sent.parse(await call(`${phoneNumberId}/messages`, { method: "POST", body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, type: "template", template }) }));
  return r.messages[0]!.id;
}

/** Confirms the server's token can send from this number, and returns how it displays. */
export async function lookupNumber(phoneNumberId: string): Promise<{ display: string; name: string | null }> {
  const r = z
    .object({ display_phone_number: z.string().max(40), verified_name: z.string().max(200).optional() })
    .parse(await call(`${phoneNumberId}?fields=display_phone_number,verified_name`));
  return { display: r.display_phone_number, name: r.verified_name ?? null };
}

/* ── Webhook payload (only the parts we use; anything unexpected is ignored) ── */

const message = z.object({
  from: z.string().regex(/^[0-9]{6,20}$/),
  id: z.string().max(200),
  timestamp: z.string().regex(/^[0-9]{1,12}$/),
  type: z.string().max(40),
  text: z.object({ body: z.string() }).optional(),
  button: z.object({ text: z.string() }).optional(),
  interactive: z.object({ button_reply: z.object({ title: z.string() }).optional(), list_reply: z.object({ title: z.string() }).optional() }).optional(),
  image: z.object({ caption: z.string().optional() }).optional(),
  video: z.object({ caption: z.string().optional() }).optional(),
  document: z.object({ caption: z.string().optional(), filename: z.string().optional() }).optional(),
});
const status = z.object({
  id: z.string().max(200),
  status: z.enum(["sent", "delivered", "read", "failed"]),
  errors: z.array(z.object({ code: z.number().optional(), title: z.string().optional() })).optional(),
});
const change = z.object({
  field: z.string(),
  value: z.object({
    metadata: z.object({ phone_number_id: z.string().regex(/^[0-9]{5,30}$/) }),
    contacts: z.array(z.object({ wa_id: z.string(), profile: z.object({ name: z.string().max(200) }).optional() })).optional(),
    messages: z.array(z.unknown()).optional(),
    statuses: z.array(z.unknown()).optional(),
  }),
});
const payload = z.object({ object: z.literal("whatsapp_business_account"), entry: z.array(z.object({ changes: z.array(z.unknown()) })) });

export type Inbound = { phoneNumberId: string; from: string; name: string | null; id: string; at: Date; text: string };
export type StatusUpdate = { phoneNumberId: string; id: string; status: "sent" | "delivered" | "read" | "failed"; error: string | null };

function describe(m: z.infer<typeof message>): string {
  if (m.text) return m.text.body;
  if (m.button) return m.button.text;
  if (m.interactive?.button_reply) return m.interactive.button_reply.title;
  if (m.interactive?.list_reply) return m.interactive.list_reply.title;
  const cap = m.image?.caption ?? m.video?.caption ?? m.document?.caption;
  const label = { image: "Photo", video: "Video", audio: "Voice note", document: m.document?.filename ? `File: ${m.document.filename}` : "File", sticker: "Sticker", location: "Location", contacts: "Contact card" }[m.type] ?? "Message";
  return cap ? `[${label}] ${cap}` : `[${label}]`;
}

/** Pull inbound messages and delivery statuses out of a webhook body; skips anything malformed. */
export function parseWebhook(body: unknown): { inbound: Inbound[]; statuses: StatusUpdate[] } {
  const out = { inbound: [] as Inbound[], statuses: [] as StatusUpdate[] };
  const p = payload.safeParse(body);
  if (!p.success) return out;
  for (const e of p.data.entry)
    for (const c of e.changes) {
      const ch = change.safeParse(c);
      if (!ch.success || ch.data.field !== "messages") continue;
      const v = ch.data.value;
      const pid = v.metadata.phone_number_id;
      for (const raw of v.messages ?? []) {
        const m = message.safeParse(raw);
        if (!m.success) continue;
        const name = v.contacts?.find((x) => x.wa_id === m.data.from)?.profile?.name ?? null;
        out.inbound.push({ phoneNumberId: pid, from: m.data.from, name, id: m.data.id, at: new Date(Number(m.data.timestamp) * 1000), text: describe(m.data).slice(0, 4096) });
      }
      for (const raw of v.statuses ?? []) {
        const s = status.safeParse(raw);
        if (!s.success) continue;
        out.statuses.push({ phoneNumberId: pid, id: s.data.id, status: s.data.status, error: s.data.errors?.[0]?.title?.slice(0, 200) ?? null });
      }
    }
  return out;
}
