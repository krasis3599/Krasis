/**
 * Seed data for Ember & Oak's money, work and operations screens.
 * Dates are stored as day offsets from "today" so the demo never goes stale.
 * Figures tie together: job revenue = its invoice total, job profit uses the same revenue.
 */
import type { Lang } from "./emberOak";

export const GST = 0.05; // restaurant service GST

/* ── Calls ─────────────────────────────────────────── */
export type Call = {
  id: string;
  caller: string;
  number: string;
  at: string; // "HH:mm"
  dayOffset: number;
  seconds: number;
  lang: Lang;
  outcome: "booked" | "answered" | "order" | "callback" | "missed";
  summary: string;
  transcript: { who: "caller" | "agent"; text: string }[];
};

export const calls: Call[] = [
  {
    id: "call-1",
    caller: "Sachin Jadhav",
    number: "+91 98220 •• •41",
    at: "19:18",
    dayOffset: 0,
    seconds: 74,
    lang: "mr",
    outcome: "booked",
    summary: "Wanted a table for 4 tomorrow at 7 pm and asked about parking. Booked T3, sent parking directions on WhatsApp.",
    transcript: [
      { who: "caller", text: "नमस्कार, उद्या संध्याकाळी 4 जणांसाठी टेबल मिळेल का?" },
      { who: "agent", text: "नमस्कार! हो, उद्या 7 वाजता T3 उपलब्ध आहे. बुक करू का?" },
      { who: "caller", text: "हो. आणि पार्किंग आहे का?" },
      { who: "agent", text: "हो, कॅफेच्या मागे 12 गाड्यांसाठी. दिशा WhatsApp वर पाठवते." },
    ],
  },
  {
    id: "call-2",
    caller: "Infosys Hinjewadi · Admin",
    number: "+91 20 6644 •• ••",
    at: "16:42",
    dayOffset: 0,
    seconds: 212,
    lang: "en",
    outcome: "callback",
    summary: "Asked about breakfast catering for 60 people on Friday. Needs a quote with GST by tomorrow noon — you should call back to confirm the menu.",
    transcript: [
      { who: "caller", text: "Hi, we're looking for breakfast for about 60 people this Friday at our Hinjewadi office." },
      { who: "agent", text: "Happy to help. Would you like a continental spread or our Maharashtrian breakfast box?" },
      { who: "caller", text: "Maybe a mix. Can you send a quote with GST by tomorrow noon?" },
      { who: "agent", text: "Yes. I'll draft it now and the owner will call you back to confirm the menu." },
    ],
  },
  {
    id: "call-3",
    caller: "Unknown",
    number: "+91 70300 •• •12",
    at: "14:05",
    dayOffset: 0,
    seconds: 38,
    lang: "hinglish",
    outcome: "order",
    summary: "Ordered 2 cold brews and a banana bread for pickup at 2:30 pm. Paid by UPI link.",
    transcript: [
      { who: "caller", text: "Bhaiya 2 cold brew aur ek banana bread pack kar do, 2:30 tak aata hoon." },
      { who: "agent", text: "Done! ₹740 total. UPI link bhej raha hoon, 2:30 tak ready rahega." },
    ],
  },
  {
    id: "call-4",
    caller: "Ananya Iyer",
    number: "+91 99230 •• •07",
    at: "12:30",
    dayOffset: 0,
    seconds: 51,
    lang: "hinglish",
    outcome: "answered",
    summary: "Checked whether the birthday cake can say “Happy 30th, Riya”. Confirmed, added to the order note.",
    transcript: [
      { who: "caller", text: "Cake pe 'Happy 30th, Riya' likh sakte ho?" },
      { who: "agent", text: "Haan bilkul, order note mein add kar diya." },
    ],
  },
  {
    id: "call-5",
    caller: "Unknown",
    number: "+91 81490 •• •55",
    at: "23:12",
    dayOffset: -1,
    seconds: 0,
    lang: "en",
    outcome: "missed",
    summary: "Called after closing. Krasis One sent a WhatsApp with tomorrow's hours and a booking link.",
    transcript: [],
  },
  {
    id: "call-6",
    caller: "Rohan Desai",
    number: "+91 98500 •• •90",
    at: "18:20",
    dayOffset: -1,
    seconds: 96,
    lang: "en",
    outcome: "booked",
    summary: "Booked brunch for 4 on Sunday at 11:30 am, asked for a high chair.",
    transcript: [
      { who: "caller", text: "Can I get a table for four on Sunday, around 11:30? We'll need a high chair." },
      { who: "agent", text: "Done — Sunday 11:30 am, table for four, high chair ready." },
    ],
  },
];

