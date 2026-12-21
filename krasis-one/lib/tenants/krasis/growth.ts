import { BASE } from "@/lib/base";
import type { Ad, Automation, Campaign, Creative, Customer, Order, Review } from "../../mock/growth";

/**
 * Krasis Studio — clients, campaigns, posts, reviews, website and automations.
 * Ties to emberOak.ts: the December offer brought in ₹45,000, proposal follow-ups ₹25,000,
 * payment reminders ₹22,500 and reviews & referrals ₹23,500.
 */

export type { OrderChannel, OrderStatus, Order, Segment, Customer, CampaignStatus, Campaign, CreativeStatus, Creative, AdStatus, Ad, ReviewStatus, Review, Automation } from "../../mock/growth";
export { orderTotal } from "../../mock/growth";

const photo = (f: string) => `${BASE}/photos/krasis/${f}.webp`;

/** A studio has projects, not counter orders: the Orders screen is not part of this edition. */
export const orders: Order[] = [];

/* ── Clients and leads ── visits = projects, ltv = billed so far, favourite = what they bought */
export const customersOnFile = 214;
export const optedIn = 186; // matches the New Year offer's audience

export const customers: Customer[] = [
  { id: "c1", name: "Luminae", phone: "98201 •• 114", visits: 2, ltv: 35500, lastDays: 1, lang: "EN", segment: "vip", optedIn: true, favourite: "Premium website + care plan", note: "Aditi Rao · candle brand, launched this week" },
  { id: "c2", name: "1BHK · Bar Haute Kitchen", phone: "98904 •• 271", visits: 2, ltv: 32450, lastDays: 0, lang: "EN", segment: "vip", optedIn: true, favourite: "Standard website + menu page", note: "Vikram · signed off the menu page today" },
  { id: "c3", name: "Ballr", phone: "97300 •• 508", visits: 2, ltv: 29500, lastDays: 6, lang: "HI·EN", segment: "vip", optedIn: true, favourite: "Standard website + animations" },
  { id: "c4", name: "2BHK", phone: "99230 •• 640", visits: 1, ltv: 29500, lastDays: 0, lang: "EN", segment: "regular", optedIn: true, favourite: "Premium website", note: "Kunal Shah · launch Thursday, worried about mobile speed" },
  { id: "c5", name: "Home Decor", phone: "98500 •• 932", visits: 1, ltv: 23600, lastDays: 14, lang: "EN", segment: "regular", optedIn: true, favourite: "Standard website", note: "Relaunch signed — Premium" },
  { id: "c6", name: "Pulse Studio", phone: "90110 •• 455", visits: 1, ltv: 17700, lastDays: 45, lang: "EN", segment: "regular", optedIn: true, favourite: "Landing page + copy" },
  { id: "c7", name: "Mocha Lane Aundh", phone: "98923 •• 017", visits: 1, ltv: 11800, lastDays: 34, lang: "HI", segment: "lapsing", optedIn: true, favourite: "Menu website", note: "Invoice overdue · 2 reminders" },
  { id: "c8", name: "Zen Yoga Aundh", phone: "95520 •• 388", visits: 1, ltv: 7080, lastDays: 41, lang: "EN", segment: "lapsing", optedIn: false, favourite: "Class schedule page", note: "Invoice overdue · 3 reminders" },
  { id: "c9", name: "Rohan Desai", phone: "98815 •• 720", visits: 1, ltv: 23600, lastDays: 60, lang: "EN", segment: "regular", optedIn: true, favourite: "Standard website", note: "Left a 3★ review" },
  { id: "c10", name: "Meher Interiors", phone: "88060 •• 143", visits: 0, ltv: 0, lastDays: 0, lang: "EN", segment: "new", optedIn: true, favourite: "Asked about Premium", note: "Discovery call today 6 pm" },
  { id: "c11", name: "Neha Iyer", phone: "97640 •• 266", visits: 0, ltv: 5000, lastDays: 0, lang: "HI·EN", segment: "new", optedIn: true, favourite: "Portfolio website", note: "₹5,000 advance paid" },
  { id: "c12", name: "Rohan Joshi · Joshi Sweets", phone: "98222 •• 581", visits: 0, ltv: 0, lastDays: 0, lang: "MR", segment: "new", optedIn: true, favourite: "Standard website" },
  { id: "c13", name: "Tanya Fitness", phone: "99700 •• 802", visits: 0, ltv: 0, lastDays: 2, lang: "EN", segment: "new", optedIn: true, favourite: "Premium website" },
  { id: "c14", name: "Studio Kaya", phone: "98673 •• 314", visits: 0, ltv: 0, lastDays: 38, lang: "EN", segment: "lapsing", optedIn: true, favourite: "Asked for a quote", note: "Proposal sent in November, no reply" },
  { id: "c15", name: "Saffron Table", phone: "93720 •• 655", visits: 0, ltv: 0, lastDays: 52, lang: "MR", segment: "lapsing", optedIn: true, favourite: "Asked for a quote" },
  { id: "c16", name: "Arc & Iron Gym", phone: "98810 •• 093", visits: 0, ltv: 0, lastDays: 33, lang: "EN", segment: "lapsing", optedIn: false, favourite: "Asked for a quote" },
];

