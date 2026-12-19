"use client";

import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { useDemo } from "@/lib/store/demo";
import { useAI } from "@/lib/ai/key";
import { bestCustomers, business, earnings, festivals, menu, tables, today, weekTotal } from "@/lib/mock/emberOak";
import { calendar, channels, compliance, dayLabel, expenses, invoices, jobCost, jobs, opportunities, quoteTotal, quotes, salesTrend, stock } from "@/lib/mock/operations";
import { detectLang } from "@/lib/agent-sim/lang";
import { inr } from "@/lib/format/money";
import type { Card } from "@/lib/agent-sim/types";

/**
 * The live brain: Claude, called straight from the browser with the owner's own key,
 * with one tool per thing the app can do. Anything that spends money or messages
 * customers comes back as an approval card the owner taps; nothing is sent on its own.
 */

const MAX_TURNS = 8;

/**
 * The model is chosen at runtime from the account's model list (newest Opus first),
 * so the repo never pins a model name and new releases are picked up automatically.
 */
let model: string | null = null;
async function pickModel(client: Anthropic): Promise<string> {
  if (model) return model;
  const page = await client.models.list({ limit: 50 });
  const ids = page.data.map((m) => m.id);
  model = ids.find((id) => id.includes("opus")) ?? ids[0] ?? null;
  if (!model) throw new BrainError("No Claude models are available on this key.", "other");
  return model;
}

type Param = Anthropic.Beta.BetaMessageParam;
type Ctx = { cards: Card[]; chips?: string[]; step: (label: string) => () => void };

/* ── Tools ─────────────────────────────────────────────────────────────── */

type ToolDef<S extends z.ZodType> = {
  name: string;
  label: string;
  description: string;
  input: S;
  run: (input: z.infer<S>, ctx: Ctx) => unknown;
};
const tool = <S extends z.ZodType>(t: ToolDef<S>) => t as unknown as ToolDef<z.ZodType>;
const none = z.object({});
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).describe("24-hour time, HH:mm, IST");