/* ── Opportunities ─────────────────────────────────── */
export type Opportunity = {
  id: string;
  name: string;
  contact: string;
  source: "Call" | "WhatsApp" | "Instagram" | "Website" | "Referral";
  value: number;
  stage: "new" | "talking" | "quoted" | "won" | "lost";
  next: string;
  ageDays: number;
};

export const opportunities: Opportunity[] = [
  { id: "op-1", name: "Infosys Hinjewadi breakfast", contact: "Admin desk", source: "Call", value: 21600, stage: "new", next: "Call back to confirm menu", ageDays: 0 },
  { id: "op-2", name: "Kulkarni wedding brunch", contact: "Priya Kulkarni", source: "WhatsApp", value: 66500, stage: "quoted", next: "Quote viewed twice — nudge Friday", ageDays: 4 },
  { id: "op-3", name: "Baner Runners monthly meet", contact: "Aditya K.", source: "Instagram", value: 9600, stage: "talking", next: "Send Sunday 7 am slot options", ageDays: 2 },
  { id: "op-4", name: "Persistent offsite coffee bar", contact: "HR team", source: "Website", value: 35200, stage: "quoted", next: "Waiting on PO", ageDays: 6 },
  { id: "op-5", name: "Christmas office party", contact: "Zoya Mirza", source: "Referral", value: 27600, stage: "won", next: "Job booked for 23 Dec", ageDays: 9 },
  { id: "op-6", name: "Book club Saturdays", contact: "Meera Nair", source: "WhatsApp", value: 4800, stage: "talking", next: "Offer the back room at 4 pm", ageDays: 1 },
  { id: "op-7", name: "Film shoot catering", contact: "Production desk", source: "Call", value: 18000, stage: "lost", next: "Went with a bigger caterer", ageDays: 12 },
];

/* ── Quotes ────────────────────────────────────────── */
export type QuoteLine = { item: string; qty: number; rate: number };
export type Quote = {
  id: string;
  number: string;
  client: string;
  event: string;
  dayOffset: number; // event date
  status: "draft" | "sent" | "viewed" | "accepted" | "declined";
  lines: QuoteLine[];
  sentDaysAgo?: number;
};

export const quoteTotal = (q: Quote) => {
  const sub = q.lines.reduce((t, l) => t + l.qty * l.rate, 0);
  return { sub, gst: Math.round(sub * GST), total: Math.round(sub * (1 + GST)) };
};

export const quotes: Quote[] = [
  { id: "q-1", number: "Q-0142", client: "Infosys Hinjewadi", event: "Breakfast for 60", dayOffset: 1, status: "draft", lines: [{ item: "Breakfast box", qty: 60, rate: 290 }, { item: "Filter coffee urn", qty: 3, rate: 1200 }, { item: "Delivery & setup", qty: 1, rate: 600 }] },
  { id: "q-2", number: "Q-0139", client: "Priya Kulkarni", event: "Wedding brunch for 80", dayOffset: 37, status: "viewed", sentDaysAgo: 3, lines: [{ item: "Brunch spread per guest", qty: 80, rate: 690 }, { item: "Live waffle counter", qty: 1, rate: 6500 }, { item: "Service staff (4)", qty: 4, rate: 1200 }] },
  { id: "q-3", number: "Q-0137", client: "Persistent Systems", event: "Offsite coffee bar", dayOffset: 12, status: "sent", sentDaysAgo: 5, lines: [{ item: "Barista bar, full day", qty: 1, rate: 22000 }, { item: "Pastry platters", qty: 10, rate: 1150 }, { item: "Travel & setup", qty: 1, rate: 1700 }] },
  { id: "q-4", number: "Q-0134", client: "Zoya Mirza", event: "Christmas office party", dayOffset: 5, status: "accepted", sentDaysAgo: 8, lines: [{ item: "Party menu per guest", qty: 35, rate: 650 }, { item: "Plum cake", qty: 3, rate: 1300 }, { item: "Delivery", qty: 1, rate: 950 }] },
  { id: "q-5", number: "Q-0131", client: "Lens & Light Films", event: "Shoot catering, 2 days", dayOffset: -4, status: "declined", sentDaysAgo: 14, lines: [{ item: "Crew meals", qty: 60, rate: 260 }, { item: "Coffee service", qty: 2, rate: 1200 }] },
];

