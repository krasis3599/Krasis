"use client";

import Anthropic from "@anthropic-ai/sdk";
import { MessageStream } from "@anthropic-ai/sdk/lib/MessageStream";
import type { z } from "zod";
import { useDemo } from "@/lib/store/demo";
import { isGeminiKey, useAI } from "@/lib/ai/key";
import { GeminiError, geminiStream } from "@/lib/ai/gemini";
import { systemBlocks, toolParams, toolSpecs, type ToolName } from "@/lib/ai/spec";
import { bestCustomers, business, earnings, festivals, menu, tables, today, weekTotal } from "@/lib/mock/emberOak";
import { calendar, channels, compliance, dayLabel, invoiceTotals, jobCost, jobs, opportunities, quoteTotal, quotes, salesTrend, stock } from "@/lib/mock/operations";
import { inr } from "@/lib/format/money";
import type { Card } from "@/lib/agent-sim/types";

/**
 * The live brain: Claude with one tool per thing the app can do. The tools run here in
 * the browser against the app's data; the model call goes either to our /api/agent
 * backend (which holds the credentials) or, if the owner pasted their own key, straight
 * to the Claude API. Anything that spends money or messages customers comes back as an
 * approval card the owner taps; nothing is sent on its own.
 */

const MAX_TURNS = 8;

/** Where the backend lives: same origin on Vercel, or a full URL baked into the Pages build. */
export const AGENT_URL = `${process.env.NEXT_PUBLIC_AGENT_URL ?? ""}/api/agent`;
const backendPossible = process.env.NEXT_PUBLIC_AGENT_URL !== undefined || process.env.NEXT_PUBLIC_BASE_PATH === "";

