import type { Call, CalEvent, ComplianceItem, DataIssue, Delivery, Expense, ExpenseCategory, Invoice, Job, Opportunity, Quote, Staff, StockItem } from "../../mock/operations";

/**
 * Krasis Studio — calls, leads, proposals, projects, team, money and paperwork.
 * Figures tie together: a project's revenue is its invoice total (with 18% GST),
 * a lead's value is its proposal before GST, and this week's channels add up to sales.
 */

export type { Call, Opportunity, QuoteLine, Quote, Job, Delivery, Staff, Invoice, ExpenseCategory, Expense, StockItem, ComplianceItem, DataIssue, CalEvent } from "../../mock/operations";
export { EXPENSE_CATEGORIES, jobCost, nextInvoiceNumber, dayLabel } from "../../mock/operations";

export const GST = 0.18; // GST on design and development services

/* ── Calls ── */
export const calls: Call[] = [
  {
    id: "call-1",
    caller: "Rohan Joshi · Joshi Sweets",
    number: "+91 98220 •• •41",
    at: "17:18",
    dayOffset: 0,
    seconds: 84,
    lang: "mr",
    outcome: "booked",
    summary: "Wants a website for his sweet shop with a WhatsApp order button. Booked a call today at 7 pm and sent the Standard plan (₹20,000) on WhatsApp.",
    transcript: [
      { who: "caller", text: "नमस्कार, आमच्या मिठाईच्या दुकानासाठी वेबसाइट हवी आहे." },
      { who: "agent", text: "नमस्कार! नक्की. Standard वेबसाइट ₹20,000 — मेन्यू, फोटो आणि WhatsApp ऑर्डर बटण. आज संध्याकाळी 7 वाजता कॉल बुक करू का?" },
      { who: "caller", text: "हो, चालेल." },
      { who: "agent", text: "झालं. तपशील WhatsApp वर पाठवते." },
    ],
  },
  {
    id: "call-2",
    caller: "Persistent Systems · Marketing",
    number: "+91 20 6644 •• ••",
    at: "16:42",
    dayOffset: 0,
    seconds: 236,
    lang: "en",
    outcome: "callback",
    summary: "Needs a microsite for a tech event in January — 3 pages, registration, animations. Wants a proposal with GST by tomorrow noon. Call back to confirm scope.",
    transcript: [
      { who: "caller", text: "Hi, we need a small website for our January tech event — registration, speakers, agenda." },
      { who: "agent", text: "Happy to help. Would you like the Premium build with scroll animations, like the work on krasis.in?" },
      { who: "caller", text: "Yes, something that feels premium. Can you send a proposal with GST by tomorrow noon?" },
      { who: "agent", text: "Yes. I'll draft it now, and Arrth will call you back to confirm the scope." },
    ],
  },
  {
    id: "call-3",
    caller: "Unknown",
    number: "+91 70300 •• •12",
    at: "14:05",
    dayOffset: 0,
    seconds: 42,
    lang: "hinglish",
    outcome: "answered",
    summary: "Asked whether domain and hosting are included. Explained it's ₹4,500 a year and we set it up; sent the pricing page.",
    transcript: [
      { who: "caller", text: "Domain aur hosting website ke saath milta hai kya?" },
      { who: "agent", text: "Haan, ₹4,500 saal ka — hum sab set up kar dete hain. Pricing page WhatsApp pe bhej raha hoon." },
    ],
  },
  {
    id: "call-4",
    caller: "Vikram · 1BHK",
    number: "+91 99230 •• •07",
    at: "12:30",
    dayOffset: 0,
    seconds: 55,
    lang: "en",
    outcome: "answered",
    summary: "Changed three cocktail prices on the menu page. Confirmed they go live tonight with the page sign-off.",
    transcript: [
      { who: "caller", text: "Can you update three cocktail prices before the menu page goes live?" },
      { who: "agent", text: "Of course — noted. They'll be live tonight with the sign-off." },
    ],
  },
  {
    id: "call-5",
    caller: "Unknown",
    number: "+91 81490 •• •55",
    at: "22:12",
    dayOffset: -1,
    seconds: 0,
    lang: "en",
    outcome: "missed",
    summary: "Called after studio hours. Krasis One sent a WhatsApp with the portfolio and a link to book a discovery call.",
    transcript: [],
  },
  {
    id: "call-6",
    caller: "Tanya Fitness",
    number: "+91 98500 •• •90",
    at: "18:20",
    dayOffset: -1,
    seconds: 102,
    lang: "en",
    outcome: "booked",
    summary: "Gym owner, saw Ballr on Instagram. Booked a discovery call for today at 8 pm on Google Meet.",
    transcript: [
      { who: "caller", text: "I saw the Ballr website on Instagram — can you do something like that for my gym?" },
      { who: "agent", text: "Absolutely. I've booked a discovery call for tomorrow at 8 pm on Google Meet." },
    ],
  },
];