/* ── Jobs (catering, events, bulk orders) ──────────── */
export type Job = {
  id: string;
  title: string;
  client: string;
  dayOffset: number;
  guests: number;
  revenue: number;
  costs: { food: number; staff: number; delivery: number; other: number };
  stage: "booked" | "prepping" | "out" | "done";
  lead: string;
};

export const jobs: Job[] = [
  { id: "j-1", title: "Christmas office party", client: "Zoya Mirza", dayOffset: 5, guests: 35, revenue: 28980, costs: { food: 9800, staff: 3600, delivery: 950, other: 1200 }, stage: "booked", lead: "Rahul" },
  { id: "j-2", title: "Birthday cake + platter", client: "Ananya Iyer", dayOffset: 1, guests: 8, revenue: 3150, costs: { food: 1180, staff: 300, delivery: 0, other: 120 }, stage: "prepping", lead: "Kiran" },
  { id: "j-3", title: "Book club high tea", client: "Meera Nair", dayOffset: 0, guests: 12, revenue: 5880, costs: { food: 2100, staff: 900, delivery: 0, other: 260 }, stage: "out", lead: "Sana" },
  { id: "j-4", title: "Co-working breakfast", client: "91springboard Baner", dayOffset: 0, guests: 40, revenue: 13230, costs: { food: 5400, staff: 1500, delivery: 600, other: 300 }, stage: "out", lead: "Rahul" },
  { id: "j-5", title: "Gym launch smoothies", client: "Pulse Studio", dayOffset: -2, guests: 50, revenue: 12600, costs: { food: 6900, staff: 1800, delivery: 700, other: 900 }, stage: "done", lead: "Kiran" },
  { id: "j-6", title: "Team lunch", client: "Persistent Systems", dayOffset: -5, guests: 25, revenue: 11550, costs: { food: 4300, staff: 1200, delivery: 650, other: 200 }, stage: "done", lead: "Sana" },
  { id: "j-7", title: "School PTA coffee", client: "Vibgyor Baner", dayOffset: -8, guests: 70, revenue: 9450, costs: { food: 3900, staff: 2400, delivery: 800, other: 1300 }, stage: "done", lead: "Rahul" },
];

export const jobCost = (j: Job) => j.costs.food + j.costs.staff + j.costs.delivery + j.costs.other;

/* ── Dispatch ──────────────────────────────────────── */
export type Delivery = {
  id: string;
  order: string;
  customer: string;
  area: string;
  km: number;
  items: string;
  rider: string | null;
  status: "waiting" | "picked" | "onway" | "delivered";
  etaMin: number;
  value: number;
};

export const riders = [
  { id: "r-1", name: "Imran", vehicle: "Scooter", phone: "+91 98•• ••• 301" },
  { id: "r-2", name: "Prakash", vehicle: "Scooter", phone: "+91 98•• ••• 302" },
  { id: "r-3", name: "Van · MH12 KX 4410", vehicle: "Catering van", phone: "+91 98•• ••• 303" },
];