/* ── Campaigns ── visits = discovery calls booked, revenue = projects signed */
export const campaigns: Campaign[] = [
  { id: "cp1", name: "New Year website offer", offer: "Free scroll animations · sign by 31 Dec", channel: "WhatsApp", audience: 186, when: "Tue 22 Dec, 11 am", status: "waiting", approvalId: "ap-offer", cost: 60, photo: photo("newyear"), message: "Hi {name}! Start the year with a new website: sign with Krasis by 31 Dec and the Premium scroll animations are on us (worth ₹5,000). Reply YES and we'll set up a call. ✨" },
  { id: "cp2", name: "December website offer", offer: "₹2,000 off any website · this month", channel: "WhatsApp", audience: 172, when: "Mon 14 Dec", status: "done", sent: 172, read: 151, replies: 23, visits: 9, revenue: 45000, cost: 55, photo: photo("process"), message: "Hi {name}! This month only, ₹2,000 off any Krasis website — Standard or Premium. Reply WEBSITE and we'll book a call. ✨" },
  { id: "cp3", name: "Luminae case study", offer: "Before / after · scroll story", channel: "Instagram", audience: 3100, when: "Wed 23 Dec, 6 pm", status: "scheduled", cost: 0, photo: photo("luminae"), message: "A candle brand that now glows online ✨ How we built Luminae's new site — scroll animations, product stories and a checkout that just works. Link in bio." },
  { id: "cp4", name: "Care plan for past clients", offer: "₹3,000/month · updates, backups, small edits", channel: "WhatsApp", audience: 24, when: "Not scheduled", status: "draft", cost: 10, photo: photo("studio"), message: "Hi {name}! Want us to keep your website fresh? The Krasis care plan is ₹3,000 a month — updates, backups and up to 2 hours of edits. Reply CARE to start." },
  { id: "cp5", name: "Ballr launch reel", offer: "Scroll animation showcase", channel: "Instagram", audience: 3800, when: "1 Dec", status: "done", sent: 3800, read: 2410, replies: 37, visits: 6, revenue: 23600, cost: 0, photo: photo("ballr"), message: "Ballr is live 🏀 Scroll through the new site — every section moves with you. Built by Krasis, Pune." },
];

export const creatives: Creative[] = [
  { id: "cr1", title: "New Year offer", format: "Post", photo: photo("newyear"), overlay: "New year. New website.", caption: "Sign by 31 Dec and the Premium scroll animations are on us ✨ Standard ₹20,000 · Premium ₹25,000. DM to book a call.", status: "draft", when: "Suggested for Tue 22 Dec" },
  { id: "cr2", title: "Luminae case study", format: "Story", photo: photo("luminae"), overlay: "Luminae, now online.", caption: "How we built Luminae's new site — swipe up for the case study.", status: "draft", when: "Goes with the case study post" },
  { id: "cr3", title: "Process, in 4 steps", format: "Reel cover", photo: photo("process"), overlay: "Discovery → Launch.", caption: "Discovery, proposal, design, development — and a check-in after launch. That's how every Krasis site gets made.", status: "scheduled", when: "Sat 26 Dec, 6 pm" },
  { id: "cr4", title: "Ballr launch", format: "Post", photo: photo("ballr"), overlay: "Ballr is live.", caption: "Ballr is live 🏀 Scroll through the new site — every section moves with you.", status: "posted", when: "1 Dec", reach: 3800, likes: 412, saves: 96 },
  { id: "cr5", title: "1BHK menu page", format: "Post", photo: photo("1bhk"), overlay: "A menu worth scrolling.", caption: "Bar Haute Kitchen's new menu page — fast on every phone, updated in minutes.", status: "posted", when: "12 Dec", reach: 2650, likes: 238, saves: 41 },
  { id: "cr6", title: "Studio desk", format: "Story", photo: photo("studio"), overlay: "Made in Pune.", caption: "Friday at the studio — three launches lined up for January. 🌙", status: "posted", when: "15 Dec", reach: 1720, likes: 151, saves: 9 },
];

/* ── Ads (parked in this edition too) ── */
export const adBudget = 5000;
export const ads: Ad[] = [];
export const adDaily: number[] = [];

