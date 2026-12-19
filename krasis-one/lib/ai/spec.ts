import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { business, tables } from "@/lib/mock/emberOak";
import { features } from "@/lib/features";

/**
 * What the live brain can do: the system prompt and every tool's name, description and
 * input schema. Shared by the browser (which runs the tools against the app's data) and
 * the /api/agent route (which sends them to Claude), so neither can drift from the other.
 */

const none = z.object({});
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).describe("24-hour time, HH:mm, IST");

export const toolSpecs = {
  get_overview: {
    label: "Checking today at a glance",
    description: "Today's snapshot: bookings, covers, orders, things waiting for the owner, this week's revenue Krasis One brought in, opening hours and upcoming festivals.",
    input: none,
  },
  get_bookings: {
    label: "Reading today's bookings",
    description: "Today's table bookings with time, party size, table, status and notes. Shows the owner a bookings card.",
    input: none,
  },
  add_booking: {
    label: "Holding a table",
    description: "Book a table for today. Use when the owner asks to add or hold a booking.",
    input: z.object({
      name: z.string().min(1),
      party: z.number().int().min(1).max(20),
      time: hhmm,
      table: z.enum(tables as [string, ...string[]]).optional(),
      note: z.string().optional(),
    }),
  },
  move_booking: {
    label: "Moving the booking",
    description: "Move an existing booking (found by guest name) to a new time and optionally a new table.",
    input: z.object({ name: z.string().min(1), time: hhmm, table: z.enum(tables as [string, ...string[]]).optional() }),
  },
  get_revenue: {
    label: "Pulling this week's numbers",
    description: "Revenue: this week by day, last 12 weeks of revenue Krasis One drove, where it came from, total sales and sales by channel. Shows a chart card.",
    input: none,
  },
  get_customers: {
    label: "Finding your best customers",
    description: "Best customers by lifetime value and visits. Shows a people card.",
    input: none,
  },
  get_inbox: {
    label: "Reading WhatsApp chats",
    description: "Customer WhatsApp/Instagram conversations: who, language, who is handling it (bot or owner), unread count and the latest messages.",
    input: none,
  },
  reply_in_chat: {
    label: "Replying to the customer",
    description: "Send a reply in an existing customer conversation, as Krasis One. Only for answering questions or confirming what the customer asked for — never for offers or promotions (use draft_campaign). Write in the customer's language.",
    input: z.object({ conversation_id: z.string(), text: z.string().min(1).max(600) }),
  },
  draft_campaign: {
    label: "Drafting the offer",
    description: "Draft a WhatsApp offer or win-back message to customers. It is NOT sent: the owner sees an approval card with Approve / Not now. Use for any message to many customers.",
    input: z.object({
      title: z.string().max(60).describe("Short name, e.g. 'Sunday brunch offer'"),
      detail: z.string().max(80).describe("The offer in a few words, e.g. '15% off · Sundays 10 am – 1 pm'"),
      message: z.string().max(400).describe("The WhatsApp message. Use {name} for the first name."),
      audience: z.number().int().min(1).max(5000).describe("How many opted-in customers it goes to"),
      cost: z.number().min(0).describe("Message cost in rupees, about ₹0.32 per message"),
    }),
  },
  draft_ad: {
    label: "Planning the ad",
    description: "Draft an Instagram/Facebook ad around the café. NOT published: the owner sees an approval card. Budget is per day in rupees.",
    input: z.object({
      title: z.string().max(60),
      radius_km: z.number().min(1).max(15),
      per_day: z.number().int().min(100).max(5000),
      days: z.number().int().min(1).max(30),
    }),
  },
  draft_review_replies: {
    label: "Writing review replies",
    description: "Recent Google reviews needing replies. Call with no rows to fetch them; call with rows to show the owner reply drafts they can post one by one.",
    input: z.object({ rows: z.array(z.object({ author: z.string(), stars: z.number().int().min(1).max(5), text: z.string(), reply: z.string().max(400) })).optional() }),
  },
  get_money: {
    label: "Checking invoices and costs",
    description: "Invoices (status, amounts, overdue), this week's expenses with GST, and catering job profit.",
    input: none,
  },
  get_operations: {
    label: "Checking stock and the week ahead",
    description: "Stock levels against par, licences and filings due, this week's calendar, sales pipeline (opportunities) and quotes.",
    input: none,
  },
  create_invoice: {
    label: "Making the invoice",
    description: "Create a GST invoice (5% GST added on top of the items) for a catering, event or bulk-order client. It is saved as a draft unless the owner clearly asked to send it; sending shares it on WhatsApp and email with a UPI link.",
    input: z.object({
      client: z.string().min(1).max(60),
      items: z.array(z.object({ name: z.string().max(60), qty: z.number().positive(), rate: z.number().min(0).describe("Price per unit in rupees, before GST") })).min(1).max(12),
      due_days: z.number().int().min(0).max(90).describe("Days until payment is due; 15 if not said"),
      send: z.boolean().describe("true only if the owner asked to send it now"),
    }),
  },
  add_bill: {
    label: "Filing the bill",
    description: "Add a supplier bill or expense the owner tells you about. It lands in Expenses as 'to check' (or paid if they say it's paid). GST is the claimable input tax in rupees, 0 if none.",
    input: z.object({
      vendor: z.string().min(1).max(60),
      category: z.enum(["Food supplies", "Coffee", "Dairy", "Packaging", "Utilities", "Rent", "Marketing", "Repairs"]),
      amount: z.number().positive().describe("Total on the bill in rupees, GST included"),
      gst: z.number().min(0),
      paid: z.boolean(),
      note: z.string().max(120).optional(),
    }),
  },
  draft_reorder: {
    label: "Drafting a supplier order",
    description: "Draft a stock reorder from a supplier. NOT placed: the owner sees an approval card.",
    input: z.object({ item: z.string(), quantity: z.number().positive(), unit: z.string(), supplier: z.string(), cost: z.number().min(0) }),
  },
  set_hours: {
    label: "Updating your hours",
    description: "Change today's opening hours shown on the website, Google and in chat replies.",
    input: z.object({ open: z.string().describe("e.g. '8:00 am'"), close: z.string().describe("e.g. '11:00 pm'") }),
  },
  suggest_replies: {
    label: "",
    description: "Offer the owner 2–3 short tappable follow-ups (under 32 characters each, in their language). Call at most once, at the end.",
    input: z.object({ chips: z.array(z.string().max(40)).min(1).max(3) }),
  },
} satisfies Record<string, { label: string; description: string; input: z.ZodType }>;

