/**
 * Reads an incoming email and decides whether it is an order or a payment the brand received,
 * and for how much. Pure: no database, no network (unit-tested in order-mail.test.ts).
 *
 * Known senders (payment services, online stores, food delivery) are trusted to say what the
 * email is. Any other email that looks like an order or payment with an amount is kept for the
 * owner to check: it doesn't count until they confirm it.
 */

export type MailOrder = {
  /** Which kind of row this becomes: Razorpay and Shopify emails share numbers with their webhooks. */
  source: "email" | "razorpay" | "shopify";
  channel: string;
  /** The order or payment number when the email has one, so the same order is counted once. */
  ref: string | null;
  amountPaise: number;
  status: "paid" | "pending" | "refunded";
  needsCheck: boolean;
  customerName: string | null;
  summary: string;
};

type Known = { channel: string; kind: "payment" | "store" | "food"; domains: RegExp };

const KNOWN: Known[] = [
  { channel: "Razorpay", kind: "payment", domains: /(^|\.)razorpay\.com$/ },
  { channel: "PhonePe", kind: "payment", domains: /(^|\.)phonepe\.com$/ },
  { channel: "Paytm", kind: "payment", domains: /(^|\.)paytm\.(com|in)$/ },
  { channel: "Instamojo", kind: "payment", domains: /(^|\.)instamojo\.com$/ },
  { channel: "Cashfree", kind: "payment", domains: /(^|\.)cashfree\.com$/ },
  { channel: "PayU", kind: "payment", domains: /(^|\.)payu\.(in|com)$/ },
  { channel: "Shopify", kind: "store", domains: /(^|\.)shopify\.com$/ },
  { channel: "Wix", kind: "store", domains: /(^|\.)wix(\.com|mail\.com)$/ },
  { channel: "Dukaan", kind: "store", domains: /(^|\.)(mydukaan\.io|dukaan\.app)$/ },
  { channel: "Swiggy", kind: "food", domains: /(^|\.)swiggy\.(in|com)$/ },
  { channel: "Zomato", kind: "food", domains: /(^|\.)zomato\.com$/ },
];

