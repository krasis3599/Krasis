import { BASE } from "@/lib/base";

/**
 * Seed data for Orders, Customers, Campaigns, Creatives, Ads, Reviews, Website and Automations.
 * Figures tie back to emberOak.ts: 21 orders today, the attributed-revenue breakdown
 * (brunch ₹38,400, win-back ₹21,800, reviews & repeat ₹24,200) and the items waiting in
 * Approvals. Ads are parked (lib/features.ts); their seed stays here for when they return.
 */

const photo = (f: string) => `${BASE}/photos/ember-oak/${f}.webp`;

/* ───────────── Orders (today: 21) ───────────── */

export type OrderChannel = "Counter" | "Zomato" | "Swiggy" | "WhatsApp" | "Website";
export type OrderStatus = "new" | "preparing" | "ready" | "out" | "done";
export type Order = {
  id: string;
  number: number;
  customer: string;
  channel: OrderChannel;
  kind: "Dine-in" | "Pickup" | "Delivery";
  items: { name: string; qty: number; price: number }[];
  placed: string; // HH:mm
  status: OrderStatus;
  late?: boolean;
  note?: string;
};

const o = (number: number, customer: string, channel: OrderChannel, kind: Order["kind"], placed: string, status: OrderStatus, items: [string, number, number][], extra: Partial<Order> = {}): Order => ({
  id: `o${number}`,
  number,
  customer,
  channel,
  kind,
  placed,
  status,
  items: items.map(([name, qty, price]) => ({ name, qty, price })),
  ...extra,
});

export const orders: Order[] = [
  o(1041, "Kabir Joshi", "WhatsApp", "Pickup", "18:15", "preparing", [["Cold brew", 1, 240]], { late: true, note: "Waiting outside — asked twice" }),
  o(1040, "Ananya Iyer", "WhatsApp", "Pickup", "18:05", "ready", [["Chocolate truffle cake · 1 kg", 1, 1450]], { note: "“Happy Birthday Riya” on top" }),
  o(1039, "Farah Khan", "WhatsApp", "Pickup", "17:42", "done", [["Oat-milk latte", 2, 260], ["Banana bread (vegan)", 1, 180]]),
  o(1042, "Rhea Kapoor", "Zomato", "Delivery", "19:12", "new", [["Eggs Benedict", 1, 420], ["Cappuccino", 2, 220]]),
  o(1043, "Vikram Sethi", "Swiggy", "Delivery", "19:18", "new", [["Belgian waffle, berries", 2, 340], ["Cold brew", 2, 240]]),
  o(1038, "Table T3", "Counter", "Dine-in", "17:30", "done", [["Pour-over (single origin)", 2, 320], ["Avocado sourdough toast", 1, 380]]),
  o(1037, "Nikhil Rao", "Swiggy", "Delivery", "17:10", "out", [["Avocado sourdough toast", 2, 380], ["Oat-milk latte", 1, 260]], { note: "Rider Sameer · 6 min away" }),
  o(1036, "Isha Bhat", "Website", "Pickup", "16:55", "done", [["Banana bread (vegan)", 4, 180]]),
  o(1035, "Table T5", "Counter", "Dine-in", "16:30", "done", [["Cappuccino", 3, 220], ["Belgian waffle, berries", 1, 340]]),
  o(1034, "Rahul Verma", "Counter", "Dine-in", "16:28", "done", [["Cold brew", 1, 240], ["Eggs Benedict", 1, 420]]),
  o(1033, "Pooja Menon", "Zomato", "Delivery", "15:40", "done", [["Eggs Benedict", 2, 420]]),
  o(1032, "Aarav Shah", "Website", "Pickup", "14:20", "done", [["Chocolate truffle cake · 1 kg", 1, 1450]]),
  o(1031, "Table T4", "Counter", "Dine-in", "13:05", "done", [["Eggs Benedict", 3, 420], ["Cappuccino", 4, 220], ["Oat-milk latte", 2, 260]], { note: "Ishita’s birthday table" }),
  o(1030, "Meghna Das", "Swiggy", "Delivery", "12:48", "done", [["Avocado sourdough toast", 1, 380], ["Cold brew", 1, 240]]),
  o(1029, "Table T2", "Counter", "Dine-in", "12:10", "done", [["Pour-over (single origin)", 1, 320]]),
  o(1028, "Siddharth Pai", "Zomato", "Delivery", "11:35", "done", [["Belgian waffle, berries", 1, 340], ["Cappuccino", 1, 220]]),
  o(1027, "Table T5", "Counter", "Dine-in", "10:40", "done", [["Avocado sourdough toast", 2, 380], ["Oat-milk latte", 2, 260], ["Banana bread (vegan)", 1, 180]]),
  o(1026, "Arjun Mehta", "Counter", "Dine-in", "09:10", "done", [["Cappuccino", 4, 220], ["Eggs Benedict", 2, 420]]),
  o(1025, "Kavya Menon", "WhatsApp", "Pickup", "08:55", "done", [["Cold brew", 2, 240]]),
  o(1024, "Table T1", "Counter", "Dine-in", "08:40", "done", [["Cappuccino", 2, 220], ["Banana bread (vegan)", 2, 180]]),
  o(1023, "Gaurav Kulkarni", "Swiggy", "Delivery", "08:20", "done", [["Pour-over (single origin)", 2, 320], ["Avocado sourdough toast", 1, 380]]),
];
export const orderTotal = (x: Order) => x.items.reduce((t, i) => t + i.qty * i.price, 0);

