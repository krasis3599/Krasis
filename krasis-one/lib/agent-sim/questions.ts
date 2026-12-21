/**
 * The questions the owner can ask. There is no free typing: the assistant is a menu of
 * questions, each answered from the business's own data by the built-in brain
 * (`engine.ts` / `more.ts`). Every entry here must map to a real intent — see
 * `questions.test.ts`.
 */
import { studio } from "@/lib/tenant";

export type QuestionGroup = { id: string; label: string; questions: string[] };

const cafeGroups: QuestionGroup[] = [
  {
    id: "today",
    label: "Today",
    questions: ["What needs my OK?", "Show today's bookings", "Show today's orders", "Any new messages?", "Any missed calls?", "What's on my calendar?"],
  },
  {
    id: "money",
    label: "Money",
    questions: ["How did last week go?", "Which invoices are overdue?", "Which channel sells most?"],
  },
  {
    id: "customers",
    label: "Customers",
    questions: ["Who are my best customers?", "How many customers have I got?", "How are my reviews?"],
  },
  {
    id: "business",
    label: "Business",
    questions: ["What's running low?", "Show my automations", "How are my campaigns doing?", "How is my website doing?", "Anything due for compliance?", "Who's working today?"],
  },
];

/** The studio edition's menu (NEXT_PUBLIC_TENANT=krasis). */
const studioGroups: QuestionGroup[] = [
  { id: "today", label: "Today", questions: ["What needs my OK?", "Show today's meetings", "Show projects in progress", "Any new messages?", "Any missed calls?", "What's on my calendar?"] },
  { id: "money", label: "Money", questions: ["How did last week go?", "Which invoices are overdue?", "What sells most?"] },
  { id: "customers", label: "Clients", questions: ["Who are my best clients?", "How many leads have I got?", "How are my reviews?"] },
  { id: "business", label: "Studio", questions: ["Show my open leads", "Show my automations", "How are my campaigns doing?", "How is my website doing?", "Anything due for compliance?", "Who's working today?"] },
];

export const questionGroups: QuestionGroup[] = studio ? studioGroups : cafeGroups;

export const allQuestions = questionGroups.flatMap((g) => g.questions);

/** A few questions that fit the screen the owner is on, for the floating Ask button. */
const cafeBySection: Record<string, string[]> = {
  home: ["What needs my OK?", "How did last week go?", "Show today's bookings"],
  approvals: ["What needs my OK?"],
  inbox: ["Any new messages?"],
  calls: ["Any missed calls?"],
  bookings: ["Show today's bookings", "What's on my calendar?"],
  calendar: ["What's on my calendar?"],
  orders: ["Show today's orders", "Which channel sells most?"],
  customers: ["Who are my best customers?", "How many customers have I got?"],
  revenue: ["How did last week go?", "Which channel sells most?"],
  invoices: ["Which invoices are overdue?"],
  expenses: ["Which invoices are overdue?"],
  reviews: ["How are my reviews?"],
  campaigns: ["How are my campaigns doing?"],
  website: ["How is my website doing?"],
  automations: ["Show my automations"],
  stock: ["What's running low?"],
  compliance: ["Anything due for compliance?"],
  time: ["Who's working today?"],
  reports: ["How did last week go?"],
};

const studioBySection: Record<string, string[]> = {
  home: ["What needs my OK?", "How did last week go?", "Show today's meetings"],
  approvals: ["What needs my OK?"],
  inbox: ["Any new messages?"],
  calls: ["Any missed calls?"],
  bookings: ["Show today's meetings", "What's on my calendar?"],
  calendar: ["What's on my calendar?"],
  customers: ["Who are my best clients?", "How many leads have I got?"],
  opportunities: ["Show my open leads"],
  quotes: ["Show my open leads"],
  jobs: ["Show projects in progress"],
  profit: ["Show projects in progress", "What sells most?"],
  revenue: ["How did last week go?", "What sells most?"],
  invoices: ["Which invoices are overdue?"],
  expenses: ["Which invoices are overdue?"],
  reviews: ["How are my reviews?"],
  campaigns: ["How are my campaigns doing?"],
  website: ["How is my website doing?"],
  automations: ["Show my automations"],
  compliance: ["Anything due for compliance?"],
  time: ["Who's working today?"],
  reports: ["How did last week go?"],
};
const bySection = studio ? studioBySection : cafeBySection;

export function questionsFor(section: string): string[] {
  return bySection[section] ?? ["What needs my OK?", "How did last week go?"];
}