export const deliveries: Delivery[] = [
  { id: "d-1", order: "#2141", customer: "91springboard Baner", area: "Baner", km: 1.8, items: "40 breakfast boxes, 2 coffee urns", rider: "Van · MH12 KX 4410", status: "onway", etaMin: 6, value: 13230 },
  { id: "d-2", order: "#2148", customer: "Neha Sharma", area: "Balewadi", km: 3.2, items: "2 cold brew, avocado toast", rider: "Imran", status: "picked", etaMin: 14, value: 860 },
  { id: "d-3", order: "#2149", customer: "Arjun Mehta", area: "Pashan", km: 4.6, items: "Oat latte ×3, banana bread", rider: null, status: "waiting", etaMin: 0, value: 1020 },
  { id: "d-4", order: "#2150", customer: "Meera Nair", area: "Aundh", km: 3.9, items: "High tea for 12", rider: "Prakash", status: "onway", etaMin: 11, value: 5880 },
  { id: "d-5", order: "#2151", customer: "Kavya Menon", area: "Sus", km: 5.1, items: "Truffle cake 1 kg", rider: null, status: "waiting", etaMin: 0, value: 1450 },
  { id: "d-6", order: "#2139", customer: "Dev Shah", area: "Baner", km: 1.1, items: "Cappuccino ×2", rider: "Imran", status: "delivered", etaMin: 0, value: 440 },
  { id: "d-7", order: "#2136", customer: "Rahul Verma", area: "Balewadi", km: 2.7, items: "Lunch bowl ×2", rider: "Prakash", status: "delivered", etaMin: 0, value: 760 },
];

/* ── Staff & time ──────────────────────────────────── */
export type Staff = { id: string; name: string; role: string; rate: number; inAt: string | null; week: number[] };
export const staff: Staff[] = [
  { id: "s-1", name: "Rahul Pawar", role: "Head chef", rate: 220, inAt: "14:00", week: [9, 9.5, 8, 0, 9, 10, 8.5] },
  { id: "s-2", name: "Sana Shaikh", role: "Barista", rate: 160, inAt: "15:30", week: [8, 8, 8.5, 8, 0, 9, 7] },
  { id: "s-3", name: "Kiran More", role: "Pastry", rate: 180, inAt: null, week: [7, 7.5, 0, 8, 8, 7, 6] },
  { id: "s-4", name: "Joseph D'Souza", role: "Floor", rate: 140, inAt: "17:00", week: [6, 0, 6.5, 7, 7, 8, 5] },
  { id: "s-5", name: "Pooja Nikam", role: "Floor", rate: 140, inAt: null, week: [0, 6, 6, 6.5, 7, 8, 0] },
  { id: "s-6", name: "Imran Khan", role: "Rider", rate: 120, inAt: "11:00", week: [8, 8, 8, 0, 8, 9, 6] },
];

/* ── Revenue ───────────────────────────────────────── */
/** Total sales per week (all channels), oldest first; last = this week. */
export const salesTrend = [512, 538, 521, 566, 549, 583, 601, 574, 612, 640, 655, 684].map((k) => k * 1000);
export const channels = [
  { label: "Dine-in", value: 371000 },
  { label: "Catering & events", value: 118000 },
  { label: "Delivery apps", value: 96000 },
  { label: "Direct orders (WhatsApp, site)", value: 71000 },
  { label: "Gift cards & other", value: 28000 },
]; // sums to 6,84,000 = this week's salesTrend

