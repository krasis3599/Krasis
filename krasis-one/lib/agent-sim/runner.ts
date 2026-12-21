"use client";

import { useDemo } from "@/lib/store/demo";
import { business } from "@/lib/mock/emberOak";
import { inr, num } from "@/lib/format/money";
import { plan, proactiveOpener } from "./engine";
import { detectLang } from "./lang";
import { hasLiveBrain } from "@/lib/ai/key";
import { features } from "@/lib/features";
import { BrainError, backendReady, think } from "@/lib/ai/brain";
import type { Card, ChatMessage } from "./types";

/**
 * Drives a scripted agent run against the demo store: owner message → step checklist
 * → streamed reply → cards and chips. Lives outside React so a run keeps going if the
 * owner navigates away mid-reply.
 */

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
let busy = false;

export const isBusy = () => busy;

export function ensureOpener(now = new Date()) {
  const s = useDemo.getState();
  if (s.chat.length > 0) return;
  const o = proactiveOpener(now, business.owner);
  s.pushChat({ id: `opener-${uid()}`, role: "agent", text: o.text, chips: o.chips, createdAt: Date.now() });
}

export async function send(text: string, opts: { voiceSeconds?: number } = {}) {
  const t = text.trim();
  if (!t || busy) return;
  busy = true;
  const store = useDemo.getState();

  // Chips on older messages are spent once the owner replies.
  for (const m of store.chat) if (m.chips?.length) store.patchChat(m.id, { chips: undefined });

  const ownerId = `o-${uid()}`;
  store.pushChat({ id: ownerId, role: "owner", text: t, createdAt: Date.now(), voice: opts.voiceSeconds ? { seconds: opts.voiceSeconds } : undefined });

  let note: string | undefined;
  const ownKey = features.liveAI && hasLiveBrain();
  if (features.liveAI && (ownKey || (await backendReady()))) {
    try {
      await live(t, ownerId);
      busy = false;
      return;
    } catch (e) {
      if (!(e instanceof BrainError)) console.warn("Live brain failed", e);
      // The owner's own key failing is worth telling them about; a server hiccup isn't —
      // the built-in brain just answers.
      if (ownKey) note = e instanceof BrainError ? e.message : "The live brain hit a snag — answering with the built-in one.";
    }
  }
  await scripted(t, note); // releases `busy` when done
}

/** Live run: Claude streams the reply and calls tools; each tool call shows as a step. */
async function live(t: string, ownerId: string) {
  const id = `a-${uid()}`;
  const steps: { label: string; done: boolean }[] = [];
  useDemo.getState().pushChat({ id, role: "agent", text: "", running: true, steps: [], createdAt: Date.now() });
  try {
    const out = await think(t, ownerId, {
      onText: (full) => useDemo.getState().patchChat(id, { text: full, streaming: true }),
      onStep: (label) => {
        const i = steps.push({ label, done: false }) - 1;
        useDemo.getState().patchChat(id, { steps: steps.map((s) => ({ ...s })) });
        return () => {
          steps[i] = { label, done: true };
          useDemo.getState().patchChat(id, { steps: steps.map((s) => ({ ...s })) });
        };
      },
    });
    useDemo.getState().patchChat(id, { text: out.text, lang: detectLang(out.text), streaming: false, running: false, steps: steps.length ? steps : undefined, cards: out.cards.length ? out.cards : undefined, chips: out.chips });
  } catch (e) {
    // Remove the half-written bubble; the scripted brain answers instead.
    useDemo.setState((s) => ({ chat: s.chat.filter((m) => m.id !== id) }));
    throw e;
  }
}

