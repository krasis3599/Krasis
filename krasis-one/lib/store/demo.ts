"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  activity as seedActivity,
  approvals as seedApprovals,
  bookingsToday as seedBookings,
  conversations as seedConversations,
  business,
  type Activity,
  type Approval,
  type Booking,
  type Conversation,
} from "@/lib/mock/emberOak";
import type { ChatMessage } from "@/lib/agent-sim/types";
import { automations as seedAutomations, type Automation } from "@/lib/mock/growth";
import { expenses as seedExpenses, invoices as seedInvoices, nextInvoiceNumber, type Expense, type Invoice } from "@/lib/mock/operations";
import { pick } from "@/lib/tenant";

export type Decision = { id: string; title: string; decision: "approved" | "declined"; at: number; cost?: number };

type DemoState = {
  approvals: Approval[];
  history: Decision[];
  activity: Activity[];
  conversations: Conversation[];
  bookings: Booking[];
  chat: ChatMessage[];
  hours: { open: string; close: string };
  /** Extra revenue produced during the demo (e.g. an approved campaign's redemptions). */
  bonusRevenue: number;
  automations: Automation[];
  invoices: Invoice[];
  expenses: Expense[];

  /** Adds an invoice (newest first) and returns it with its number. */
  addInvoice: (i: Omit<Invoice, "id" | "number">) => Invoice;
  patchInvoice: (id: string, p: Partial<Invoice>) => void;
  addExpense: (e: Omit<Expense, "id">) => Expense;
  patchExpense: (id: string, p: Partial<Expense>) => void;

  patchAutomation: (id: string, p: Partial<Automation>) => void;
  addAutomation: (a: Automation) => void;
  removeAutomation: (id: string) => void;

  approve: (id: string) => Approval | undefined;
  decline: (id: string) => void;
  addApproval: (a: Approval) => void;
  log: (text: string, kind: Activity["kind"]) => void;
  addRevenue: (amount: number) => void;

  setTakeOver: (convId: string, owner: boolean) => void;
  sendOwnerMessage: (convId: string, text: string) => void;
  markRead: (convId: string) => void;
  receiveMessage: (convId: string, text: string) => void;
  agentReply: (convId: string, text: string) => void;

  setBookingStatus: (id: string, status: Booking["status"]) => void;
  moveBooking: (id: string, time: string, table?: string) => void;
  addBooking: (b: Omit<Booking, "id">) => void;

  pushChat: (m: ChatMessage) => void;
  patchChat: (id: string, patch: Partial<ChatMessage>) => void;
  setHours: (h: { open: string; close: string }) => void;

  reset: () => void;
};

const seed = () => ({
  approvals: seedApprovals,
  history: [] as Decision[],
  activity: seedActivity,
  conversations: seedConversations,
  bookings: seedBookings,
  chat: [] as ChatMessage[],
  hours: business.hours,
  bonusRevenue: 0,
  automations: seedAutomations,
  invoices: seedInvoices,
  expenses: seedExpenses,
});

const nowLabel = () => new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date()).toLowerCase();