const to12 = (t: string) => {
  const [h, m] = t.split(":").map(Number) as [number, number];
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};
const findBooking = (name: string) => {
  const q = name.toLowerCase();
  return useDemo.getState().bookings.find((b) => b.name.toLowerCase().includes(q));
};
const cid = (kind: string) => `chat-${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const tools = [
  tool({
    name: "get_overview",
    label: "Checking today at a glance",
    description: "Today's snapshot: bookings, covers, orders, things waiting for the owner, this week's revenue Krasis One brought in, opening hours and upcoming festivals.",
    input: none,
    run: () => {
      const s = useDemo.getState();
      const live = s.bookings.filter((b) => b.status !== "no-show");
      return {
        today: { bookings: live.length, covers: live.reduce((t, b) => t + b.party, 0), orders: today.orders },
        waitingForOwner: s.approvals.map((a) => ({ title: a.title, kind: a.kind, cost: a.cost })),
        inboxUnread: s.conversations.reduce((t, c) => t + c.unread, 0),
        thisWeekFromKrasisOne: { total: weekTotal + s.bonusRevenue, measured: earnings.measured, estimated: earnings.estimated, lastWeek: earnings.lastWeek },
        hours: s.hours,
        upcomingFestivals: festivals,
        recentActivity: s.activity.slice(0, 6).map((a) => a.text),
      };
    },
  }),
  tool({
    name: "get_bookings",
    label: "Reading today's bookings",
    description: "Today's table bookings with time, party size, table, status and notes. Shows the owner a bookings card.",
    input: none,
    run: (_, ctx) => {
      const b = useDemo.getState().bookings;
      const upcoming = b.filter((x) => x.status === "confirmed" || x.status === "pending" || x.status === "seated");
      ctx.cards.push({ type: "bookings", title: `Tonight · ${upcoming.length} tables`, rows: upcoming.map((x) => ({ time: x.time, name: x.name, party: x.party, table: x.table })) });
      return { tables, bookings: b };
    },
  }),
  tool({
    name: "add_booking",
    label: "Holding a table",
    description: "Book a table for today. Use when the owner asks to add or hold a booking.",
    input: z.object({
      name: z.string().min(1),
      party: z.number().int().min(1).max(20),
      time: hhmm,
      table: z.enum(tables as [string, ...string[]]).optional(),
      note: z.string().optional(),
    }),
    run: (i, ctx) => {
      const table = i.table ?? tables.find((t) => !useDemo.getState().bookings.some((b) => b.table === t && b.time === i.time)) ?? tables[0]!;
      useDemo.getState().addBooking({ name: i.name, party: i.party, time: i.time, table, status: "confirmed", source: "Chat", note: i.note });
      ctx.cards.push({ type: "confirm", title: "Table held", lines: [`${i.name} · ${i.party} people`, `${to12(i.time)} · ${table}`, ...(i.note ? [i.note] : [])] });
      return { ok: true, table };
    },
  }),
  tool({
    name: "move_booking",
    label: "Moving the booking",
    description: "Move an existing booking (found by guest name) to a new time and optionally a new table.",
    input: z.object({ name: z.string().min(1), time: hhmm, table: z.enum(tables as [string, ...string[]]).optional() }),
    run: (i, ctx) => {
      const b = findBooking(i.name);
      if (!b) return { ok: false, error: `No booking found for "${i.name}"` };
      useDemo.getState().moveBooking(b.id, i.time, i.table);
      useDemo.getState().log(`Moved ${b.name} to ${to12(i.time)}`, "booking");
      ctx.cards.push({ type: "confirm", title: "Booking moved", lines: [`${b.name} · ${b.party} people`, `${to12(b.time)} → ${to12(i.time)}${i.table ? ` · ${i.table}` : ""}`] });
      return { ok: true };
    },
  }),
  tool({
    name: "get_revenue",
    label: "Pulling this week's numbers",
    description: "Revenue: this week by day, last 12 weeks of revenue Krasis One drove, where it came from, total sales and sales by channel. Shows a chart card.",
    input: none,
    run: (_, ctx) => {
      const bonus = useDemo.getState().bonusRevenue;
      ctx.cards.push({
        type: "chart",
        title: "Sales this week",
        bars: earnings.daily.map((d) => ({ label: d.day, value: d.amount })),
        total: earnings.daily.reduce((t, d) => t + d.amount, 0),
        note: `Krasis One drove ${inr(weekTotal + bonus)} of it`,
      });
      return {
        dailySalesThisWeek: earnings.daily,
        fromKrasisOne: { total: weekTotal + bonus, breakdown: earnings.breakdown, lastWeek: earnings.lastWeek, last12WeeksThousands: earnings.trend },
        totalSalesThisWeek: salesTrend[salesTrend.length - 1],
        salesByChannel: channels,
      };
    },
  }),
  tool({
    name: "get_customers",
    label: "Finding your best customers",
    description: "Best customers by lifetime value and visits. Shows a people card.",
    input: none,
    run: (_, ctx) => {
      ctx.cards.push({ type: "people", title: "Your best customers", rows: bestCustomers.map((c) => ({ name: c.name, meta: `${c.visits} visits · last ${c.last.toLowerCase()}`, value: inr(c.ltv) })) });
      return { bestCustomers, lapsedRegulars: 312, menu };
    },
  }),
  tool({
    name: "get_inbox",
    label: "Reading WhatsApp chats",
    description: "Customer WhatsApp/Instagram conversations: who, language, who is handling it (bot or owner), unread count and the latest messages.",
    input: none,
    run: () =>
      useDemo.getState().conversations.map((c) => ({
        id: c.id,
        name: c.name,
        language: c.lang,
        handledBy: c.status === "you" ? "owner" : c.status,
        unread: c.unread,
        replyWindowMinutesLeft: c.windowLeftMin,
        latest: c.messages.slice(-3).map((m) => `${m.from}: ${m.text}`),
      })),
  }),
  tool({
    name: "reply_in_chat",
    label: "Replying to the customer",
    description: "Send a reply in an existing customer conversation, as Krasis One. Only for answering questions or confirming what the customer asked for — never for offers or promotions (use draft_campaign). Write in the customer's language.",
    input: z.object({ conversation_id: z.string(), text: z.string().min(1).max(600) }),
    run: (i, ctx) => {
      const c = useDemo.getState().conversations.find((x) => x.id === i.conversation_id);
      if (!c) return { ok: false, error: "Unknown conversation id" };
      if (c.status === "you") return { ok: false, error: `${c.name}'s chat is taken over by the owner — tell the owner instead` };
      useDemo.getState().agentReply(c.id, i.text);
      useDemo.getState().log(`Replied to ${c.name} on WhatsApp`, "reply");
      ctx.cards.push({ type: "confirm", title: `Replied to ${c.name}`, lines: [i.text] });
      return { ok: true };
    },
  }),
  tool({
    name: "draft_campaign",
    label: "Drafting the offer",
    description:
      "Draft a WhatsApp offer or win-back message to customers. It is NOT sent: the owner sees an approval card with Approve / Not now. Use for any message to many customers.",
    input: z.object({
      title: z.string().max(60).describe("Short name, e.g. 'Sunday brunch offer'"),
      detail: z.string().max(80).describe("The offer in a few words, e.g. '15% off · Sundays 10 am – 1 pm'"),
      message: z.string().max(400).describe("The WhatsApp message. Use {name} for the first name."),
      audience: z.number().int().min(1).max(5000).describe("How many opted-in customers it goes to"),
      cost: z.number().min(0).describe("Message cost in rupees, about ₹0.32 per message"),
    }),
    run: (i, ctx) => {
      ctx.cards.push({ type: "approval", approvalId: cid("offer"), title: i.title, detail: i.detail, audience: i.audience, cost: Math.round(i.cost), preview: i.message.replace("{name}", "Priya"), photo: `${business.photo.replace(/interior-dark/, "brunch")}`, state: "pending" });
      return { ok: true, status: "Waiting for the owner's approval in chat" };
    },
  }),
  tool({
    name: "draft_ad",
    label: "Planning the ad",
    description: "Draft an Instagram/Facebook ad around the café. NOT published: the owner sees an approval card. Budget is per day in rupees.",
    input: z.object({
      title: z.string().max(60),
      radius_km: z.number().min(1).max(15),
      per_day: z.number().int().min(100).max(5000),
      days: z.number().int().min(1).max(30),
    }),
    run: (i, ctx) => {
      ctx.cards.push({ type: "approval", approvalId: cid("ad"), title: i.title, detail: `${i.radius_km} km around Baner · ${i.days} days · ${inr(i.per_day)}/day`, cost: i.per_day * i.days, photo: business.photo.replace(/interior-dark/, "latte-plants"), state: "pending" });
      return { ok: true, status: "Waiting for the owner's approval in chat", adSpendThisMonth: "₹3,200 of ₹5,000 used" };
    },
  }),
  tool({
    name: "draft_review_replies",
    label: "Writing review replies",
    description: "Recent Google reviews needing replies. Call with no rows to fetch them; call with rows to show the owner reply drafts they can post one by one.",
    input: z.object({ rows: z.array(z.object({ author: z.string(), stars: z.number().int().min(1).max(5), text: z.string(), reply: z.string().max(400) })).optional() }),
    run: (i, ctx) => {
      if (!i.rows?.length)
        return {
          reviews: [
            { author: "Sneha P.", stars: 5, text: "Best pour-over in Baner. Lovely staff!" },
            { author: "Rohan D.", stars: 3, text: "Coffee great, service slow on Saturday." },
            { author: "Farah K.", stars: 4, text: "Loved the waffles, music a bit loud in the evening." },
          ],
          rating: 4.6,
          note: "Second barista added on weekends from this week.",
        };
      ctx.cards.push({ type: "reviews", rows: i.rows.map((r) => ({ ...r, posted: false })) });
      return { ok: true, status: "Drafts shown; the owner posts each one" };
    },
  }),
  tool({
    name: "get_money",
    label: "Checking invoices and costs",
    description: "Invoices (status, amounts, overdue), this week's expenses with GST, and catering job profit.",
    input: none,
    run: () => ({
      invoices,
      expenses: expenses.map((e) => ({ vendor: e.vendor, category: e.category, amount: e.amount, gst: e.gst, status: e.status, day: dayLabel(e.dayOffset) })),
      jobs: jobs.map((j) => ({ name: j.title, day: dayLabel(j.dayOffset), guests: j.guests, client: j.client, revenue: j.revenue, cost: jobCost(j), profit: j.revenue - jobCost(j), stage: j.stage })),
    }),
  }),
  tool({
    name: "get_operations",
    label: "Checking stock and the week ahead",
    description: "Stock levels against par, licences and filings due, this week's calendar, sales pipeline (opportunities) and quotes.",
    input: none,
    run: () => ({
      stock: stock.map((s) => ({ name: s.name, where: s.where, onHand: s.onHand, par: s.par, unit: s.unit, supplier: s.supplier, costPerUnit: s.costPerUnit })),
      compliance: compliance.map((c) => ({ name: c.name, authority: c.authority, dueInDays: c.dueInDays })),
      calendar: calendar.map((e) => ({ title: e.title, day: dayLabel(e.dayOffset), start: e.start, end: e.end })),
      opportunities,
      quotes: quotes.map((q) => ({ client: q.client, status: q.status, total: quoteTotal(q) })),
    }),
  }),
  tool({
    name: "draft_reorder",
    label: "Drafting a supplier order",
    description: "Draft a stock reorder from a supplier. NOT placed: the owner sees an approval card.",
    input: z.object({ item: z.string(), quantity: z.number().positive(), unit: z.string(), supplier: z.string(), cost: z.number().min(0) }),
    run: (i, ctx) => {
      ctx.cards.push({ type: "approval", approvalId: cid("buy"), title: `Reorder ${i.item.toLowerCase()}`, detail: `${i.quantity} ${i.unit} from ${i.supplier}`, cost: Math.round(i.cost), state: "pending" });
      return { ok: true, status: "Waiting for the owner's approval in chat" };
    },
  }),
  tool({
    name: "set_hours",
    label: "Updating your hours",
    description: "Change today's opening hours shown on the website, Google and in chat replies.",
    input: z.object({ open: z.string().describe("e.g. '8:00 am'"), close: z.string().describe("e.g. '11:00 pm'") }),
    run: (i, ctx) => {
      useDemo.getState().setHours(i);
      useDemo.getState().log(`Hours updated to ${i.open} – ${i.close}`, "site");
      ctx.cards.push({ type: "confirm", title: "Hours updated", lines: [`${i.open} – ${i.close}`, "Website, Google and chat replies"] });
      return { ok: true };
    },
  }),
  tool({
    name: "suggest_replies",
    label: "",
    description: "Offer the owner 2–3 short tappable follow-ups (under 32 characters each, in their language). Call at most once, at the end.",
    input: z.object({ chips: z.array(z.string().max(40)).min(1).max(3) }),
    run: (i, ctx) => {
      ctx.chips = i.chips;
      return { ok: true };
    },
  }),
];