let backend: Promise<boolean> | null = null;
const listeners = new Set<(ready: boolean) => void>();
/** Is the backend deployed, configured and able to reach Claude? Asked once per page load. */
export function backendReady(): Promise<boolean> {
  if (!backendPossible) return Promise.resolve(false);
  backend ??= fetch(AGENT_URL, { method: "GET" })
    .then((r) => (r.ok ? r.json() : { ready: false }))
    .then((j: { ready?: boolean }) => Boolean(j.ready))
    .catch(() => false);
  return backend;
}
/** The backend refused a call: use the built-in brain for the rest of this visit. */
export function markBackendDown() {
  backend = Promise.resolve(false);
  for (const l of listeners) l(false);
}
export function onBackendChange(l: (ready: boolean) => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

/**
 * With the owner's own key the model is chosen at runtime from the account's model
 * list (newest Opus first), so the repo never pins a model name.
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

type Param = Anthropic.MessageParam;
type Ctx = { cards: Card[]; chips?: string[]; step: (label: string) => () => void };

/* ── Tools ─────────────────────────────────────────────────────────────── */

type Runner<N extends ToolName> = { name: N; run: (input: z.infer<(typeof toolSpecs)[N]["input"]>, ctx: Ctx) => unknown };
const tool = <N extends ToolName>(t: Runner<N>) => t as unknown as { name: ToolName; run: (input: unknown, ctx: Ctx) => unknown };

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
    run: (_, ctx) => {
      const b = useDemo.getState().bookings;
      const upcoming = b.filter((x) => x.status === "confirmed" || x.status === "pending" || x.status === "seated");
      ctx.cards.push({ type: "bookings", title: `Tonight · ${upcoming.length} tables`, rows: upcoming.map((x) => ({ time: x.time, name: x.name, party: x.party, table: x.table })) });
      return { tables, bookings: b };
    },
  }),
  tool({
    name: "add_booking",
    run: (i, ctx) => {
      const table = i.table ?? tables.find((t) => !useDemo.getState().bookings.some((b) => b.table === t && b.time === i.time)) ?? tables[0]!;
      useDemo.getState().addBooking({ name: i.name, party: i.party, time: i.time, table, status: "confirmed", source: "Chat", note: i.note });
      ctx.cards.push({ type: "confirm", title: "Table held", lines: [`${i.name} · ${i.party} people`, `${to12(i.time)} · ${table}`, ...(i.note ? [i.note] : [])] });
      return { ok: true, table };
    },
  }),
  tool({
    name: "move_booking",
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
    run: (_, ctx) => {
      ctx.cards.push({ type: "people", title: "Your best customers", rows: bestCustomers.map((c) => ({ name: c.name, meta: `${c.visits} visits · last ${c.last.toLowerCase()}`, value: inr(c.ltv) })) });
      return { bestCustomers, lapsedRegulars: 312, menu };
    },
  }),
  tool({
    name: "get_inbox",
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
    run: (i, ctx) => {
      ctx.cards.push({ type: "approval", approvalId: cid("offer"), title: i.title, detail: i.detail, audience: i.audience, cost: Math.round(i.cost), preview: i.message.replace("{name}", "Priya"), photo: `${business.photo.replace(/interior-dark/, "brunch")}`, state: "pending" });
      return { ok: true, status: "Waiting for the owner's approval in chat" };
    },
  }),
  tool({
    name: "draft_ad",
    run: (i, ctx) => {
      ctx.cards.push({ type: "approval", approvalId: cid("ad"), title: i.title, detail: `${i.radius_km} km around Baner · ${i.days} days · ${inr(i.per_day)}/day`, cost: i.per_day * i.days, photo: business.photo.replace(/interior-dark/, "latte-plants"), state: "pending" });
      return { ok: true, status: "Waiting for the owner's approval in chat", adSpendThisMonth: "₹3,200 of ₹5,000 used" };
    },
  }),
  tool({
    name: "draft_review_replies",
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
    run: () => ({
      invoices: useDemo.getState().invoices.map((i) => ({ number: i.number, client: i.client, amount: i.amount, status: i.status, issuedDaysAgo: i.issuedDaysAgo, dueInDays: i.dueInDays, reminders: i.reminders })),
      expenses: useDemo.getState().expenses.map((e) => ({ vendor: e.vendor, category: e.category, amount: e.amount, gst: e.gst, status: e.status, day: dayLabel(e.dayOffset) })),
      jobs: jobs.map((j) => ({ name: j.title, day: dayLabel(j.dayOffset), guests: j.guests, client: j.client, revenue: j.revenue, cost: jobCost(j), profit: j.revenue - jobCost(j), stage: j.stage })),
    }),
  }),
  tool({
    name: "create_invoice",
    run: (i, ctx) => {
      const items = i.items.map((it) => ({ name: it.name, qty: it.qty, rate: Math.round(it.rate) }));
      const t = invoiceTotals(items);
      const inv = useDemo.getState().addInvoice({ client: i.client, amount: t.total, issuedDaysAgo: 0, dueInDays: i.due_days, status: i.send ? "sent" : "draft", reminders: 0, items });
      ctx.cards.push({ type: "confirm", title: `${inv.number} · ${inv.client}`, lines: [...items.map((it) => `${it.name} × ${it.qty} · ${inr(it.qty * it.rate)}`), `GST 5% · ${inr(t.gst)}`, `Total ${inr(t.total)} · due in ${i.due_days} days`, i.send ? "Sent on WhatsApp and email with a UPI link" : "Saved as a draft in Invoices"] });
      return { ok: true, number: inv.number, total: t.total, status: inv.status };
    },
  }),
  tool({
    name: "add_bill",
    run: (i, ctx) => {
      const e = useDemo.getState().addExpense({ vendor: i.vendor, category: i.category, amount: Math.round(i.amount), gst: Math.round(i.gst), dayOffset: 0, status: i.paid ? "paid" : "review", fromPhoto: false, note: i.note });
      ctx.cards.push({ type: "confirm", title: `Bill filed · ${e.vendor}`, lines: [`${e.category} · ${inr(e.amount)}`, e.gst ? `${inr(e.gst)} GST to claim` : "No GST to claim", e.status === "paid" ? "Marked paid" : "Waiting in Expenses → To check"] });
      return { ok: true, id: e.id, status: e.status };
    },
  }),
  tool({
    name: "get_operations",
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
    run: (i, ctx) => {
      ctx.cards.push({ type: "approval", approvalId: cid("buy"), title: `Reorder ${i.item.toLowerCase()}`, detail: `${i.quantity} ${i.unit} from ${i.supplier}`, cost: Math.round(i.cost), state: "pending" });
      return { ok: true, status: "Waiting for the owner's approval in chat" };
    },
  }),
  tool({
    name: "set_hours",
    run: (i, ctx) => {
      useDemo.getState().setHours(i);
      useDemo.getState().log(`Hours updated to ${i.open} – ${i.close}`, "site");
      ctx.cards.push({ type: "confirm", title: "Hours updated", lines: [`${i.open} – ${i.close}`, "Website, Google and chat replies"] });
      return { ok: true };
    },
  }),
  tool({
    name: "suggest_replies",
    run: (i, ctx) => {
      ctx.chips = i.chips;
      return { ok: true };
    },
  }),
];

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

type Reply = { content: Anthropic.ContentBlock[]; stop_reason: Anthropic.StopReason | null };

/** One model call through the backend: it relays the SDK's stream, which we read back here. */
async function viaBackend(messages: Param[], onText: (delta: string) => void): Promise<Reply> {
  let res: Response;
  try {
    res = await fetch(AGENT_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages }) });
  } catch {
    throw new BrainError("Couldn't reach the Krasis One server — check your connection.", "network");
  }
  if (!res.ok || !res.body) {
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    // Anything but a busy signal means live AI isn't working on the server right now.
    if (res.status !== 429) markBackendDown();
    throw new BrainError(j.error ?? `The Krasis One server returned an error (${res.status}).`, res.status === 429 ? "rate" : "other");
  }
  const stream = MessageStream.fromReadableStream(res.body);
  stream.on("text", onText);
  const msg = await stream.finalMessage();
  return { content: msg.content, stop_reason: msg.stop_reason };
}