async function scripted(t: string, note?: string) {
  const st = useDemo.getState();
  const p = plan(t, { hours: st.hours, now: new Date(), pending: st.approvals, money: { invoices: st.invoices, expenses: st.expenses } });
  const id = `a-${uid()}`;
  const reduced = document.documentElement.dataset.motion === "reduced";
  useDemo.getState().pushChat({
    id,
    role: "agent",
    text: "",
    lang: p.lang,
    running: true,
    steps: p.steps.map((label) => ({ label, done: false })),
    createdAt: Date.now(),
  });

  try {
    await wait(reduced ? 150 : 520);
    for (let i = 0; i < p.steps.length; i++) {
      await wait(reduced ? 80 : 420 + Math.random() * 260);
      useDemo.getState().patchChat(id, { steps: p.steps.map((label, j) => ({ label, done: j <= i })) });
    }
    await wait(reduced ? 60 : 240);

    // Stream the reply a few characters at a time (grapheme-safe for Devanagari).
    const graphemes = Array.from(new Intl.Segmenter(p.lang === "en" ? "en" : "hi", { granularity: "grapheme" }).segment(p.reply), (g) => g.segment);
    useDemo.getState().patchChat(id, { streaming: true });
    if (reduced) useDemo.getState().patchChat(id, { text: p.reply });
    else
      for (let i = 0; i < graphemes.length; i += 3) {
        useDemo.getState().patchChat(id, { text: graphemes.slice(0, i + 3).join("") });
        await wait(16);
      }
    const cards = note ? [{ type: "confirm" as const, title: "Built-in brain answered", lines: [note] }, ...(p.cards ?? [])] : p.cards;
    useDemo.getState().patchChat(id, { text: p.reply, streaming: false, running: false, cards, chips: p.chips });
    if (p.create?.invoice) useDemo.getState().addInvoice(p.create.invoice);
    if (p.create?.bill) useDemo.getState().addExpense(p.create.bill);
    if (p.create?.sendInvoice) useDemo.getState().patchInvoice(p.create.sendInvoice, { status: "sent" });
  } finally {
    busy = false;
  }
}

function findCard(msgId: string, idx: number): Card | undefined {
  return useDemo.getState().chat.find((m) => m.id === msgId)?.cards?.[idx];
}

function setCard(msgId: string, idx: number, card: Card) {
  const m = useDemo.getState().chat.find((x) => x.id === msgId);
  if (!m?.cards) return;
  const cards = m.cards.slice();
  cards[idx] = card;
  useDemo.getState().patchChat(msgId, { cards });
}

/** Outcome after approving a card inside chat — sending, then early results that feed Home's earnings. */
export async function approveCard(msgId: string, idx: number) {
  const card = findCard(msgId, idx);
  if (!card || card.type !== "approval" || card.state !== "pending") return;
  setCard(msgId, idx, { ...card, state: "approved" });
  const isAd = card.approvalId.includes("-ad-");
  if (card.approvalId.includes("-buy-")) {
    useDemo.getState().log(`You approved: ${card.title} — order sent to the supplier`, "site");
    const m0 = useDemo.getState().chat.find((x) => x.id === msgId);
    useDemo.getState().patchChat(msgId, { cards: [...(m0?.cards ?? []), { type: "progress", label: "Order placed", value: 1, done: true, result: `${card.detail} · arrives tomorrow morning` }] });
    return;
  }
  const s = useDemo.getState();
  s.log(`You approved: ${card.title}`, isAd ? "ad" : "campaign");

  const m = s.chat.find((x) => x.id === msgId);
  const cards = (m?.cards ?? []).slice();
  const progIdx = cards.length;
  const label = isAd ? "Publishing the ad" : `Sending to ${num(card.audience ?? 0)} people`;
  useDemo.getState().patchChat(msgId, { cards: [...cards, { type: "progress", label, value: 0, done: false }] });

  for (let v = 0.08; v < 1; v += 0.06 + Math.random() * 0.08) {
    await wait(120);
    setCard(msgId, progIdx, { type: "progress", label, value: Math.min(v, 0.97), done: false });
  }
  const revenue = isAd ? 4800 : 6400;
  const result = isAd ? "Live · first 9 chats in 20 min · ₹22 per chat" : `Delivered to ${num(card.audience ?? 0)} · 37 replies · 11 bookings so far (≈ ${inr(revenue)})`;
  setCard(msgId, progIdx, { type: "progress", label: isAd ? "Ad is live" : "Sent", value: 1, done: true, result });
  useDemo.getState().addRevenue(revenue);
  useDemo.getState().log(isAd ? `${card.title} is live` : `${card.title} — 11 bookings so far`, isAd ? "ad" : "booking");
}

export function cancelCard(msgId: string, idx: number) {
  const card = findCard(msgId, idx);
  if (!card || card.type !== "approval") return;
  setCard(msgId, idx, { ...card, state: "cancelled" });
}

export function postReply(msgId: string, idx: number, row: number) {
  const card = findCard(msgId, idx);
  if (!card || card.type !== "reviews") return;
  setCard(msgId, idx, { ...card, rows: card.rows.map((r, i) => (i === row ? { ...r, posted: true } : r)) });
  useDemo.getState().log(`Posted a reply to ${card.rows[row]?.author}'s review`, "review");
}

export type { ChatMessage };