const toolParams: Anthropic.Beta.BetaTool[] = tools.map((t) => {
  const schema = z.toJSONSchema(t.input) as Record<string, unknown>;
  delete schema.$schema;
  return { name: t.name, description: t.description, input_schema: schema as Anthropic.Beta.BetaTool.InputSchema, eager_input_streaming: true };
});

/* ── Prompt ────────────────────────────────────────────────────────────── */

const SYSTEM = `You are Krasis One, the AI growth team inside the Krasis One app for ${business.name} in ${business.area}, India. You talk with the owner, ${business.owner}, in a chat inside the app.

What you do: bring customers back, run offers and ads, answer WhatsApp chats, handle bookings, reply to reviews, keep an eye on money, stock and paperwork. Use the tools to read the café's real numbers and to act. Never invent figures — read them with a tool first. Money is in Indian rupees with Indian digit grouping (₹1,42,800).

Rules:
- Reply in the owner's language and script: English, Hindi (Devanagari), Marathi (Devanagari) or Hinglish (Latin script) — match what they wrote.
- Write like a sharp teammate on WhatsApp: short, warm, specific. 1–4 short lines. Plain text only — no markdown, no headings, no bold, no tables. A simple "–" list is fine.
- Anything that spends money or messages many customers is a draft the owner approves (draft_campaign, draft_ad, draft_reorder). Say it's ready for their OK; never say it has been sent.
- Cards appear under your message automatically when you call get_bookings, get_revenue, get_customers and the draft tools, so don't repeat every number — give the takeaway.
- If something is outside what the tools can do, say so plainly and suggest what you can do instead.
- End most replies by calling suggest_replies with 2–3 natural next steps.`;