/* ── Leads (value = the proposal before GST) ── */
export const opportunities: Opportunity[] = [
  { id: "op-1", name: "Persistent event microsite", contact: "Marketing desk", source: "Call", value: 34500, stage: "new", next: "Call back to confirm scope by noon", ageDays: 0 },
  { id: "op-2", name: "Meher Interiors · Premium website", contact: "Meher", source: "Website", value: 25000, stage: "talking", next: "Discovery call today, 6 pm", ageDays: 0 },
  { id: "op-3", name: "Tanya Fitness · Premium website", contact: "Tanya", source: "Instagram", value: 31000, stage: "quoted", next: "Proposal viewed twice — nudge Friday", ageDays: 3 },
  { id: "op-4", name: "2BHK care plan", contact: "Kunal Shah", source: "WhatsApp", value: 36000, stage: "quoted", next: "Waiting until after Thursday's launch", ageDays: 5 },
  { id: "op-5", name: "Home Decor relaunch", contact: "Nikita M.", source: "Referral", value: 25000, stage: "won", next: "Design sprint tomorrow", ageDays: 8 },
  { id: "op-6", name: "Joshi Sweets website", contact: "Rohan Joshi", source: "WhatsApp", value: 20000, stage: "talking", next: "Call today, 7 pm · asked in Marathi", ageDays: 0 },
  { id: "op-7", name: "Saffron Table menu site", contact: "Owner", source: "Call", value: 20000, stage: "lost", next: "Went with a template builder", ageDays: 14 },
];

/* ── Proposals ── */
export const quoteTotal = (q: Quote) => {
  const sub = q.lines.reduce((t, l) => t + l.qty * l.rate, 0);
  return { sub, gst: Math.round(sub * GST), total: Math.round(sub * (1 + GST)) };
};

export const quotes: Quote[] = [
  { id: "q-1", number: "Q-0142", client: "Persistent Systems", event: "Event microsite, 3 pages", dayOffset: 14, status: "draft", lines: [{ item: "Premium website", qty: 1, rate: 25000 }, { item: "Extra page", qty: 2, rate: 2500 }, { item: "Copywriting, per page", qty: 3, rate: 1500 }] },
  { id: "q-2", number: "Q-0139", client: "Tanya Fitness", event: "Premium gym website", dayOffset: 21, status: "viewed", sentDaysAgo: 3, lines: [{ item: "Premium website", qty: 1, rate: 25000 }, { item: "Copywriting, per page", qty: 4, rate: 1500 }] },
  { id: "q-3", number: "Q-0137", client: "2BHK", event: "Care plan, 12 months", dayOffset: 3, status: "sent", sentDaysAgo: 5, lines: [{ item: "Website care plan, monthly", qty: 12, rate: 3000 }] },
  { id: "q-4", number: "Q-0134", client: "Home Decor", event: "Website relaunch", dayOffset: 18, status: "accepted", sentDaysAgo: 8, lines: [{ item: "Premium website", qty: 1, rate: 25000 }] },
  { id: "q-5", number: "Q-0131", client: "Saffron Table", event: "Menu website", dayOffset: -4, status: "declined", sentDaysAgo: 14, lines: [{ item: "Standard website", qty: 1, rate: 20000 }] },
];