/* ── Reviews ── */
export const rating = { google: 4.9, count: 27, zomato: 5.0 };
export const reviews: Review[] = [
  { id: "rv1", author: "Rohan D.", stars: 3, text: "Lovely design, but launch slipped by a week.", daysAgo: 1, source: "Google", status: "waiting", approvalId: "ap-review", reply: "Thank you, Rohan — and you're right, we launched a week late. We now share a dated plan on day one and flag any slip the same day. Your first month of care is on us. — Team Krasis" },
  { id: "rv2", author: "Aditi R.", stars: 5, text: "Luminae's site is gorgeous. The scroll animations made our candles feel alive.", daysAgo: 0, source: "Google", status: "drafted", reply: "Thank you, Aditi! Luminae was a joy to build — here's to a bright first season online. ✨" },
  { id: "rv3", author: "Vikram S.", stars: 5, text: "Quick, clear and the menu page is so easy to update.", daysAgo: 0, source: "Google", status: "drafted", reply: "Thanks Vikram! Glad the menu page is easy — call us anytime for the next one." },
  { id: "rv4", author: "Ballr team", stars: 5, text: "Best website in our space. People keep asking who built it.", daysAgo: 2, source: "Google", status: "replied", reply: "That's the best compliment — thank you, team Ballr! 🏀" },
  { id: "rv5", author: "Nikita M.", stars: 5, text: "Home Decor's site doubled our enquiries in a month.", daysAgo: 3, source: "Google", status: "replied", reply: "So happy to hear it, Nikita. Can't wait to start the relaunch!" },
  { id: "rv6", author: "Karan P.", stars: 4, text: "Great work, took a few extra rounds on the homepage.", daysAgo: 5, source: "Google", status: "replied", reply: "Thanks Karan — the extra rounds were worth it. We now share homepage options earlier to save you time." },
  { id: "rv7", author: "Pooja M.", stars: 5, text: "Pulse Studio's landing page was done in a week.", daysAgo: 6, source: "Google", status: "replied", reply: "Thanks Pooja! Pulse was a fun sprint. 🙌" },
];

/* ── Website ── bookingsWeek = discovery calls booked, ordersWeek = enquiries */
export const site = {
  url: "krasis.in",
  visitsWeek: 1840,
  bookingsWeek: 11,
  ordersWeek: 34,
  conversion: 0.018,
};

/* ── Automations ── */
export const automations: Automation[] = [
  { id: "au1", name: "Proposal follow-up", trigger: "A lead hasn't replied to a proposal in 3 days", action: "Send a friendly WhatsApp nudge with the proposal link", on: true, askFirst: false, sentMonth: 38, result: "2 signed this week", revenue: 25000, message: "Hi {name}, just checking you got the proposal for your website. Happy to walk you through it on a quick call — what time suits you? {proposal_link}" },
  { id: "au2", name: "Payment reminder", trigger: "An invoice is due tomorrow, or overdue", action: "Send a polite reminder with the UPI link", on: true, askFirst: false, sentMonth: 21, result: "₹22,500 collected", revenue: 22500, message: "Hi {name}, a gentle reminder that invoice {invoice} for {amount} is due. Pay by UPI here: {pay_link}. Thank you! — Krasis" },
  { id: "au3", name: "Review & referral ask", trigger: "14 days after a website launches", action: "Ask for a Google review and a friend who needs a site", on: true, askFirst: false, sentMonth: 6, result: "6 reviews, 2 referrals", revenue: 23500, message: "Hi {name}! Two weeks since launch — how's the new site doing? If you're happy, a quick Google review would mean a lot: {review_link}. Know someone who needs a website? We'll give them ₹2,000 off. ✨" },
  { id: "au4", name: "Meeting reminder", trigger: "2 hours before a discovery call", action: "Confirm the time and share the Meet link or studio address", on: true, askFirst: false, sentMonth: 44, result: "No-shows down to 6%", message: "See you at {time}, {name}! Here's the link: {meet_link}. Bring any websites you love — it helps us understand your taste." },
  { id: "au5", name: "No-show follow-up", trigger: "A discovery call doesn't happen", action: "Send a friendly note offering two new times", on: true, askFirst: true, sentMonth: 3, result: "2 rebooked", message: "We missed you today, {name}! No worries at all — would tomorrow at 11 am or 5 pm work instead?" },
  { id: "au6", name: "Care-plan renewal", trigger: "11 months after a website launches", action: "Remind them about domain, hosting and a care plan", on: false, askFirst: true, sentMonth: 0, result: "Off", message: "Hi {name}! Your website turns one next month 🎉 Your domain and hosting renew soon — want us to take care of it, plus a quick refresh?" },
];
