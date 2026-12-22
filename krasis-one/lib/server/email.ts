import "server-only";
import { Resend } from "resend";
import { env, ready } from "./env";
import { HttpError } from "./http";
import { safeLine } from "./phone";

let client: Resend | null = null;
function resend(): Resend {
  if (!ready.email()) throw new HttpError(503, "email_off", "Email isn't set up on the server yet.");
  client ??= new Resend(env().RESEND_API_KEY);
  return client;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Plain text in, simple safe HTML out (everything escaped; line breaks kept). */
export function textToHtml(text: string): string {
  return `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:15px;line-height:1.55;color:#1c1a1b">${escapeHtml(text).replace(/\r?\n/g, "<br>")}</div>`;
}

export type OutgoingEmail = {
  businessName: string;
  businessId: string;
  to: string;
  subject: string;
  text: string;
  replyTo?: string | null;
  attachment?: { filename: string; content: string } | null;
  idempotencyKey: string;
};

/** Send one email. The From address is fixed by the server; only its display name is the business's. */
export async function sendEmail(m: OutgoingEmail): Promise<string> {
  const name = safeLine(m.businessName, 80).replace(/["<>\\]/g, "") || "Krasis One";
  const { data, error } = await resend().emails.send(
    {
      from: `"${name}" <${env().EMAIL_FROM}>`,
      to: [m.to],
      subject: safeLine(m.subject, 200),
      text: m.text,
      html: textToHtml(m.text),
      replyTo: m.replyTo ?? undefined,
      attachments: m.attachment ? [{ filename: m.attachment.filename, content: m.attachment.content, contentType: "application/pdf" }] : undefined,
      tags: [{ name: "business", value: m.businessId }],
    },
    { idempotencyKey: m.idempotencyKey },
  );
  if (error || !data) {
    console.error("email send failed:", error?.name ?? "unknown");
    throw new HttpError(502, "email_failed", "The email service didn't accept that email. Check the address and try again.");
  }
  return data.id;
}

/** Check a Resend webhook's signature (Svix) and timestamp, then return its event. */
export function verifyEmailWebhook(raw: string, headers: Headers) {
  const secret = env().RESEND_WEBHOOK_SECRET;
  if (!secret || !env().RESEND_API_KEY) throw new HttpError(503, "email_off", "Email webhooks aren't set up.");
  const id = headers.get("svix-id") ?? headers.get("webhook-id");
  const timestamp = headers.get("svix-timestamp") ?? headers.get("webhook-timestamp");
  const signature = headers.get("svix-signature") ?? headers.get("webhook-signature");
  if (!id || !timestamp || !signature) throw new HttpError(401, "bad_signature", "Unsigned request.");
  try {
    return new Resend(env().RESEND_API_KEY).webhooks.verify({ payload: raw, headers: { id, timestamp, signature }, webhookSecret: secret });
  } catch {
    throw new HttpError(401, "bad_signature", "Signature check failed.");
  }
}

/**
 * Mail no person wrote: out-of-office and other auto-replies, newsletters and lists, bounces
 * and no-reply senders. It still lands in the inbox, but automations never answer it, so a
 * brand can't email every newsletter in a freshly linked mailbox or loop with an auto-responder.
 */
export function isAutomatic(from: string, headers: (name: string) => string | undefined): boolean {
  const auto = (headers("auto-submitted") ?? "").trim().toLowerCase();
  if (auto && auto !== "no") return true;
  if (/^(bulk|list|junk|auto_reply)$/i.test((headers("precedence") ?? "").trim())) return true;
  if (headers("list-id") || headers("list-unsubscribe") || headers("x-autoreply") || headers("x-autorespond")) return true;
  return /^(no-?reply|do-?not-?reply|mailer-daemon|postmaster|bounces?|notifications?)([+.-].*)?@/i.test(from.trim());
}


/**
 * True when the receiving server's checks say the sender's domain did NOT send this mail
 * (a forged From). Missing results count as unknown, not forged.
 */
export function failedSenderCheck(headers: (name: string) => string | undefined): boolean {
  const ar = (headers("authentication-results") ?? "").toLowerCase();
  if (!ar) return false;
  if (/\bdmarc=pass\b/.test(ar)) return false;
  if (/\bdmarc=fail\b/.test(ar)) return true;
  return /\bspf=(fail|softfail)\b/.test(ar) && !/\bdkim=pass\b/.test(ar);
}

/** A received email's text (fetched from Resend; webhooks carry only its envelope), and whether a
 *  person wrote it (`auto`) and whether its sender failed the receiving server's checks (`forged`). */
export async function receivedEmailText(emailId: string): Promise<{ text: string; subject: string; auto: boolean; forged: boolean }> {
  const { data, error } = await resend().emails.receiving.get(emailId);
  if (error || !data) throw new HttpError(502, "email_fetch_failed", "Couldn't fetch the received email.");
  const text = data.text ?? (data.html ? htmlToText(data.html) : "");
  const hdrs = Object.fromEntries(Object.entries(data.headers ?? {}).map(([k, v]) => [k.toLowerCase(), String(v)]));
  const header = (name: string) => hdrs[name];
  return { text: stripQuoted(text).slice(0, 20000) || "(no text)", subject: data.subject ?? "", auto: isAutomatic(/<([^>]+)>/.exec(data.from ?? "")?.[1] ?? data.from ?? "", header), forged: failedSenderCheck(header) };
}

function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Drop the quoted earlier thread from a reply ("On … wrote:" and "> " lines). */
export function stripQuoted(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const cut = lines.findIndex((l, i) => /^On .{4,200} wrote:$/.test(l.trim()) || (/^>/.test(l) && lines.slice(i).every((x) => !x.trim() || /^>/.test(x))));
  return (cut > 0 ? lines.slice(0, cut) : lines).join("\n").trim();
}