// ₹ 1,23,456.50 · Rs. 499 · INR 2,000.00 · 499.00 INR
const AMOUNT = /(?:₹|\bRs\.?|\bINR)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)|\b([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:INR|₹)/gi;
const TOTAL_WORDS = /\b(grand total|order total|total amount|amount paid|amount received|total paid|total|amount|paid|received)\b/i;

const NOT_AN_ORDER = /\b(payout|settlement|settled|statement|invoice due|payment due|due date|overdue|reminder|failed|declined|unsuccessful|otp|verify|kyc|subscription renew|your bill|offer|% off|cashback|sale ends|newsletter)\b/i;
const REFUND = /\b(refund(ed)?|reversed|chargeback)\b/i;
const CANCELLED = /\b(cancel+ed|cancellation)\b/i;
const ORDERISH = /\b(new order|order (?:#|no\.?|number|id|placed|received|confirmed)|you(?:'|’)ve (?:got|received) (?:a )?(?:new )?(?:order|payment)|payment (?:received|successful|captured|of)|received (?:a )?payment|paid you|has paid|purchase)\b/i;

const toPaise = (s: string): number | null => {
  const n = Number(s.replace(/,/g, ""));
  if (!Number.isFinite(n) || n <= 0 || n >= 1e11) return null;
  return Math.round(n * 100);
};

function amounts(line: string): number[] {
  const out: number[] = [];
  for (const m of line.matchAll(AMOUNT)) {
    const p = toPaise(m[1] ?? m[2] ?? "");
    if (p !== null) out.push(p);
  }
  return out;
}

/** The order's amount: the subject first, then a "total" line, then the first amount anywhere. */
export function pickAmount(subject: string, text: string): number | null {
  const s = amounts(subject);
  if (s.length) return s[0]!;
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 400);
  // "Grand total" beats "Total", which beats "Amount"; the last matching line wins inside a rank
  // (subtotals come before totals).
  for (const word of [/grand total|order total|total amount|total paid|amount paid|amount received/i, /\btotal\b/i, /\b(amount|paid|received)\b/i]) {
    let found: number | null = null;
    for (let i = 0; i < lines.length; i++) {
      if (!word.test(lines[i]!)) continue;
      const here = amounts(lines[i]!);
      const next = here.length ? here : i + 1 < lines.length && !TOTAL_WORDS.test(lines[i + 1]!) ? amounts(lines[i + 1]!) : [];
      if (next.length) found = next[next.length - 1]!;
    }
    if (found !== null) return found;
  }
  const any = amounts(lines.join("\n"));
  return any[0] ?? null;
}

function refOf(channel: string, subject: string, text: string): string | null {
  const all = `${subject}\n${text}`;
  if (channel === "Razorpay") return all.match(/\b(pay_[A-Za-z0-9]{8,30})\b/)?.[1] ?? null;
  const m = all.match(/\border\s*(?:#|no\.?|number|id)?\s*[:#]?\s*([A-Z0-9][A-Z0-9-]{2,30})\b/i) ?? all.match(/#\s?([0-9]{3,12})\b/);
  return m ? (m[1]!.startsWith("#") ? m[1]! : channel === "Shopify" ? `#${m[1]}` : m[1]!) : null;
}

function customerOf(subject: string, text: string): string | null {
  const m = subject.match(/\b(?:placed by|from)\s+([A-Z][\p{L}.' -]{1,60}?)\s*(?:$|[|(,—-])/u) ?? text.match(/\b(?:customer(?: name)?|name|billed to|paid by)\s*[:\-]\s*([\p{L}.' -]{2,60})/iu);
  return m ? m[1]!.trim().slice(0, 120) : null;
}

/**
 * Is this email an order or a payment? `from` is the sender address; `brandAddresses` are the
 * brand's own addresses (mail the brand sent itself never counts).
 */
export function readOrderMail(input: { from: string; subject: string | null; text: string; brandAddresses?: string[] }): MailOrder | null {
  const from = input.from.trim().toLowerCase();
  if (!from.includes("@") || input.brandAddresses?.some((a) => a.toLowerCase() === from)) return null;
  const domain = from.split("@")[1]!;
  const subject = (input.subject ?? "").slice(0, 300);
  const text = input.text.slice(0, 20_000);
  const head = `${subject}\n${text.slice(0, 1500)}`;
  const known = KNOWN.find((k) => k.domains.test(domain));

  if (NOT_AN_ORDER.test(subject)) return null;
  if (!known && !ORDERISH.test(head)) return null;
  if (known && known.kind === "food" && !/\border\b/i.test(subject)) return null;
  if (known && known.kind === "store" && !/\border\b/i.test(head)) return null;
  if (known && known.kind === "payment" && !/\b(payment|paid|received|refund)\b/i.test(head)) return null;

  const amountPaise = pickAmount(subject, text);
  if (amountPaise === null) return null;
  const refunded = REFUND.test(subject);
  if (CANCELLED.test(subject)) return null;
  // An unknown sender's refund is too easy to misread: leave it out.
  if (refunded && !known) return null;

  const channel = known?.channel ?? "Email";
  const source: MailOrder["source"] = channel === "Razorpay" ? "razorpay" : channel === "Shopify" ? "shopify" : "email";
  const ref = refOf(channel, subject, text);
  return {
    source: source !== "email" && !ref ? "email" : source,
    channel,
    ref,
    amountPaise,
    status: refunded ? "refunded" : "paid",
    needsCheck: !known,
    customerName: customerOf(subject, text),
    summary: subject || text.split(/\r?\n/).find((l) => l.trim())?.trim().slice(0, 300) || channel,
  };
}