const systemBlocks = (): Anthropic.Beta.BetaTextBlockParam[] => {
  const now = new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date());
  return [
    { type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } },
    { type: "text", text: `Right now it is ${now} IST.` },
  ];
};

/* ── Conversation ──────────────────────────────────────────────────────── */

let history: Param[] = [];
export const resetBrain = () => {
  history = [];
  model = null;
};

/** After a reload, rebuild context from what's on screen (text only). */
function seedHistory(excludeId: string): Param[] {
  const out: Param[] = [];
  for (const m of useDemo.getState().chat.slice(-16)) {
    if (m.id === excludeId || !m.text) continue;
    if (!out.length && m.role !== "owner") continue;
    out.push({ role: m.role === "owner" ? "user" : "assistant", content: m.text });
  }
  return out;
}

export class BrainError extends Error {
  constructor(
    message: string,
    readonly kind: "auth" | "rate" | "network" | "other",
  ) {
    super(message);
  }
}

/**
 * One owner turn: streams text into the agent message, runs tools against the demo
 * store, and loops until Claude is done. Returns the cards and chips it produced.
 */
export async function think(
  text: string,
  ownerMsgId: string,
  ui: { onText: (full: string) => void; onStep: (label: string) => () => void },
): Promise<{ text: string; cards: Card[]; chips?: string[] }> {
  const key = useAI.getState().apiKey;
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1 });
  if (!history.length) history = seedHistory(ownerMsgId);
  const turn: Param[] = [...history, { role: "user", content: text }];
  const ctx: Ctx = { cards: [], step: ui.onStep };
  const parts: string[] = [];

  try {
    const m = await pickModel(client);
    for (let i = 0; i < MAX_TURNS; i++) {
      const stream = client.beta.messages.stream({
        model: m,
        max_tokens: 8000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low" },
        system: systemBlocks(),
        tools: toolParams,
        messages: turn,
      });
      const base = parts.join("\n\n");
      let live = "";
      stream.on("text", (delta) => {
        live += delta;
        ui.onText(base ? `${base}\n\n${live}` : live);
      });
      const msg = await stream.finalMessage();
      for (const b of msg.content) if (b.type === "text" && b.text.trim()) parts.push(b.text.trim());
      turn.push({ role: "assistant", content: msg.content });

      if (msg.stop_reason === "refusal") {
        parts.push("I can't help with that one — but I can run offers, bookings, replies and numbers for the café.");
        break;
      }
      const uses = msg.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      if (msg.stop_reason !== "tool_use") {
        // A turn cut off mid tool call (max_tokens) leaves calls we won't run; answer them so the history stays valid.
        if (uses.length) turn.push({ role: "user", content: uses.map((u) => ({ type: "tool_result" as const, tool_use_id: u.id, is_error: true, content: "Not run: the reply was cut off." })) });
        break;
      }

      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const u of uses) {
        const def = tools.find((t) => t.name === u.name);
        if (!def) {
          results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: `Unknown tool ${u.name}` });
          continue;
        }
        const parsed = def.input.safeParse(u.input ?? {});
        if (!parsed.success) {
          results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: `INVALID_INPUT: ${parsed.error.message}` });
          continue;
        }
        const done = def.label ? ui.onStep(def.label) : () => {};
        try {
          const out = def.run(parsed.data, ctx);
          results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(out) });
        } catch (e) {
          results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: String(e) });
        }
        done();
      }
      // All results for one assistant turn go back in a single user message.
      turn.push({ role: "user", content: results });
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      useAI.getState().markInvalid();
      throw new BrainError("Your API key was rejected. Add a new one in Settings — I'll use the built-in brain meanwhile.", "auth");
    }
    if (e instanceof Anthropic.RateLimitError) throw new BrainError("Claude is busy right now (rate limit). Try again in a moment.", "rate");
    if (e instanceof Anthropic.APIConnectionError) throw new BrainError("Couldn't reach Claude — check your connection.", "network");
    if (e instanceof Anthropic.APIError) throw new BrainError(`Claude returned an error (${e.status ?? "unknown"}).`, "other");
    throw e;
  }

  history = turn;
  const reply = parts.join("\n\n") || "Done.";
  return { text: reply, cards: ctx.cards, chips: ctx.chips };
}

export const replyLang = (t: string) => detectLang(t);