export const useDemo = create<DemoState>()(
  persist(
    (set, get) => ({
      ...seed(),

      approve: (id) => {
        const a = get().approvals.find((x) => x.id === id);
        if (!a) return undefined;
        set((s) => ({
          approvals: s.approvals.filter((x) => x.id !== id),
          history: [{ id, title: a.title, decision: "approved", at: Date.now(), cost: a.cost }, ...s.history],
          activity: [{ id: `act-${Date.now()}`, text: `You approved: ${a.title}`, minsAgo: 0, kind: a.kind === "ad" ? "ad" : a.kind === "review" ? "review" : a.kind === "purchase" ? "site" : "campaign" }, ...s.activity],
        }));
        return a;
      },
      decline: (id) => {
        const a = get().approvals.find((x) => x.id === id);
        if (!a) return;
        set((s) => ({
          approvals: s.approvals.filter((x) => x.id !== id),
          history: [{ id, title: a.title, decision: "declined", at: Date.now() }, ...s.history],
        }));
      },
      addApproval: (a) => set((s) => ({ approvals: [a, ...s.approvals.filter((x) => x.id !== a.id)] })),
      log: (text, kind) => set((s) => ({ activity: [{ id: `act-${Date.now()}-${Math.random()}`, text, minsAgo: 0, kind }, ...s.activity] })),
      addRevenue: (amount) => set((s) => ({ bonusRevenue: s.bonusRevenue + amount })),

      setTakeOver: (convId, owner) =>
        set((s) => ({ conversations: s.conversations.map((c) => (c.id === convId ? { ...c, status: owner ? "you" : "bot" } : c)) })),
      sendOwnerMessage: (convId, text) =>
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === convId ? { ...c, lastAt: nowLabel(), messages: [...c.messages, { id: `o-${Date.now()}`, from: "owner", text, time: nowLabel() }] } : c,
          ),
        })),
      receiveMessage: (convId, text) =>
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === convId ? { ...c, lastAt: nowLabel(), messages: [...c.messages, { id: `c-${Date.now()}`, from: "customer", text, time: nowLabel() }] } : c,
          ),
        })),
      agentReply: (convId, text) =>
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === convId ? { ...c, lastAt: nowLabel(), unread: 0, messages: [...c.messages, { id: `k-${Date.now()}`, from: "bot", text, time: nowLabel() }] } : c,
          ),
        })),
      markRead: (convId) => set((s) => ({ conversations: s.conversations.map((c) => (c.id === convId ? { ...c, unread: 0 } : c)) })),

      setBookingStatus: (id, status) => set((s) => ({ bookings: s.bookings.map((b) => (b.id === id ? { ...b, status } : b)) })),
      moveBooking: (id, time, table) => set((s) => ({ bookings: s.bookings.map((b) => (b.id === id ? { ...b, time, table: table ?? b.table } : b)) })),
      addBooking: (b) =>
        set((s) => ({
          bookings: [...s.bookings, { ...b, id: `b-${Date.now()}` }].sort((x, y) => x.time.localeCompare(y.time)),
          activity: [{ id: `act-${Date.now()}`, text: `New booking — ${b.name}, ${b.party} people at ${b.time}`, minsAgo: 0, kind: "booking" }, ...s.activity],
        })),

      pushChat: (m) => set((s) => ({ chat: [...s.chat, m] })),
      patchChat: (id, patch) => set((s) => ({ chat: s.chat.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
      setHours: (h) => set({ hours: h }),
      patchAutomation: (id, p) => set((s) => ({ automations: s.automations.map((a) => (a.id === id ? { ...a, ...p } : a)) })),
      addAutomation: (a) => set((s) => ({ automations: [a, ...s.automations] })),
      removeAutomation: (id) => set((s) => ({ automations: s.automations.filter((a) => a.id !== id) })),

      addInvoice: (i) => {
        const inv: Invoice = { ...i, id: `inv-new-${Date.now()}`, number: nextInvoiceNumber(get().invoices) };
        set((s) => ({
          invoices: [inv, ...s.invoices],
          activity: [{ id: `act-${Date.now()}`, text: `${inv.status === "sent" ? "Sent" : "Drafted"} ${inv.number} for ${inv.client}`, minsAgo: 0, kind: "site" }, ...s.activity],
        }));
        return inv;
      },
      patchInvoice: (id, p) => set((s) => ({ invoices: s.invoices.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
      addExpense: (e) => {
        const exp: Expense = { ...e, id: `e-new-${Date.now()}` };
        set((s) => ({
          expenses: [exp, ...s.expenses],
          activity: [{ id: `act-${Date.now()}`, text: `Filed a bill from ${exp.vendor}`, minsAgo: 0, kind: "site" }, ...s.activity],
        }));
        return exp;
      },
      patchExpense: (id, p) => set((s) => ({ expenses: s.expenses.map((x) => (x.id === id ? { ...x, ...p } : x)) })),

      reset: () => set(seed()),
    }),
    {
      // The studio edition is served from the same origin, so it keeps its own copy.
      name: pick("k1-demo", "k1-demo-krasis"),
      version: 3,
      skipHydration: true,
      // v3: paid ads are parked (lib/features.ts) — drop the ad approval saved by older visits.
      migrate: (old, from) => {
        const s = (old ?? {}) as Partial<DemoState>;
        if (from < 3) {
          if (s.approvals) s.approvals = s.approvals.filter((a) => a.kind !== "ad");
          if (s.activity) s.activity = s.activity.filter((a) => a.kind !== "ad");
        }
        return s as DemoState;
      },
    },
  ),
);