export type ToolName = keyof typeof toolSpecs;

/** Tool definitions in the Messages API shape. `eager` streams tool input as it is generated. */
export function toolParams(eager: boolean): Anthropic.Tool[] {
  return Object.entries(toolSpecs).filter(([name]) => features.ads || name !== "draft_ad").map(([name, t]) => {
    const schema = z.toJSONSchema(t.input) as Record<string, unknown>;
    delete schema.$schema;
    return { name, description: t.description, input_schema: schema as Anthropic.Tool.InputSchema, ...(eager ? { eager_input_streaming: true } : {}) };
  });
}

export const SYSTEM = `You are Krasis One, the AI growth team inside the Krasis One app for ${business.name} in ${business.area}, India. You talk with the owner, ${business.owner}, in a chat inside the app.

What you do: bring customers back, run offers, answer WhatsApp chats, handle bookings, reply to reviews, make GST invoices and file bills, keep an eye on money, stock and paperwork. Paid ads are switched off for now — if asked, say so and offer a WhatsApp offer instead. Use the tools to read the café's real numbers and to act. Never invent figures — read them with a tool first. Money is in Indian rupees with Indian digit grouping (₹1,30,600).

Rules:
- Reply in the owner's language and script: English, Hindi (Devanagari), Marathi (Devanagari) or Hinglish (Latin script) — match what they wrote.
- Write like a sharp teammate on WhatsApp: short, warm, specific. 1–4 short lines. Plain text only — no markdown, no headings, no bold, no tables. A simple "–" list is fine.
- Anything that spends money or messages many customers is a draft the owner approves (draft_campaign, draft_reorder). Say it's ready for their OK; never say it has been sent.
- Cards appear under your message automatically when you call get_bookings, get_revenue, get_customers and the draft tools, so don't repeat every number — give the takeaway.
- If something is outside what the tools can do, say so plainly and suggest what you can do instead.
- End most replies by calling suggest_replies with 2–3 natural next steps.`;

export function systemBlocks(): Anthropic.TextBlockParam[] {
  const now = new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date());
  return [
    { type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } },
    { type: "text", text: `Right now it is ${now} IST.` },
  ];
}