/* ───────────── Customers ───────────── */

export type Segment = "vip" | "regular" | "new" | "lapsing";
export type Customer = {
  id: string;
  name: string;
  phone: string;
  visits: number;
  ltv: number;
  lastDays: number; // days since last visit
  lang: "EN" | "HI" | "MR" | "HI·EN";
  segment: Segment;
  optedIn: boolean;
  favourite: string;
  birthday?: string;
  note?: string;
};

export const customersOnFile = 1316;
export const optedIn = 842; // matches the brunch offer's audience

export const customers: Customer[] = [
  { id: "c1", name: "Meera Nair", phone: "98201 •• 114", visits: 21, ltv: 14650, lastDays: 1, lang: "EN", segment: "vip", optedIn: true, favourite: "Pour-over", birthday: "2 Feb", note: "Always the window table" },
  { id: "c2", name: "Priya Kulkarni", phone: "98904 •• 271", visits: 14, ltv: 9840, lastDays: 0, lang: "EN", segment: "vip", optedIn: true, favourite: "Oat-milk latte", note: "Booked for 2 on Sunday" },
  { id: "c3", name: "Ananya Iyer", phone: "97300 •• 508", visits: 9, ltv: 6230, lastDays: 4, lang: "HI·EN", segment: "regular", optedIn: true, favourite: "Chocolate truffle cake", birthday: "28 Dec" },
  { id: "c4", name: "Kabir Joshi", phone: "99230 •• 640", visits: 6, ltv: 4120, lastDays: 0, lang: "EN", segment: "regular", optedIn: true, favourite: "Cold brew", note: "Pickup ran late today" },
  { id: "c5", name: "Arjun Mehta", phone: "98500 •• 932", visits: 8, ltv: 3980, lastDays: 0, lang: "EN", segment: "regular", optedIn: true, favourite: "Cappuccino" },
  { id: "c6", name: "Sachin Jadhav", phone: "90110 •• 455", visits: 3, ltv: 1860, lastDays: 12, lang: "MR", segment: "regular", optedIn: true, favourite: "Eggs Benedict", note: "Needs parking" },
  { id: "c7", name: "Farah Khan", phone: "98923 •• 017", visits: 5, ltv: 2310, lastDays: 0, lang: "HI", segment: "regular", optedIn: true, favourite: "Oat-milk latte" },
  { id: "c8", name: "Kavya Menon", phone: "95520 •• 388", visits: 7, ltv: 3420, lastDays: 0, lang: "EN", segment: "regular", optedIn: false, favourite: "Cold brew" },
  { id: "c9", name: "Rohan Deshpande", phone: "98815 •• 720", visits: 4, ltv: 1540, lastDays: 3, lang: "EN", segment: "regular", optedIn: true, favourite: "Cappuccino", note: "Left a 3★ review" },
  { id: "c10", name: "Rhea Kapoor", phone: "88060 •• 143", visits: 1, ltv: 860, lastDays: 0, lang: "EN", segment: "new", optedIn: true, favourite: "Eggs Benedict" },
  { id: "c11", name: "Isha Bhat", phone: "97640 •• 266", visits: 1, ltv: 720, lastDays: 0, lang: "EN", segment: "new", optedIn: true, favourite: "Banana bread (vegan)" },
  { id: "c12", name: "Aditya Kulkarni", phone: "98222 •• 581", visits: 2, ltv: 1180, lastDays: 9, lang: "MR", segment: "new", optedIn: true, favourite: "Belgian waffle" },
  { id: "c13", name: "Neha Sharma", phone: "99700 •• 802", visits: 11, ltv: 5260, lastDays: 41, lang: "HI", segment: "lapsing", optedIn: true, favourite: "Avocado toast", birthday: "9 Jan" },
  { id: "c14", name: "Dev Shah", phone: "98673 •• 314", visits: 6, ltv: 2840, lastDays: 38, lang: "EN", segment: "lapsing", optedIn: true, favourite: "Cold brew", note: "No-show today at 12 pm" },
  { id: "c15", name: "Tanvi Deshmukh", phone: "93720 •• 655", visits: 9, ltv: 4410, lastDays: 52, lang: "MR", segment: "lapsing", optedIn: true, favourite: "Pour-over" },
  { id: "c16", name: "Omkar Pawar", phone: "98810 •• 093", visits: 5, ltv: 2190, lastDays: 33, lang: "MR", segment: "lapsing", optedIn: false, favourite: "Cappuccino" },
];