/* ── Projects ── guests = pages; costs: food = freelancers, staff = team time, delivery = hosting & tools */
export const jobs: Job[] = [
  { id: "j-1", title: "Premium website", client: "Luminae", dayOffset: -3, guests: 7, revenue: 29500, costs: { food: 4000, staff: 9600, delivery: 1200, other: 500 }, stage: "done", lead: "Isha" },
  { id: "j-2", title: "Menu & bookings page", client: "1BHK · Bar Haute Kitchen", dayOffset: 0, guests: 2, revenue: 8850, costs: { food: 0, staff: 3200, delivery: 300, other: 0 }, stage: "out", lead: "Dev" },
  { id: "j-3", title: "Premium website", client: "2BHK", dayOffset: 3, guests: 8, revenue: 29500, costs: { food: 6000, staff: 10400, delivery: 1200, other: 600 }, stage: "out", lead: "Arrth" },
  { id: "j-4", title: "Website relaunch", client: "Home Decor", dayOffset: 18, guests: 9, revenue: 29500, costs: { food: 3000, staff: 8800, delivery: 1200, other: 400 }, stage: "prepping", lead: "Isha" },
  { id: "j-5", title: "Portfolio website", client: "Neha Iyer", dayOffset: 21, guests: 5, revenue: 23600, costs: { food: 0, staff: 7200, delivery: 900, other: 300 }, stage: "booked", lead: "Dev" },
  { id: "j-6", title: "Launch website", client: "Ballr", dayOffset: -10, guests: 6, revenue: 23600, costs: { food: 2500, staff: 8000, delivery: 900, other: 200 }, stage: "done", lead: "Arrth" },
  { id: "j-7", title: "Scroll animations add-on", client: "Ballr", dayOffset: -6, guests: 3, revenue: 5900, costs: { food: 1500, staff: 2400, delivery: 0, other: 0 }, stage: "done", lead: "Omkar" },
];

/* ── No deliveries or vans in a studio ── */
export const riders: { id: string; name: string; vehicle: string; phone: string }[] = [];
export const deliveries: Delivery[] = [];

/* ── Team ── rate = ₹ per hour */
export const staff: Staff[] = [
  { id: "s-1", name: "Arrth", role: "Founder · design lead", rate: 900, inAt: "10:00", week: [9, 9.5, 8, 9, 10, 4, 0] },
  { id: "s-2", name: "Isha Kulkarni", role: "UI designer", rate: 600, inAt: "10:30", week: [8, 8, 8.5, 8, 8, 0, 0] },
  { id: "s-3", name: "Dev Patil", role: "Front-end developer", rate: 650, inAt: "11:00", week: [8, 9, 8, 8.5, 9, 3, 0] },
  { id: "s-4", name: "Omkar Pawar", role: "Motion developer · freelance", rate: 700, inAt: null, week: [0, 5, 6, 0, 4, 0, 0] },
  { id: "s-5", name: "Sara D'Souza", role: "Copywriter · freelance", rate: 450, inAt: null, week: [3, 0, 4, 2, 0, 0, 0] },
];

/* ── Revenue ── total billed per week, oldest first; last = this week */
export const salesTrend = [118, 132, 109, 141, 150, 128, 162, 171, 158, 184, 196, 212].map((k) => k * 1000);
export const channels = [
  { label: "Website projects", value: 150000 },
  { label: "Premium add-ons & animation", value: 25000 },
  { label: "Care plans", value: 18000 },
  { label: "Branding & copy", value: 12000 },
  { label: "Domains & hosting", value: 7000 },
]; // sums to 2,12,000 = this week's salesTrend