/* ── Invoices ──────────────────────────────────────── */
export type Invoice = { id: string; number: string; client: string; jobId?: string; amount: number; issuedDaysAgo: number; dueInDays: number; status: "draft" | "sent" | "paid" | "overdue"; reminders: number;
  /** Line items, before GST. Seeded invoices only carry the total. */
  items?: { name: string; qty: number; rate: number }[];
  note?: string;
};
/** INV-1187 after INV-1186: one more than the highest number so far. */
export function nextInvoiceNumber(list: Pick<Invoice, "number">[]) {
  const n = Math.max(0, ...list.map((i) => Number(i.number.replace(/\D/g, "")) || 0));
  return `INV-${n + 1}`;
}
/** GST on café food and catering. */
export const GST_RATE = 0.05;
/** Items to an invoice total, with 5% GST, rounded to the rupee. */
export const invoiceTotals = (items: { qty: number; rate: number }[]) => {
  const sub = Math.round(items.reduce((t, i) => t + i.qty * i.rate, 0));
  const gst = Math.round(sub * GST_RATE);
  return { sub, gst, total: sub + gst };
};
export const invoices: Invoice[] = [
  { id: "inv-1", number: "INV-1186", client: "91springboard Baner", jobId: "j-4", amount: 13230, issuedDaysAgo: 0, dueInDays: 15, status: "draft", reminders: 0 },
  { id: "inv-2", number: "INV-1185", client: "Pulse Studio", jobId: "j-5", amount: 12600, issuedDaysAgo: 2, dueInDays: 13, status: "sent", reminders: 0 },
  { id: "inv-3", number: "INV-1184", client: "Persistent Systems", jobId: "j-6", amount: 11550, issuedDaysAgo: 5, dueInDays: 10, status: "paid", reminders: 0 },
  { id: "inv-4", number: "INV-1181", client: "Vibgyor Baner", jobId: "j-7", amount: 9450, issuedDaysAgo: 8, dueInDays: 7, status: "sent", reminders: 1 },
  { id: "inv-5", number: "INV-1176", client: "Lens & Light Films", amount: 7800, issuedDaysAgo: 34, dueInDays: -19, status: "overdue", reminders: 2 },
  { id: "inv-6", number: "INV-1172", client: "Zen Yoga Aundh", amount: 4620, issuedDaysAgo: 41, dueInDays: -26, status: "overdue", reminders: 3 },
  { id: "inv-7", number: "INV-1169", client: "Baner Runners", amount: 3360, issuedDaysAgo: 45, dueInDays: -30, status: "paid", reminders: 1 },
];