/* ───────────── Campaigns ───────────── */

export type CampaignStatus = "waiting" | "scheduled" | "running" | "done" | "draft";
export type Campaign = {
  id: string;
  name: string;
  offer: string;
  channel: "WhatsApp" | "Instagram" | "SMS";
  audience: number;
  when: string;
  status: CampaignStatus;
  approvalId?: string;
  sent?: number;
  read?: number;
  replies?: number;
  visits?: number;
  revenue?: number;
  cost: number;
  message: string;
  photo: string;
};

export const campaigns: Campaign[] = [
  { id: "cp1", name: "Sunday brunch offer", offer: "15% off · Sundays 10 am – 1 pm", channel: "WhatsApp", audience: 842, when: "This Sunday, 8 am", status: "waiting", approvalId: "ap-brunch", cost: 270, photo: photo("brunch"), message: "Hi {name}! This Sunday, brunch at Ember & Oak is 15% off for you — 10 am to 1 pm. Show this message at the counter. ☕" },
  { id: "cp2", name: "Sunday brunch offer · last week", offer: "15% off · Sunday 10 am – 1 pm", channel: "WhatsApp", audience: 806, when: "Last Sunday", status: "done", sent: 806, read: 711, replies: 96, visits: 88, revenue: 38400, cost: 258, photo: photo("brunch"), message: "Hi {name}! This Sunday, brunch at Ember & Oak is 15% off for you — 10 am to 1 pm. Show this message at the counter. ☕" },
  { id: "cp3", name: "Christmas cake pre-orders", offer: "1 kg truffle cake · order by 23 Dec", channel: "WhatsApp", audience: 842, when: "Mon 21 Dec, 11 am", status: "scheduled", cost: 270, photo: photo("cheers"), message: "Christmas is almost here, {name}! 🎄 Pre-order our 1 kg chocolate truffle cake by 23 Dec and pick it up fresh on the 24th. Reply CAKE to order." },
  { id: "cp4", name: "New Year’s Eve dinner", offer: "Set menu ₹1,800 · 31 Dec", channel: "WhatsApp", audience: 842, when: "Not scheduled", status: "draft", cost: 270, photo: photo("dinner"), message: "Ring in 2027 with us, {name} ✨ A 4-course set dinner on 31 Dec for ₹1,800 a person, live acoustic set from 9 pm. Reply BOOK to hold a table." },
  { id: "cp5", name: "Winter menu launch", offer: "New hot chocolate & spiced latte", channel: "Instagram", audience: 4200, when: "1 Dec", status: "done", sent: 4200, read: 2950, replies: 41, visits: 63, revenue: 22600, cost: 0, photo: photo("latte-plants"), message: "Winter is here ☕ Try our new spiced latte and thick hot chocolate — all December at Ember & Oak, Baner." },
];

/* ───────────── Creatives ───────────── */