/** One model call straight to Gemini with the owner's own (free) Google AI Studio key. */
async function viaOwnGemini(key: string, messages: Param[], onText: (delta: string) => void): Promise<Reply> {
  try {
    const body = await geminiStream({ key, system: systemBlocks(), tools: toolParams(false), messages });
    const stream = MessageStream.fromReadableStream(body);
    stream.on("text", onText);
    const msg = await stream.finalMessage();
    return { content: msg.content, stop_reason: msg.stop_reason };
  } catch (e) {
    if (e instanceof GeminiError) {
      if (e.auth) {
        useAI.getState().markInvalid();
        throw new BrainError("Your Gemini key was rejected. Add a new one in Settings, or remove it.", "auth");
      }
      if (e.status === 429) throw new BrainError("The free Gemini plan is busy (rate limit). Try again in a minute.", "rate");
      throw new BrainError(`Gemini returned an error (${e.status}).`, "other");
    }
    if (e instanceof TypeError) throw new BrainError("Couldn't reach Gemini — check your connection.", "network");
    throw e;
  }
}

/** One model call straight to the Claude API with the owner's own key. */
async function viaOwnKey(key: string, messages: Param[], onText: (delta: string) => void): Promise<Reply> {
  if (isGeminiKey(key)) return viaOwnGemini(key, messages, onText);
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1 });
  try {
    const m = await pickModel(client);
    const stream = client.beta.messages.stream({
      model: m,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: systemBlocks(),
      tools: toolParams(true),
      messages: messages as Anthropic.Beta.BetaMessageParam[],
    });
    stream.on("text", onText);
    const msg = await stream.finalMessage();
    return { content: msg.content as unknown as Anthropic.ContentBlock[], stop_reason: msg.stop_reason as Anthropic.StopReason | null };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      useAI.getState().markInvalid();
      throw new BrainError("Your API key was rejected. Add a new one in Settings, or remove it to use the Krasis One server.", "auth");
    }
    if (e instanceof Anthropic.RateLimitError) throw new BrainError("Claude is busy right now (rate limit). Try again in a moment.", "rate");
    if (e instanceof Anthropic.APIConnectionError) throw new BrainError("Couldn't reach Claude — check your connection.", "network");
    if (e instanceof Anthropic.APIError) throw new BrainError(`Claude returned an error (${e.status ?? "unknown"}).`, "other");
    throw e;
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
  const ai = useAI.getState();
  const ownKey = ai.apiKey && !ai.invalid ? ai.apiKey : null;
  if (!history.length) history = seedHistory(ownerMsgId);
  const turn: Param[] = [...history, { role: "user", content: text }];
  const ctx: Ctx = { cards: [], step: ui.onStep };
  const parts: string[] = [];

  for (let i = 0; i < MAX_TURNS; i++) {
    const base = parts.join("\n\n");
    let live = "";
    const onText = (delta: string) => {
      live += delta;
      ui.onText(base ? `${base}\n\n${live}` : live);
    };
    const msg = ownKey ? await viaOwnKey(ownKey, turn, onText) : await viaBackend(turn, onText);
    for (const b of msg.content) if (b.type === "text" && b.text.trim()) parts.push(b.text.trim());
    turn.push({ role: "assistant", content: msg.content as Anthropic.ContentBlockParam[] });

    if (msg.stop_reason === "refusal") {
      parts.push("I can't help with that one — but I can run offers, bookings, replies and numbers for the café.");
      break;
    }
    const uses = msg.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    if (msg.stop_reason !== "tool_use") {
      // A turn cut off mid tool call (max_tokens) leaves calls we won't run; answer them so the history stays valid.
      if (uses.length) turn.push({ role: "user", content: uses.map((u) => ({ type: "tool_result" as const, tool_use_id: u.id, is_error: true, content: "Not run: the reply was cut off." })) });
      break;
    }

    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const u of uses) {
      const def = tools.find((t) => t.name === u.name);
      const spec = toolSpecs[u.name as ToolName];
      if (!def || !spec) {
        results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: `Unknown tool ${u.name}` });
        continue;
      }
      const parsed = spec.input.safeParse(u.input ?? {});
      if (!parsed.success) {
        results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: `INVALID_INPUT: ${parsed.error.message}` });
        continue;
      }
      const done = spec.label ? ui.onStep(spec.label) : () => {};
      try {
        results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(def.run(parsed.data, ctx)) });
      } catch (e) {
        results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: String(e) });
      }
      done();
    }
    // All results for one assistant turn go back in a single user message.
    turn.push({ role: "user", content: results });
  }

  history = turn;
  return { text: parts.join("\n\n") || "Done.", cards: ctx.cards, chips: ctx.chips };
}