/* ── Expenses ──────────────────────────────────────── */
/** Every expense category either edition uses; `expenseCategories` is this business's own list. */
export const EXPENSE_CATEGORIES = ["Food supplies", "Coffee", "Dairy", "Packaging", "Utilities", "Rent", "Marketing", "Repairs", "Software", "Hosting", "Contractors", "Equipment"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const expenseCategories: ExpenseCategory[] = ["Food supplies", "Coffee", "Dairy", "Packaging", "Utilities", "Rent", "Marketing", "Repairs"];
export type Expense = { id: string; vendor: string; category: ExpenseCategory; amount: number; gst: number; dayOffset: number; status: "review" | "approved" | "paid"; fromPhoto: boolean; note?: string };
export const expenses: Expense[] = [
  { id: "e-1", vendor: "Blue Tokai Roasters", category: "Coffee", amount: 18400, gst: 920, dayOffset: 0, status: "review", fromPhoto: true, note: "Read from a photo of the bill · 2 lines checked" },
  { id: "e-2", vendor: "Chitale Dairy", category: "Dairy", amount: 9640, gst: 0, dayOffset: 0, status: "review", fromPhoto: true },
  { id: "e-3", vendor: "Metro Cash & Carry", category: "Food supplies", amount: 23150, gst: 1890, dayOffset: -1, status: "approved", fromPhoto: true },
  { id: "e-4", vendor: "MSEDCL", category: "Utilities", amount: 14280, gst: 0, dayOffset: -3, status: "paid", fromPhoto: false },
  { id: "e-5", vendor: "EcoWare", category: "Packaging", amount: 6120, gst: 734, dayOffset: -4, status: "paid", fromPhoto: true },
  { id: "e-6", vendor: "Print Hub Baner", category: "Marketing", amount: 3200, gst: 576, dayOffset: -6, status: "paid", fromPhoto: true, note: "Brunch menu cards and table tents" },
  { id: "e-7", vendor: "CoolAir Services", category: "Repairs", amount: 2800, gst: 504, dayOffset: -9, status: "approved", fromPhoto: true },
  { id: "e-8", vendor: "Landlord · Baner Rd", category: "Rent", amount: 95000, gst: 17100, dayOffset: -17, status: "paid", fromPhoto: false },
];

/* ── Stock & van ───────────────────────────────────── */
export type StockItem = { id: string; name: string; where: "Kitchen" | "Bar" | "Van"; onHand: number; par: number; unit: string; supplier: string; costPerUnit: number };
export const stock: StockItem[] = [
  { id: "st-1", name: "Espresso beans · house blend", where: "Bar", onHand: 3.5, par: 12, unit: "kg", supplier: "Blue Tokai Roasters", costPerUnit: 1450 },
  { id: "st-2", name: "Oat milk", where: "Bar", onHand: 6, par: 24, unit: "L", supplier: "Metro Cash & Carry", costPerUnit: 240 },
  { id: "st-3", name: "Full-cream milk", where: "Bar", onHand: 38, par: 40, unit: "L", supplier: "Chitale Dairy", costPerUnit: 68 },
  { id: "st-4", name: "Sourdough loaves", where: "Kitchen", onHand: 14, par: 18, unit: "pcs", supplier: "Own bakery", costPerUnit: 95 },
  { id: "st-5", name: "Avocados", where: "Kitchen", onHand: 0, par: 30, unit: "pcs", supplier: "Metro Cash & Carry", costPerUnit: 85 },
  { id: "st-6", name: "Dark chocolate 54%", where: "Kitchen", onHand: 4, par: 5, unit: "kg", supplier: "Metro Cash & Carry", costPerUnit: 780 },
  { id: "st-7", name: "Takeaway cups 12 oz", where: "Bar", onHand: 900, par: 1000, unit: "pcs", supplier: "EcoWare", costPerUnit: 4 },
  { id: "st-8", name: "Coffee urns (filled)", where: "Van", onHand: 2, par: 3, unit: "urns", supplier: "—", costPerUnit: 0 },
  { id: "st-9", name: "Breakfast boxes", where: "Van", onHand: 40, par: 40, unit: "boxes", supplier: "—", costPerUnit: 0 },
  { id: "st-10", name: "Chafing dishes", where: "Van", onHand: 4, par: 6, unit: "pcs", supplier: "—", costPerUnit: 0 },
];

/* ── Compliance & certificates ─────────────────────── */
export type ComplianceItem = { id: string; name: string; authority: string; kind: "Licence" | "Certificate" | "Filing" | "Staff"; dueInDays: number; doc: string; done?: boolean };
export const compliance: ComplianceItem[] = [
  { id: "c-1", name: "GSTR-3B · November", authority: "GST", kind: "Filing", dueInDays: 2, doc: "Draft ready from your invoices and expenses" },
  { id: "c-2", name: "Staff health cards (2 of 6)", authority: "FSSAI", kind: "Staff", dueInDays: 9, doc: "Joseph and Pooja need fresh medicals" },
  { id: "c-3", name: "Pest control certificate", authority: "PMC", kind: "Certificate", dueInDays: 21, doc: "Last service 12 Sep" },
  { id: "c-4", name: "FSSAI State licence", authority: "FSSAI", kind: "Licence", dueInDays: 64, doc: "Lic. no. 115•••••0042" },
  { id: "c-5", name: "Fire NOC", authority: "PMC Fire Brigade", kind: "Certificate", dueInDays: 143, doc: "Extinguishers refilled Aug" },
  { id: "c-6", name: "Shop & Establishment (Gumasta)", authority: "Maharashtra Labour", kind: "Licence", dueInDays: 410, doc: "Intimation no. on file" },
  { id: "c-7", name: "GSTR-1 · November", authority: "GST", kind: "Filing", dueInDays: -7, doc: "Filed on time", done: true },
  { id: "c-8", name: "Eating house licence", authority: "Pune Police", kind: "Licence", dueInDays: 230, doc: "Renewed Apr" },
];

/* ── Clean data ────────────────────────────────────── */
export type DataIssue = { id: string; kind: "duplicate" | "missing" | "typo" | "format"; title: string; detail: string; fix: string; records: string[] };
export const dataIssues: DataIssue[] = [
  { id: "di-1", kind: "duplicate", title: "Priya Kulkarni appears twice", detail: "Same phone, one saved from WhatsApp, one from the website form. 14 + 2 visits.", fix: "Merge into one customer with 16 visits", records: ["Priya Kulkarni · +91 98•• ••• 118", "priya k · +91 98•• ••• 118"] },
  { id: "di-2", kind: "duplicate", title: "Rohan Desai and Rohan D.", detail: "Same email and same Sunday brunch bookings.", fix: "Merge and keep the full name", records: ["Rohan Desai · rohan.d@•••", "Rohan D. · rohan.d@•••"] },
  { id: "di-3", kind: "missing", title: "31 customers have no birthday", detail: "Birthday offers can't go to them. They've visited 4+ times.", fix: "Ask them once, politely, on their next chat", records: ["Kabir Joshi", "Farah Khan", "+29 more"] },
  { id: "di-4", kind: "typo", title: "“Cappucino” on 3 menu items", detail: "Misspelt on the website, Zomato and the printed QR menu.", fix: "Correct to “Cappuccino” everywhere", records: ["Website menu", "Zomato listing", "QR menu"] },
  { id: "di-5", kind: "format", title: "12 phone numbers without +91", detail: "WhatsApp messages to these can fail.", fix: "Add the country code", records: ["98•• ••• 210", "70•• ••• 455", "+10 more"] },
  { id: "di-6", kind: "duplicate", title: "Two Metro Cash & Carry vendors", detail: "Expenses are split across both, so supply totals look lower.", fix: "Merge vendors", records: ["Metro Cash & Carry", "METRO C&C Baner"] },
];

/* ── Calendar (this week, Monday-first offsets from today) ── */
export type CalEvent = { id: string; title: string; dayOffset: number; start: string; end: string; kind: "catering" | "event" | "staff" | "delivery" | "marketing" };
export const calendar: CalEvent[] = [
  { id: "ev-1", title: "Co-working breakfast · 40", dayOffset: 0, start: "08:00", end: "09:30", kind: "catering" },
  { id: "ev-2", title: "Book club high tea · 12", dayOffset: 0, start: "16:00", end: "18:00", kind: "event" },
  { id: "ev-3", title: "Blue Tokai delivery", dayOffset: 0, start: "10:00", end: "10:30", kind: "delivery" },
  { id: "ev-4", title: "Evening rush · 6 staff", dayOffset: 0, start: "18:30", end: "22:30", kind: "staff" },
  { id: "ev-5", title: "Birthday cake pickup", dayOffset: 1, start: "19:00", end: "19:30", kind: "catering" },
  { id: "ev-6", title: "Infosys breakfast · 60", dayOffset: 1, start: "08:30", end: "10:00", kind: "catering" },
  { id: "ev-7", title: "Weekend brunch offer goes out", dayOffset: 1, start: "09:00", end: "10:00", kind: "marketing" },
  { id: "ev-8", title: "Sunday brunch · full house", dayOffset: 2, start: "10:00", end: "13:00", kind: "event" },
  { id: "ev-9", title: "Runners meet · 18", dayOffset: 2, start: "07:00", end: "08:30", kind: "event" },
  { id: "ev-10", title: "Deep clean · closed till 11", dayOffset: 3, start: "08:00", end: "11:00", kind: "staff" },
  { id: "ev-11", title: "Metro supply run", dayOffset: 3, start: "12:00", end: "13:30", kind: "delivery" },
  { id: "ev-12", title: "Christmas office party · 35", dayOffset: 5, start: "19:00", end: "22:00", kind: "catering" },
  { id: "ev-13", title: "Christmas post goes out", dayOffset: 4, start: "11:00", end: "11:30", kind: "marketing" },
  { id: "ev-14", title: "Pest control visit", dayOffset: 4, start: "15:00", end: "16:00", kind: "staff" },
  { id: "ev-15", title: "Persistent offsite bar", dayOffset: 6, start: "09:00", end: "17:00", kind: "catering" },
];

/** "Today", "Tomorrow", "Mon 22 Dec" from an offset, in IST. */
export function dayLabel(offset: number, now = new Date()): string {
  if (offset === 0) return "Today";
  if (offset === 1) return "Tomorrow";
  if (offset === -1) return "Yesterday";
  const d = new Date(now.getTime() + offset * 86_400_000);
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(d);
}