export type CreativeStatus = "draft" | "scheduled" | "posted";
export type Creative = { id: string; title: string; format: "Post" | "Story" | "Reel cover"; photo: string; caption: string; status: CreativeStatus; when: string; reach?: number; likes?: number; saves?: number; overlay: string };

export const creatives: Creative[] = [
  { id: "cr1", title: "Christmas week", format: "Post", photo: photo("cheers"), overlay: "Christmas, by the cup.", caption: "Christmas week at Ember & Oak 🎄 Spiced lattes all day — and our 1 kg truffle cake if you pre-order on WhatsApp by 23 Dec.", status: "draft", when: "Suggested for Mon 21 Dec" },
  { id: "cr2", title: "Sunday brunch", format: "Story", photo: photo("brunch"), overlay: "Sunday brunch · 15% off", caption: "Sunday brunch is 15% off from 10 am to 1 pm. Bring your people. 🥞", status: "draft", when: "Goes with the brunch offer" },
  { id: "cr3", title: "Pour-over ritual", format: "Reel cover", photo: photo("pour-over"), overlay: "Slow coffee, Baner.", caption: "Single-origin pour-over, brewed slow. Ask your barista what’s on today. ☕", status: "scheduled", when: "Sat 19 Dec, 6 pm" },
  { id: "cr4", title: "Winter menu", format: "Post", photo: photo("latte-plants"), overlay: "Spiced latte is back.", caption: "Winter is here ☕ Try our new spiced latte and thick hot chocolate — all December.", status: "posted", when: "1 Dec", reach: 4200, likes: 386, saves: 51 },
  { id: "cr5", title: "Fresh beans", format: "Post", photo: photo("beans"), overlay: "Roasted this week.", caption: "This week’s beans: a Chikmagalur natural with notes of jaggery and plum.", status: "posted", when: "12 Dec", reach: 2860, likes: 241, saves: 37 },
  { id: "cr6", title: "Evenings on the terrace", format: "Story", photo: photo("terrace"), overlay: "Open till 11 pm.", caption: "Winter evenings on the terrace, open till 11 pm. 🌙", status: "posted", when: "15 Dec", reach: 1930, likes: 162, saves: 12 },
];

/* ───────────── Ads ───────────── */

export type AdStatus = "waiting" | "running" | "paused" | "ended";
export type Ad = { id: string; name: string; where: string; radiusKm: number; perDay: number; days: number; spent: number; status: AdStatus; approvalId?: string; reach?: number; chats?: number; bookings?: number; revenue?: number; photo: string; when: string };

export const adBudget = 5000;
export const ads: Ad[] = [
  { id: "ad1", name: "Weekend brunch", where: "Instagram & Facebook", radiusKm: 3, perDay: 400, days: 5, spent: 0, status: "waiting", approvalId: "ap-ad", photo: photo("latte-plants"), when: "Starts Fri once approved" },
  { id: "ad2", name: "Weekend brunch · last weekend", where: "Instagram", radiusKm: 3, perDay: 400, days: 3, spent: 1200, status: "ended", reach: 17800, chats: 64, bookings: 23, revenue: 12200, photo: photo("brunch"), when: "11 – 13 Dec" },
  { id: "ad3", name: "Winter menu launch", where: "Instagram & Facebook", radiusKm: 5, perDay: 400, days: 5, spent: 2000, status: "ended", reach: 31400, chats: 88, bookings: 30, revenue: 22600, photo: photo("hall"), when: "1 – 5 Dec" },
]; // spent this month: 1,200 + 2,000 = 3,200 of 5,000

/** Ad spend per day this month (₹), for the chart; sums to 3,200. */
export const adDaily = [400, 400, 400, 400, 400, 0, 0, 0, 0, 0, 400, 400, 400, 0, 0, 0, 0, 0, 0];

/* ───────────── Reviews ───────────── */

export type ReviewStatus = "waiting" | "drafted" | "replied";
export type Review = { id: string; author: string; stars: number; text: string; daysAgo: number; source: "Google" | "Zomato"; status: ReviewStatus; reply?: string; approvalId?: string };