/* ── Invoices ── */
export const GST_RATE = 0.18;
export const invoiceTotals = (items: { qty: number; rate: number }[]) => {
  const sub = Math.round(items.reduce((t, i) => t + i.qty * i.rate, 0));
  const gst = Math.round(sub * GST_RATE);
  return { sub, gst, total: sub + gst };
};
export const invoices: Invoice[] = [
  { id: "inv-1", number: "INV-2046", client: "1BHK · Bar Haute Kitchen", jobId: "j-2", amount: 8850, issuedDaysAgo: 0, dueInDays: 15, status: "draft", reminders: 0 },
  { id: "inv-2", number: "INV-2045", client: "Luminae", jobId: "j-1", amount: 29500, issuedDaysAgo: 2, dueInDays: 13, status: "sent", reminders: 0 },
  { id: "inv-3", number: "INV-2044", client: "Ballr", jobId: "j-7", amount: 5900, issuedDaysAgo: 5, dueInDays: 10, status: "paid", reminders: 0 },
  { id: "inv-4", number: "INV-2042", client: "Ballr", jobId: "j-6", amount: 23600, issuedDaysAgo: 9, dueInDays: 6, status: "sent", reminders: 1 },
  { id: "inv-5", number: "INV-2036", client: "Mocha Lane Aundh", amount: 11800, issuedDaysAgo: 34, dueInDays: -19, status: "overdue", reminders: 2 },
  { id: "inv-6", number: "INV-2031", client: "Zen Yoga Aundh", amount: 7080, issuedDaysAgo: 41, dueInDays: -26, status: "overdue", reminders: 3 },
  { id: "inv-7", number: "INV-2029", client: "Pulse Studio", amount: 17700, issuedDaysAgo: 45, dueInDays: -30, status: "paid", reminders: 1 },
];

/* ── Expenses ── */
export const expenseCategories: ExpenseCategory[] = ["Software", "Hosting", "Contractors", "Equipment", "Marketing", "Utilities", "Rent", "Repairs"];
export const expenses: Expense[] = [
  { id: "e-1", vendor: "Figma", category: "Software", amount: 4100, gst: 738, dayOffset: 0, status: "review", fromPhoto: true, note: "Read from the emailed receipt · 3 seats" },
  { id: "e-2", vendor: "Omkar Pawar (freelance)", category: "Contractors", amount: 18000, gst: 0, dayOffset: 0, status: "review", fromPhoto: false, note: "Motion work · Ballr and 2BHK" },
  { id: "e-3", vendor: "Vercel", category: "Hosting", amount: 1700, gst: 306, dayOffset: -1, status: "approved", fromPhoto: false },
  { id: "e-4", vendor: "MSEDCL", category: "Utilities", amount: 2900, gst: 0, dayOffset: -3, status: "paid", fromPhoto: false },
  { id: "e-5", vendor: "Google Workspace", category: "Software", amount: 1380, gst: 248, dayOffset: -4, status: "paid", fromPhoto: false },
  { id: "e-6", vendor: "Print Hub Baner", category: "Marketing", amount: 1800, gst: 324, dayOffset: -6, status: "paid", fromPhoto: true, note: "Business cards and a launch poster" },
  { id: "e-7", vendor: "Croma Baner", category: "Equipment", amount: 18500, gst: 3330, dayOffset: -9, status: "approved", fromPhoto: true, note: "27-inch monitor for Dev" },
  { id: "e-8", vendor: "Landlord · Baner Rd", category: "Rent", amount: 22000, gst: 3960, dayOffset: -17, status: "paid", fromPhoto: false },
];

/* ── No stock or vans in a studio ── */
export const stock: StockItem[] = [];

/* ── Compliance ── */
export const compliance: ComplianceItem[] = [
  { id: "c-1", name: "GSTR-3B · November", authority: "GST", kind: "Filing", dueInDays: 2, doc: "Draft ready from your invoices and expenses" },
  { id: "c-2", name: "Professional tax · December", authority: "Maharashtra PT", kind: "Staff", dueInDays: 10, doc: "3 team members on payroll" },
  { id: "c-3", name: "Client domains renewing (3)", authority: "Domain registrar", kind: "Certificate", dueInDays: 12, doc: "Ballr, 1BHK and Pulse — renew or hand over" },
  { id: "c-4", name: "krasis.in domain", authority: "Domain registrar", kind: "Licence", dueInDays: 38, doc: "Auto-renew on, card ends 4410" },
  { id: "c-5", name: "TDS return · Q3", authority: "Income Tax", kind: "Filing", dueInDays: 41, doc: "2 freelancer payments with TDS" },
  { id: "c-6", name: "Udyam (MSME) registration", authority: "Ministry of MSME", kind: "Licence", dueInDays: 400, doc: "Certificate on file" },
  { id: "c-7", name: "GSTR-1 · November", authority: "GST", kind: "Filing", dueInDays: -7, doc: "Filed on time", done: true },
  { id: "c-8", name: "Shop & Establishment (Gumasta)", authority: "Maharashtra Labour", kind: "Licence", dueInDays: 410, doc: "Intimation no. on file" },
];

