import type { Lang } from "@/lib/mock/emberOak";
import type { Expense, Invoice } from "@/lib/mock/operations";

export type Step = { label: string; done: boolean };

export type Card =
  | { type: "approval"; approvalId: string; title: string; detail: string; audience?: number; cost?: number; photo?: string; preview?: string; state: "pending" | "approved" | "cancelled" }
  | { type: "progress"; label: string; value: number; done: boolean; result?: string }
  | { type: "chart"; title: string; bars: { label: string; value: number }[]; total: number; note: string }
  | { type: "people"; title: string; rows: { name: string; meta: string; value: string }[] }
  | { type: "bookings"; title: string; rows: { time: string; name: string; party: number; table: string }[] }
  | { type: "creatives"; title: string; variants: { photo: string; headline: string; sub: string; style: "editorial" | "bold" | "minimal" }[] }
  | { type: "reviews"; rows: { author: string; stars: number; text: string; reply: string; posted: boolean }[] }
  | { type: "confirm"; title: string; lines: string[] };

export type ChatMessage = {
  id: string;
  role: "owner" | "agent";
  text: string;
  lang?: Lang;
  /** Agent "working" checklist shown while a run is in progress. */
  steps?: Step[];
  running?: boolean;
  streaming?: boolean;
  cards?: Card[];
  chips?: string[];
  voice?: { seconds: number };
  createdAt: number;
};

export type Plan = {
  intent: string;
  lang: Lang;
  steps: string[];
  reply: string;
  cards?: Card[];
  chips?: string[];
  /** Records the run creates; the runner saves them once the reply is shown. */
  create?: { invoice?: Omit<Invoice, "id" | "number">; bill?: Omit<Expense, "id">; sendInvoice?: string };
};