export const rating = { google: 4.6, count: 318, zomato: 4.4 };
export const reviews: Review[] = [
  { id: "rv1", author: "Rohan D.", stars: 3, text: "Coffee great, service slow on Saturday.", daysAgo: 1, source: "Google", status: "waiting", approvalId: "ap-review", reply: "Thank you, Rohan — and sorry about the wait on Saturday. We've added a second barista on weekends from this week. Your next cappuccino is on us. — Team Ember & Oak" },
  { id: "rv2", author: "Sneha P.", stars: 5, text: "Best pour-over in Baner. Lovely staff!", daysAgo: 0, source: "Google", status: "drafted", reply: "Thank you so much, Sneha! We’ll tell the team — see you at the bar for the next single origin. ☕" },
  { id: "rv3", author: "Farah K.", stars: 4, text: "Loved the waffles, music a bit loud in the evening.", daysAgo: 0, source: "Google", status: "drafted", reply: "Thanks Farah! Glad you loved the waffles — and noted on the music, we’ve turned the evening playlist down a notch." },
  { id: "rv4", author: "Aditya K.", stars: 5, text: "Window seats, great eggs Benedict, quick service on a weekday.", daysAgo: 2, source: "Zomato", status: "replied", reply: "Thank you, Aditya! The window seats are the best in the house — see you soon." },
  { id: "rv5", author: "Meera N.", stars: 5, text: "My second home in Baner. The team remembers my order every time.", daysAgo: 3, source: "Google", status: "replied", reply: "Meera, you’re family here. Thank you for 21 lovely visits! 💛" },
  { id: "rv6", author: "Siddharth P.", stars: 2, text: "Delivery took 55 minutes and the waffle was soggy.", daysAgo: 5, source: "Zomato", status: "replied", reply: "Sorry, Siddharth — that’s not how our waffles should arrive. We’ve switched to vented boxes for delivery. A fresh one is on us next time." },
  { id: "rv7", author: "Pooja M.", stars: 5, text: "Birthday cake was perfect and on time.", daysAgo: 6, source: "Google", status: "replied", reply: "So happy the cake made the day, Pooja! 🎂" },
];

/* ───────────── Website ───────────── */

export const site = {
  url: "emberandoak.krasisone.site",
  visitsWeek: 2940,
  bookingsWeek: 96,
  ordersWeek: 141,
  conversion: 0.081,
};

/* ───────────── Automations ───────────── */

export type Automation = {
  id: string;
  name: string;
  trigger: string;
  action: string;
  on: boolean;
  askFirst: boolean;
  sentMonth: number;
  result: string;
  revenue?: number;
  message: string;
};

export const automations: Automation[] = [
  { id: "au1", name: "Win back regulars", trigger: "A regular hasn’t visited in 30 days", action: "Send a WhatsApp with a free dessert on their next visit", on: true, askFirst: false, sentMonth: 214, result: "41 came back", revenue: 21800, message: "Hi {name}, we’ve missed you at Ember & Oak! Your next dessert is on us this week — just show this message. 🍰" },
  { id: "au2", name: "Review follow-up", trigger: "A guest visits for the 1st or 2nd time", action: "Thank them the next morning and ask for a Google review", on: true, askFirst: false, sentMonth: 486, result: "58 new reviews", revenue: 24200, message: "Thanks for coming by yesterday, {name}! If you enjoyed it, a quick Google review helps us a lot: {review_link} ☕" },
  { id: "au3", name: "Birthday treat", trigger: "7 days before a customer’s birthday", action: "Offer a free slice of cake with any order that week", on: true, askFirst: false, sentMonth: 37, result: "19 birthday visits", message: "Happy early birthday, {name}! 🎂 Come in any day this week and the cake slice is on us." },
  { id: "au4", name: "Booking reminder", trigger: "2 hours before a booking", action: "Confirm the table and share directions and parking", on: true, askFirst: false, sentMonth: 318, result: "No-shows down to 4%", message: "See you at {time}, {name}! Your table for {party} is ready. Parking is free in the lane behind us. Reply 1 to confirm." },
  { id: "au5", name: "No-show follow-up", trigger: "A booking doesn’t turn up", action: "Send a friendly note offering to rebook", on: true, askFirst: true, sentMonth: 14, result: "6 rebooked", message: "We missed you today, {name}! No worries at all — want me to hold a table for another day?" },
  { id: "au6", name: "Cake re-order", trigger: "11 months after a celebration cake order", action: "Remind them before the next birthday or anniversary", on: false, askFirst: true, sentMonth: 0, result: "Off", message: "Hi {name}! Last year we made a cake for a special day around now — want us to bake one again? 🎂" },
];