/* ── Clean data ── */
export const dataIssues: DataIssue[] = [
  { id: "di-1", kind: "duplicate", title: "Ballr appears twice", detail: "Same phone, one saved from Instagram, one from WhatsApp. 2 projects + 1 lead.", fix: "Merge into one client with 2 projects", records: ["Ballr · +91 97•• ••• 508", "ballr official · +91 97•• ••• 508"] },
  { id: "di-2", kind: "duplicate", title: "Meher Interiors and Meher Design", detail: "Same email, same enquiry from the website and Instagram.", fix: "Merge and keep “Meher Interiors”", records: ["Meher Interiors · hello@•••", "Meher Design · hello@•••"] },
  { id: "di-3", kind: "missing", title: "19 leads have no budget noted", detail: "Proposals go out without knowing if Standard or Premium fits.", fix: "Ask once, politely, before the discovery call", records: ["Studio Kaya", "Saffron Table", "+17 more"] },
  { id: "di-4", kind: "typo", title: "“Luminea” on 2 invoices", detail: "The client's name is misspelt on INV-2038 and the Luminae proposal.", fix: "Correct to “Luminae” everywhere", records: ["INV-2038", "Proposal Q-0128"] },
  { id: "di-5", kind: "format", title: "9 phone numbers without +91", detail: "WhatsApp messages to these can fail.", fix: "Add the country code", records: ["98•• ••• 210", "70•• ••• 455", "+7 more"] },
  { id: "di-6", kind: "duplicate", title: "Two Figma vendors", detail: "Software spend is split across both, so it looks lower than it is.", fix: "Merge vendors", records: ["Figma", "FIGMA INC"] },
];

/* ── Calendar ── kinds: catering = client work, event = meeting, delivery = launch */
export const calendar: CalEvent[] = [
  { id: "ev-1", title: "Luminae launch check-in", dayOffset: 0, start: "10:00", end: "10:30", kind: "event" },
  { id: "ev-2", title: "Ballr animation review", dayOffset: 0, start: "13:00", end: "14:00", kind: "event" },
  { id: "ev-3", title: "2BHK homepage walkthrough", dayOffset: 0, start: "17:00", end: "17:45", kind: "event" },
  { id: "ev-4", title: "Meher Interiors · discovery", dayOffset: 0, start: "18:00", end: "18:30", kind: "event" },
  { id: "ev-5", title: "Home Decor design sprint", dayOffset: 1, start: "10:00", end: "13:00", kind: "catering" },
  { id: "ev-6", title: "New Year offer goes out", dayOffset: 1, start: "11:00", end: "11:30", kind: "marketing" },
  { id: "ev-7", title: "Neha Iyer kickoff", dayOffset: 1, start: "15:00", end: "15:45", kind: "event" },
  { id: "ev-8", title: "2BHK mobile speed fixes", dayOffset: 2, start: "10:00", end: "16:00", kind: "catering" },
  { id: "ev-9", title: "Luminae case study post", dayOffset: 2, start: "18:00", end: "18:30", kind: "marketing" },
  { id: "ev-10", title: "Client domain renewals", dayOffset: 2, start: "15:00", end: "15:30", kind: "staff" },
  { id: "ev-11", title: "2BHK launch", dayOffset: 3, start: "11:00", end: "12:00", kind: "delivery" },
  { id: "ev-12", title: "Team review · January plan", dayOffset: 3, start: "16:00", end: "17:00", kind: "staff" },
  { id: "ev-13", title: "Studio closed · Christmas", dayOffset: 4, start: "10:00", end: "20:00", kind: "staff" },
  { id: "ev-14", title: "Process reel goes out", dayOffset: 5, start: "18:00", end: "18:30", kind: "marketing" },
  { id: "ev-15", title: "Home Decor moodboard review", dayOffset: 6, start: "11:00", end: "12:00", kind: "event" },
];
