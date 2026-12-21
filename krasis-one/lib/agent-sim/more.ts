import { BASE } from "@/lib/base";
import { business, today, type Lang } from "@/lib/mock/emberOak";
import { automations, campaigns, customers, customersOnFile, orderTotal, orders, rating, site } from "@/lib/mock/growth";
import { pick, studio } from "@/lib/tenant";
import { GST_RATE, calendar, calls, channels, compliance, expenses as seedExpenses, invoiceTotals, invoices as seedInvoices, nextInvoiceNumber, opportunities, staff, stock, type Expense, type Invoice } from "@/lib/mock/operations";
import { bookingsToday } from "@/lib/mock/emberOak";
import { inr, num } from "@/lib/format/money";
import { say } from "./lang";
import type { Plan } from "./types";

/**
 * The built-in brain's everyday conversation and one intent per feature, so every screen
 * can be reached from chat even without live AI. Read by engine.ts.
 */

export type Ctx = { hours: { open: string; close: string }; now: Date; pending?: { title: string }[]; money?: { invoices: Invoice[]; expenses: Expense[] } };
export type Intent = { id: string; patterns: RegExp[]; short?: boolean; plan: (lang: Lang, text: string, ctx: Ctx) => Plan };

const P = `${BASE}/photos/ember-oak`;
const gstPct = `${Math.round(GST_RATE * 100)}%`;
/** The example sentences the help replies and chips use. */
const exInvoice = pick("Invoice Pulse Studio for 30 guests at ₹450", "Invoice Meher Interiors, Premium website at ₹25,000");
const exBill = pick("Add a bill from Chitale Dairy, ₹4,200, paid", "Add a bill from Figma, ₹4,100, paid");
const first = business.owner;
const hourIST = (now: Date) => Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(now));
const pendingCount = (ctx: Ctx) => ctx.pending?.length ?? 3;

/** Small talk: only matches short messages, so "hi, run an offer" still runs the offer. */
export const smallTalk: Intent[] = [
  {
    id: "greeting",
    short: true,
    patterns: [/^(hi+|hey+|hello+|hola|yo|sup|namaste|namaskar|namaskaar|hii+|helo|good (morning|afternoon|evening)|gm|kaise ho|kya haal|kasa aahes|kay chalu)\b/i, /^(नमस्ते|नमस्कार|हाय|हॅलो)/],
    plan: (lang, _t, ctx) => {
      const h = hourIST(ctx.now);
      const greet = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
      const n = pendingCount(ctx);
      return {
        intent: "greeting",
        lang,
        steps: [],
        reply: say(lang, {
          en: `${greet}, ${first}! Today so far: ${today.bookings} bookings, ${today.orders} orders${n ? `, and ${n} thing${n === 1 ? "" : "s"} waiting for your OK` : ""}. What should I take off your plate?`,
          hi: `नमस्ते ${first}! आज अब तक: ${today.bookings} बुकिंग, ${today.orders} ऑर्डर${n ? `, और ${n} चीज़ें आपकी मंज़ूरी का इंतज़ार कर रही हैं` : ""}। क्या संभालूँ?`,
          mr: `नमस्कार ${first}! आज आतापर्यंत: ${today.bookings} बुकिंग, ${today.orders} ऑर्डर${n ? `, आणि ${n} गोष्टी तुमच्या मंजुरीसाठी थांबल्या आहेत` : ""}. काय करू?`,
          hinglish: `Hey ${first}! Aaj ab tak: ${today.bookings} bookings, ${today.orders} orders${n ? `, aur ${n} cheezein aapke OK ka wait kar rahi hain` : ""}. Kya sambhaloon?`,
        }),
        chips: n ? ["What needs my OK?", "How did last week go?", "Show today's orders"] : ["How did last week go?", "Show today's orders", "Run a weekend offer"],
      };
    },
  },
  {
    id: "thanks",
    short: true,
    patterns: [/^(thanks?|thank you|thx|ty|great|nice|awesome|perfect|cool|ok(ay)?|done|shukriya|dhanyavaad|badhiya|mast|sahi)\b/i, /^(धन्यवाद|शुक्रिया|बढ़िया|छान|मस्त)/],
    plan: (lang) => ({
      intent: "thanks",
      lang,
      steps: [],
      reply: say(lang, {
        en: "Anytime. I'll keep an eye on things — shout if you need anything.",
        hi: "कभी भी। मैं सब पर नज़र रखूँगा — कुछ चाहिए तो बताइए।",
        mr: "कधीही. मी सगळ्यावर लक्ष ठेवतो — काही लागलं तर सांगा.",
        hinglish: "Anytime. Main sab pe nazar rakhunga — kuch chahiye toh bata dena.",
      }),
      chips: ["What needs my OK?", "How did last week go?"],
    }),
  },
  {
    id: "help",
    patterns: [/\b(help|what can you do|what do you do|features|capabilities|how does this work|kya kar sakte|kya karte ho)\b/i, /(क्या कर सकते|मदद|काय करू शकतोस)/],
    plan: (lang) => ({
      intent: "help",
      lang,
      steps: [],
      reply: say(lang, {
        en: "I'm your growth team in one chat. I can run offers, answer WhatsApp chats, take bookings and orders, reply to reviews, make GST invoices, file bills, chase payments, watch stock and licences, post on Instagram, and send you a weekly report. Anything that spends money waits for your OK.",
        hi: "मैं एक चैट में आपकी पूरी ग्रोथ टीम हूँ — ऑफ़र, WhatsApp जवाब, बुकिंग और ऑर्डर, रिव्यू, बिल, स्टॉक, लाइसेंस, Instagram पोस्ट और हर हफ़्ते की रिपोर्ट। पैसे वाले काम आपकी मंज़ूरी के बाद ही।",
        hinglish: "Main ek chat mein aapki poori growth team hoon — offers, WhatsApp replies, bookings aur orders, reviews, invoices aur bills, stock, licences, Instagram posts aur weekly report. Paise wale kaam aapke OK ke baad hi.",
      }),
      chips: ["Run a weekend offer", "Reply to my reviews", "Show my automations"],
    }),
  },
  {
    id: "who",
    short: true,
    patterns: [/\b(who are you|are you (a )?(bot|ai|human|real)|your name|tum kaun|aap kaun)\b/i, /(तुम कौन|आप कौन)/],
    plan: (lang) => ({
      intent: "who",
      lang,
      steps: [],
      reply: say(lang, {
        en: `I'm Krasis One — the AI that runs marketing, bookings and the busywork for ${business.name}. I talk to your customers as the café, and I always ask before spending money.`,
        hinglish: `Main Krasis One hoon — ${business.name} ka AI jo marketing, bookings aur saara busywork sambhalta hai. Paise kharch karne se pehle hamesha poochta hoon.`,
        hi: `मैं Krasis One हूँ — ${business.name} का AI, जो मार्केटिंग, बुकिंग और बाकी काम संभालता है। पैसे खर्च करने से पहले हमेशा पूछता हूँ।`,
      }),
      chips: ["What can you do?", "What needs my OK?"],
    }),
  },
];

const firstName = (text: string) => {
  const m = text.match(/\b(?:to|for|about|[Ss]end|[Oo]ffer|[Gg]ive)\s+([A-Z][a-z]+)\b/);
  return m?.[1];
};
const findCustomer = (n?: string) => (n ? customers.find((c) => c.name.split(" ")[0]!.toLowerCase() === n.toLowerCase()) : undefined);

/** Specific follow-ups that would otherwise be caught by a broader intent. Checked before engine.ts's intents. */
/* ── Making invoices and filing bills from one sentence ─────────────────── */

const amountIn = (t: string) => {
  const m = t.match(/(?:₹|\brs\.?\s*|\binr\s*)([\d,]+(?:\.\d+)?)\s*(k)?/i) ?? t.match(/\b(\d{1,3}(?:,\d{2,3})+|\d{3,})(?:\.\d+)?\s*(k)?\b/i);
  if (!m) return 0;
  return Number(m[1]!.replace(/,/g, "")) * (m[2] ? 1000 : 1);
};
const tidy = (n: string) => n.trim().replace(/[.,;:!?]+$/, "").replace(/^(the|a|an)\s+/i, "").slice(0, 60);
const cap = (n: string) => n.replace(/\b\w/g, (c) => c.toUpperCase());

/** "Invoice Pulse Studio for 30 guests at ₹450, due in 7 days" → client, items, due, send. */
export function parseInvoice(t: string) {
  const stop = String.raw`(?=\s*(?:,|·|—|\s-\s|\bfor\s+(?:\d|₹|rs\b)|\bat\b|\bof\b|\bdue\b|\bworth\b|₹|\brs\b|\d|$))`;
  const client =
    t.match(new RegExp(String.raw`\b(?:for|to)\s+(?!\d|₹|rs\b|the\s+same\b)([a-z][\w&.'’ ]*?)` + stop, "i"))?.[1] ??
    t.match(new RegExp(String.raw`\b[Ii]nvoice\s+(?!for\b|to\b|of\b|me\b)([A-Z][\w&.'’ ]*?)` + stop))?.[1];
  const per = t.match(/(\d+)\s*(guests?|people|persons?|pax|plates?|boxes|box|cups?|kg|pages?|hours?|hrs?|months?|units?|x|×)\s*(?:at|@|x|×|of|for)?\s*(?:₹|rs\.?\s*)?([\d,]+)/i);
  const due = Number(t.match(/\b(\d{1,2})\s*days?\b/i)?.[1] ?? 15);
  const send = /\bsend\b/i.test(t) || /(भेज|bhej)/i.test(t);
  let items: { name: string; qty: number; rate: number }[] = [];
  if (per) {
    const unit = per[2]!.toLowerCase();
    const name = /guest|people|person|pax/.test(unit) ? "Catering, per guest" : /plate/.test(unit) ? "Plates" : /box/.test(unit) ? "Boxes" : /cup/.test(unit) ? "Cups" : /kg/.test(unit) ? "Per kg" : /page/.test(unit) ? "Pages" : /hour|hr/.test(unit) ? "Hours" : /month/.test(unit) ? "Months" : "Items";
    items = [{ name, qty: Number(per[1]), rate: Number(per[3]!.replace(/,/g, "")) }];
  } else {
    const amt = amountIn(t);
    if (amt > 0) items = [{ name: studio ? (/premium/i.test(t) ? "Premium website" : /standard/i.test(t) ? "Standard website" : "Design and development") : "Catering and service", qty: 1, rate: amt }];
  }
  return { client: client ? cap(tidy(client)) : "", items, due: Math.min(90, due), send };
}

const billRates: Record<Expense["category"], number> = { "Food supplies": 5, Coffee: 5, Dairy: 0, Packaging: 18, Utilities: 0, Rent: 18, Marketing: 18, Repairs: 18, Software: 18, Hosting: 18, Contractors: 0, Equipment: 18 };

/** "Add a bill from Chitale Dairy, ₹4,200 for milk, paid" → vendor, category, amount, GST. */
export function parseBill(t: string) {
  const vendor = t.match(/\b(?:from|at|to)\s+(?!\d|₹|rs\b)([a-z][\w&.'’ ]*?)(?=\s*(?:,|·|—|\s-\s|\bfor\b|\bof\b|\bworth\b|\bpaid\b|₹|\brs\b|\d|$))/i)?.[1];
  const category: Expense["category"] = /figma|adobe|software|subscription|workspace|notion|licen[cs]e|framer|webflow/i.test(t)
    ? "Software"
    : /hosting|vercel|domain|server|\baws\b|hostinger|godaddy|cloudflare/i.test(t)
      ? "Hosting"
      : /freelanc|contractor|designer|developer|copywriter|motion/i.test(t)
        ? "Contractors"
        : /laptop|monitor|macbook|equipment|camera|keyboard|ipad/i.test(t)
          ? "Equipment"
          : /milk|dairy|paneer|curd|butter|cheese/i.test(t)
    ? "Dairy"
    : /coffee|beans|roaster|espresso/i.test(t)
      ? "Coffee"
      : /\brent\b|landlord/i.test(t)
        ? "Rent"
        : /electric|light bill|msedcl|mseb|water|gas|internet|wifi|phone/i.test(t)
          ? "Utilities"
          : /repair|fix|service|plumb|\bac\b/i.test(t)
            ? "Repairs"
            : /box|cups?|packag|straw|napkin/i.test(t)
              ? "Packaging"
              : /print|flyer|poster|marketing|menu card/i.test(t)
                ? "Marketing"
                : studio
                  ? "Software"
                  : "Food supplies";
  const amount = amountIn(t);
  const rate = billRates[category];
  const gst = rate ? Math.round(amount - amount / (1 + rate / 100)) : 0;
  const paid = /\bpaid\b/i.test(t) && !/\bunpaid\b|not paid/i.test(t);
  return { vendor: vendor ? cap(tidy(vendor)) : "", category, amount, gst, paid };
}

export const creators: Intent[] = [
  {
    id: "create_invoice",
    patterns: [
      /\b(make|create|raise|new|send|generate|prepare|draft|write|bill)\b.{0,20}\binvoice\b/i,
      /\b[Ii]nvoice\b\s+(?!status|list)(?=[A-Z])/,
      /\binvoice\b.*\b(for|to)\b\s+(?!\d)\w.*(\d|₹)/i,
      /(इनवॉइस|बिल)\s*(बनाओ|बनाइए|बना दो|बनवा)/,
      /invoice\s*(banao|bana do)/i,
    ],
    plan: (lang, t, ctx) => {
      const p = parseInvoice(t);
      if (!p.client || !p.items.length)
        return {
          intent: "create_invoice_help",
          lang,
          steps: [],
          reply: say(lang, {
            en: `Happy to. Tell me who it's for and what it's for — like "${exInvoice}". I'll add ${gstPct} GST${p.client ? ` for ${p.client}` : ""}. Or open Invoices → New invoice to fill it in yourself.`,
            hi: `ज़रूर। बताइए किसके लिए और किस चीज़ का — जैसे "${exInvoice}"। मैं ${gstPct} GST जोड़ दूँगा। या Invoices → New invoice खोलिए।`,
            hinglish: `Bilkul. Batao kiske liye aur kis cheez ka — jaise "${exInvoice}". Main ${gstPct} GST jod dunga. Ya Invoices → New invoice kholo.`,
          }),
          chips: [exInvoice, "Which invoices are overdue?"],
        };
      const all = ctx.money?.invoices ?? seedInvoices;
      const t2 = invoiceTotals(p.items);
      const number = nextInvoiceNumber(all);
      const line = p.items.map((i) => `${i.name} × ${i.qty} · ${inr(i.qty * i.rate)}`);
      return {
        intent: "create_invoice",
        lang,
        steps: ["Adding up the items", `Adding ${gstPct} GST`, p.send ? "Sending it with a UPI link" : "Saving it as a draft"],
        reply: say(lang, {
          en: `${number} for ${p.client} is ${p.send ? "sent on WhatsApp and email with a UPI link" : "ready as a draft"}: ${inr(t2.total)} with GST, due in ${p.due} days.${p.send ? " I'll remind them politely if it's late." : " Send it from Invoices or tell me to."}`,
          hi: `${p.client} का ${number} ${p.send ? "WhatsApp और ईमेल पर भेज दिया" : "ड्राफ़्ट में तैयार है"}: GST के साथ ${inr(t2.total)}, ${p.due} दिन में देय।`,
          hinglish: `${p.client} ka ${number} ${p.send ? "WhatsApp aur email pe bhej diya" : "draft mein ready hai"}: GST ke saath ${inr(t2.total)}, ${p.due} din mein due.`,
        }),
        cards: [{ type: "confirm", title: `${number} · ${p.client}`, lines: [...line, `GST ${gstPct} · ${inr(t2.gst)}`, `Total ${inr(t2.total)} · due in ${p.due} days`] }],
        chips: p.send ? ["Which invoices are overdue?"] : [`Send ${number}`, "Which invoices are overdue?"],
        create: { invoice: { client: p.client, amount: t2.total, issuedDaysAgo: 0, dueInDays: p.due, status: p.send ? "sent" : "draft", reminders: 0, items: p.items } },
      };
    },
  },
  {
    id: "send_invoice",
    patterns: [/\bsend\s+(INV-\d+)/i],
    plan: (lang, t, ctx) => {
      const n = t.match(/INV-\d+/i)![0].toUpperCase();
      const inv = (ctx.money?.invoices ?? seedInvoices).find((i) => i.number === n);
      return {
        intent: "send_invoice",
        lang,
        steps: inv ? ["Attaching a UPI link", `Sending to ${inv.client}`] : [],
        reply: inv
          ? say(lang, { en: `Sent ${n} to ${inv.client} on WhatsApp and email — ${inr(inv.amount)} with a UPI link.`, hinglish: `${n} ${inv.client} ko WhatsApp aur email pe bhej diya — ${inr(inv.amount)}, UPI link ke saath.` })
          : say(lang, { en: `I can't find ${n}. Open Invoices to see them all.` }),
        chips: ["Which invoices are overdue?"],
        create: inv ? { sendInvoice: inv.id } : undefined,
      };
    },
  },
  {
    id: "add_bill",
    patterns: [
      /\b(add|log|file|record|enter|upload|got|paid|new|save)\b.{0,30}\b(bill|expense|receipt|invoice from)\b/i,
      /(बिल|खर्च)\s*(जोड़|डाल|लिख)/,
      /bill\s*(add|daal|jod)/i,
    ],
    plan: (lang, t) => {
      const b = parseBill(t);
      if (!b.vendor || !b.amount)
        return {
          intent: "add_bill_help",
          lang,
          steps: [],
          reply: say(lang, {
            en: `Send me a photo of the bill, or tell me who it's from and the total — like "${exBill}". I'll file it and work out the GST you can claim. Or open Expenses → Add a bill.`,
            hi: `बिल की फ़ोटो भेजिए, या बताइए किसका है और कितने का — जैसे "${exBill}"। मैं GST भी निकाल दूँगा।`,
            hinglish: `Bill ki photo bhejo, ya batao kiska hai aur kitne ka — jaise "${exBill}". Main GST bhi nikaal dunga.`,
          }),
          chips: [exBill, "Show this week's expenses"],
        };
      return {
        intent: "add_bill",
        lang,
        steps: ["Reading the bill", "Working out the GST", "Filing it in Expenses"],
        reply: say(lang, {
          en: `Filed: ${b.vendor}, ${inr(b.amount)} under ${b.category}${b.gst ? ` — ${inr(b.gst)} GST you can claim` : ""}. ${b.paid ? "Marked as paid." : "It's in Expenses → To check for your OK."}`,
          hi: `दर्ज किया: ${b.vendor}, ${inr(b.amount)} (${b.category})${b.gst ? ` — ${inr(b.gst)} GST क्लेम कर सकते हैं` : ""}। ${b.paid ? "भुगतान हो चुका।" : "Expenses में आपकी मंज़ूरी के लिए है।"}`,
          hinglish: `File kar diya: ${b.vendor}, ${inr(b.amount)} (${b.category})${b.gst ? ` — ${inr(b.gst)} GST claim kar sakte ho` : ""}. ${b.paid ? "Paid mark kar diya." : "Expenses mein aapke OK ke liye hai."}`,
        }),
        cards: [{ type: "confirm", title: `Bill · ${b.vendor}`, lines: [`${b.category} · ${inr(b.amount)}`, b.gst ? `GST to claim · ${inr(b.gst)}` : "No GST to claim", b.paid ? "Paid" : "Waiting in To check"] }],
        chips: ["Show this week's expenses", "Which invoices are overdue?"],
        create: { bill: { vendor: b.vendor, category: b.category, amount: Math.round(b.amount), gst: b.gst, dayOffset: 0, status: b.paid ? "paid" : "review", fromPhoto: false } },
      };
    },
  },
];

export const early: Intent[] = [
  ...creators,
  {
    id: "send_reminders",
    patterns: [/\bsend reminders?\b/i],
    plan: (lang) => {
      const upcoming = bookingsToday.filter((b) => b.status === "confirmed" || b.status === "pending");
      const n = upcoming.length || 4;
      return {
        intent: "send_reminders",
        lang,
        steps: ["Finding tonight's bookings", `Sending ${n} reminders on WhatsApp`],
        reply: say(lang, { en: `Done — ${n} reminders sent, each with the time, party size and parking. I'll tell you if anyone cancels.`, hinglish: `Ho gaya — ${n} reminders bhej diye, time, log aur parking ke saath. Koi cancel kare toh bataunga.` }),
        chips: ["Show tonight's bookings"],
      };
    },
  },
  {
    id: "remind_me",
    patterns: [/\bremind me\b/i],
    plan: (lang, text) => ({
      intent: "remind_me",
      lang,
      steps: ["Setting a reminder"],
      reply: say(lang, { en: `Sure — I'll remind you on WhatsApp ${/week/i.test(text) ? "a week before" : "in time"}. It's on your Calendar too.`, hinglish: `Done — WhatsApp pe yaad dila dunga ${/week/i.test(text) ? "ek hafte pehle" : "time pe"}. Calendar pe bhi hai.` }),
      chips: ["What needs my OK?"],
    }),
  },
  {
    id: "customer_message",
    patterns: [/\b(say sorry|apologi[sz]e)\b/i, /\b([Ss]end|[Oo]ffer|[Gg]ive)\s+[A-Z][a-z]+\s+(a|an)\s+free\b/],
    plan: (lang, text) => {
      const n = firstName(text) ?? "them";
      const sorry = /sorry|apologi/i.test(text);
      const gift = text.match(/free\s+([a-z ]+?)(\b(on|for|this)\b|$)/i)?.[1]?.trim();
      const msg = sorry
        ? `So sorry for the wait, ${n}! Your order is almost ready — 2 minutes. The next coffee is on us. ☕`
        : `Hi ${n}! A little thank-you from Ember & Oak — your next ${gift ?? "treat"} is on us. Just show this message. 🍰`;
      return {
        intent: "customer_message",
        lang,
        steps: [`Opening ${n}'s chat`, "Writing in their language"],
        reply: say(lang, { en: `Sent to ${n} on WhatsApp: "${msg}"`, hinglish: `${n} ko WhatsApp pe bhej diya: "${msg}"` }),
        chips: ["Show today's orders", "Who are my best customers?"],
      };
    },
  },
  {
    id: "customer_advice",
    patterns: [/\bwhat should i do (for|about|with)\b/i],
    plan: (lang, text) => {
      const c = findCustomer(firstName(text));
      if (!c)
        return { intent: "customer_advice", lang, steps: [], reply: "Tell me who — I'll look at their visits and suggest the right next step.", chips: ["Who are my best customers?"] };
      const first = c.name.split(" ")[0]!;
      const idea =
        c.segment === "lapsing"
          ? `${first} hasn't been in for ${c.lastDays} days. Send a win-back: their favourite ${c.favourite.toLowerCase()} on us this week.`
          : c.segment === "vip"
            ? `${first} is one of your best — ${c.visits} visits, ${inr(c.ltv)} so far. A thank-you with a free ${c.favourite.toLowerCase()} keeps them close.`
            : c.note?.includes("late")
              ? `${first}'s order ran late today. Say sorry and put the next ${c.favourite.toLowerCase()} on the house.`
              : `${first} comes in often (${c.visits} visits). Ask for a Google review — regulars usually say yes.`;
      return {
        intent: "customer_advice",
        lang,
        steps: [`Reading ${first}'s history`],
        reply: `${idea}${c.birthday ? ` Birthday's on ${c.birthday} — the birthday automation has it covered.` : ""}`,
        chips: [`Send ${first} a free ${c.favourite.toLowerCase()}`, "Bring back old customers"],
      };
    },
  },
  {
    id: "calendar_add",
    patterns: [/\b(add|schedule|put|book|set up)\b.*\b(meeting|event|appointment|tasting|training|call with)\b/i],
    plan: (lang, text) => {
      const what = text.match(/\b(?:add|schedule|put|set up)\s+(?:a|an)?\s*(.+?)(?:\s+on\s+|\s+at\s+|$)/i)?.[1] ?? "it";
      const when = text.match(/\bon\s+(\w+day|\d{1,2}(?:st|nd|rd|th)?(?:\s+\w+)?)/i)?.[1];
      const at = text.match(/\bat\s+([\d:]+\s*(?:am|pm)?)/i)?.[1];
      return {
        intent: "calendar_add",
        lang,
        steps: ["Checking your calendar", "Adding it"],
        reply: `Added: ${what}${when ? ` on ${when}` : ""}${at ? ` at ${at}` : ""}. It's on your Calendar and I'll remind you an hour before.`,
        chips: ["What's coming up this week?"],
      };
    },
  },
  {
    id: "calendar_move",
    patterns: [/\bmove\b.*\b(later|earlier|tomorrow|to \d)/i],
    plan: (lang, text) => {
      const what = text.match(/\bmove\s+(.+?)\s+(to|an|by)\b/i)?.[1] ?? "it";
      return { intent: "calendar_move", lang, steps: ["Moving it on your calendar", "Letting everyone involved know"], reply: `Moved ${what} ${/hour later/i.test(text) ? "an hour later" : "as asked"} and let everyone involved know.`, chips: ["What's coming up this week?"] };
    },
  },
  {
    id: "block_tables",
    patterns: [/\bblock\b.*\b(patio|table|bar|window|tables)\b/i],
    plan: (lang, text) => {
      const after = text.match(/after\s+(\d{1,2})/)?.[1];
      return {
        intent: "block_tables",
        lang,
        steps: ["Updating your tables"],
        reply: say(lang, { en: `Done — the patio is blocked${after ? ` after ${after} pm` : ""}. Online booking and the chat will offer indoor tables instead.`, hinglish: `Ho gaya — patio${after ? ` ${after} baje ke baad` : ""} block hai. Online booking ab andar ke tables dikhayegi.` }),
        chips: ["Show tonight's bookings"],
      };
    },
  },
  {
    id: "closed_day",
    patterns: [/\b(closed|shut|holiday)\b.*\b(on|for)\b/i],
    plan: (lang, text) => {
      const day = text.match(/\b(\d{1,2})(st|nd|rd|th)?\b/)?.[1];
      return {
        intent: "closed_day",
        lang,
        steps: ["Updating your website", "Updating Google", "Telling the chat"],
        reply: say(lang, { en: `Got it — you're closed on ${day ? `${day} Dec` : "that day"}. It's on your site and Google, and I'll let anyone who tries to book know.`, hinglish: `Theek hai — ${day ? `${day} Dec` : "us din"} band. Site aur Google pe daal diya, booking karne walon ko bata dunga.` }),
        chips: ["Plan a Christmas offer", "Show tonight's bookings"],
      };
    },
  },
  {
    id: "make_it_amount",
    patterns: [/^make it\s*(₹|rs\.?\s*)\s*[\d,]+/i],
    plan: (lang, text) => {
      const amt = Number(text.replace(/[^\d]/g, ""));
      const off = /off\b/i.test(text);
      return {
        intent: "make_it_amount",
        lang,
        steps: ["Updating the draft"],
        reply: off
          ? `Changed to ${inr(amt)} off. Same people and timing — it's back in Approvals for your OK.`
          : `Changed the budget to ${inr(amt)}. Same people and dates — it's back in Approvals for your OK.`,
        chips: ["What needs my OK?"],
      };
    },
  },
  {
    id: "draft_tweak",
    patterns: [/^make it (shorter|longer|warmer|friendlier|simpler|more fun|formal)\b/i, /^move it to (mon|tues|wednes|thurs|fri|satur|sun)day\b/i, /^use version \d\b/i],
    plan: (lang, text) => {
      const day = text.match(/\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/i)?.[0];
      const v = text.match(/version (\d)/i)?.[1];
      const what = day ? `Moved it to ${day[0]!.toUpperCase()}${day.slice(1).toLowerCase()}, same time and same people.` : v ? `Going with version ${v}. I've saved it to Creatives, ready to post.` : `Done — tightened it to two short lines and kept the offer and your sign-off.`;
      return {
        intent: "draft_tweak",
        lang,
        steps: [v ? "Saving the design" : "Updating the draft"],
        reply: say(lang, { en: `${what}${v ? "" : " It's back in Approvals for your OK."}`, hinglish: day ? `${day} pe shift kar diya — wahi time, wahi log. Approvals mein aapke OK ke liye hai.` : v ? `Version ${v} final. Creatives mein save kar diya.` : "Chhota kar diya — offer aur sign-off wahi. Approvals mein aapke OK ke liye hai." }),
        chips: v ? ["Post it now", "Make a story version"] : ["What needs my OK?"],
      };
    },
  },
  {
    id: "edit_draft",
    patterns: [/^(change|edit|tweak)\s+the\b/i],
    plan: (lang, text) => {
      const what = text.replace(/^(change|edit|tweak)\s+the\s+/i, "").replace(/[?.!]$/, "");
      return {
        intent: "edit_draft",
        lang,
        steps: [],
        reply: say(lang, { en: `Sure — what should change in the ${what}? I can change the offer, the day and time, who gets it, or the wording.`, hinglish: `Bilkul — ${what} mein kya badlun? Offer, din aur time, kisko jaye, ya message.` }),
        chips: ["Make it 20% off", "Move it to Saturday", "Make it shorter"],
      };
    },
  },
  {
    id: "channels",
    patterns: [/\b(which channel|channels?|zomato vs|swiggy vs|where do (my )?sales)\b/i],
    plan: (lang) => {
      const total = channels.reduce((t, c) => t + c.value, 0);
      const top = [...channels].sort((a, b) => b.value - a.value);
      return {
        intent: "channels",
        lang,
        steps: ["Splitting this week's sales by channel"],
        reply: say(lang, {
          en: `${top[0]!.label} is your biggest channel — ${Math.round((top[0]!.value / total) * 100)}% of this week's ${inr(total)}. Direct orders (WhatsApp and your site) pay no commission, so they're the ones to grow.`,
          hinglish: `${top[0]!.label} sabse bada channel hai — is hafte ke ${inr(total)} ka ${Math.round((top[0]!.value / total) * 100)}%. Direct orders pe commission nahi lagta, unhe badhana hai.`,
        }),
        cards: [{ type: "chart", title: "Sales by channel", bars: top.map((c) => ({ label: c.label.split(" (")[0]!, value: c.value })), total, note: "This week" }],
        chips: ["How did last week go?", "Show today's orders"],
      };
    },
  },
];

const dueLabel = (d: number) => (d < 0 ? `${-d} days late` : d === 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`);

/** One intent per screen, checked after the original intents in engine.ts. */
export const features: Intent[] = [
  {
    id: "approvals",
    patterns: [/\b(needs? my ok|approv|waiting for me|pending|to sign off)\b/i, /(मंज़ूरी|मंजूरी|मंजुरी)/],
    plan: (lang, _t, ctx) => {
      const p = ctx.pending ?? [{ title: "Sunday brunch offer" }, { title: "Reply to Rohan's 3★ review" }];
      return {
        intent: "approvals",
        lang,
        steps: ["Checking what's waiting for you"],
        reply: p.length
          ? say(lang, {
              en: `${p.length} thing${p.length === 1 ? "" : "s"} waiting for your OK — they're in Approvals with the cost and why.`,
              hinglish: `${p.length} cheezein aapke OK ka wait kar rahi hain — Approvals mein cost aur reason ke saath hain.`,
              hi: `${p.length} चीज़ें आपकी मंज़ूरी का इंतज़ार कर रही हैं — Approvals में खर्च और कारण के साथ।`,
            })
          : say(lang, { en: "Nothing's waiting for you — you're all caught up.", hinglish: "Kuch pending nahi hai — sab clear hai.", hi: "कुछ भी बाकी नहीं — सब हो गया।" }),
        cards: p.length ? [{ type: "confirm", title: "Waiting for your OK", lines: p.map((x) => x.title) }] : undefined,
        chips: ["How did last week go?", "Run a weekend offer"],
      };
    },
  },
  {
    id: "orders",
    patterns: [/\b(orders?|zomato|swiggy|delivery|deliveries|pickup)\b/i, /(ऑर्डर)/],
    plan: (lang) => {
      const open = orders.filter((o) => o.status !== "done");
      const late = orders.filter((o) => o.late);
      const total = orders.reduce((t, o) => t + orderTotal(o), 0);
      return {
        intent: "orders",
        lang,
        steps: ["Reading today's orders from every channel"],
        reply: say(lang, {
          en: `${orders.length} orders today, ${inr(total)} in all. ${open.length} still in progress${late.length ? ` — ${late[0]!.customer}'s ${late[0]!.items[0]!.name.toLowerCase()} is running late, I've told him it's 2 minutes away` : ""}.`,
          hinglish: `Aaj ${orders.length} orders, total ${inr(total)}. ${open.length} abhi chal rahe hain${late.length ? ` — ${late[0]!.customer} ka ${late[0]!.items[0]!.name.toLowerCase()} late hai, maine bol diya 2 minute mein ready` : ""}.`,
          hi: `आज ${orders.length} ऑर्डर, कुल ${inr(total)}। ${open.length} अभी चल रहे हैं।`,
        }),
        cards: [{ type: "people", title: "In progress", rows: open.map((o) => ({ name: `#${o.number} · ${o.customer}`, meta: `${o.channel} · ${o.status === "new" ? "new" : o.status === "out" ? "out for delivery" : o.status}`, value: inr(orderTotal(o)) })) }],
        chips: ["Which channel sells most?", "How did last week go?"],
      };
    },
  },
  {
    id: "inbox",
    patterns: [/\b(inbox|messages?|chats?|whatsapp|dm|unread|who messaged)\b/i, /(मैसेज|संदेश)/],
    plan: (lang) => ({
      intent: "inbox",
      lang,
      steps: ["Reading WhatsApp and Instagram chats"],
      reply: say(lang, {
        en: "I've answered 23 chats today in English, Hindi and Marathi. One needs you: Kabir Joshi is waiting outside for a cold brew and isn't happy — I've said sorry and flagged it.",
        hinglish: "Aaj 23 chats ka jawab de diya — English, Hindi, Marathi mein. Ek aapke liye hai: Kabir Joshi bahar cold brew ka wait kar rahe hain aur khush nahi hain — maine sorry bol diya.",
        hi: "आज 23 चैट का जवाब दिया। एक आपके लिए है: कबीर जोशी बाहर कोल्ड ब्रू का इंतज़ार कर रहे हैं — मैंने माफ़ी माँग ली है।",
      }),
      chips: ["Offer Kabir a free coffee", "Show today's orders"],
    }),
  },
  {
    id: "money",
    patterns: [/\b(invoices?|unpaid|overdue|owes?|payments?|expenses?|bills?|gst)\b/i, /(बिल|खर्च|पेमेंट|बकाया)/],
    plan: (lang, _t, ctx) => {
      const invoices = ctx.money?.invoices ?? seedInvoices;
      const expenses = ctx.money?.expenses ?? seedExpenses;
      const overdue = invoices.filter((i) => i.status === "overdue");
      const waiting = invoices.filter((i) => i.status === "sent" || i.status === "overdue").reduce((t, i) => t + i.amount, 0);
      const toCheck = expenses.filter((e) => e.status === "review");
      return {
        intent: "money",
        lang,
        steps: ["Checking invoices", "Checking this week's expenses"],
        reply: say(lang, {
          en: `${inr(waiting)} is waiting to be paid${overdue.length ? `, ${overdue.length} overdue (${overdue.map((o) => o.client).join(", ")})` : ""}. ${toCheck.length} expense${toCheck.length === 1 ? "" : "s"} from photos need a quick check.`,
          hinglish: `${inr(waiting)} ka payment aana baaki hai${overdue.length ? `, ${overdue.length} overdue (${overdue.map((o) => o.client).join(", ")})` : ""}. ${toCheck.length} expenses check karne hain.`,
          hi: `${inr(waiting)} का भुगतान बाकी है${overdue.length ? `, ${overdue.length} देर से` : ""}। ${toCheck.length} खर्च जाँचने हैं।`,
        }),
        cards: overdue.length ? [{ type: "people", title: "Overdue", rows: overdue.map((o) => ({ name: o.client, meta: `${o.number} · ${-o.dueInDays} days late`, value: inr(o.amount) })) }] : undefined,
        chips: overdue.length ? ["Send a polite reminder", "How did last week go?"] : ["How did last week go?"],
      };
    },
  },
  {
    id: "stock",
    patterns: [/\b(stock|inventory|running (low|out)|what else is low|low on|reorder|supplies|milk|beans|van)\b/i, /(स्टॉक|सामान)/],
    plan: (lang) => {
      const low = stock.filter((s) => s.onHand < s.par * 0.5);
      const item = low[0];
      const qty = item ? Math.max(1, Math.round(item.par - item.onHand)) : 0;
      return {
        intent: "stock",
        lang,
        steps: ["Counting stock against par", ...(item ? [`Drafting an order from ${item.supplier}`] : [])],
        reply: item
          ? say(lang, {
              en: `${low.length} item${low.length === 1 ? " is" : "s are"} running low. Biggest risk: ${item.name} — ${item.onHand} ${item.unit} left of ${item.par}. I've drafted an order of ${qty} ${item.unit} from ${item.supplier} for ${inr(qty * item.costPerUnit)}.`,
              hinglish: `${low.length} cheezein kam ho rahi hain. Sabse zaroori: ${item.name} — ${item.onHand} ${item.unit} bacha hai. ${item.supplier} se ${qty} ${item.unit} ka order ready hai, ${inr(qty * item.costPerUnit)}.`,
              hi: `${low.length} चीज़ें कम हो रही हैं। ${item.name} — सिर्फ़ ${item.onHand} ${item.unit} बचा है। ${item.supplier} से ऑर्डर तैयार है।`,
            })
          : say(lang, { en: "Everything is above par — nothing to reorder today.", hinglish: "Sab stock theek hai — aaj kuch order nahi karna." }),
        cards: item
          ? [{ type: "approval", approvalId: `chat-buy-${Date.now()}`, title: `Reorder ${item.name}`, detail: `${qty} ${item.unit} from ${item.supplier}`, cost: qty * item.costPerUnit, photo: `${P}/beans.webp`, state: "pending" }]
          : undefined,
        chips: ["What else is low?", "Show this week's expenses"],
      };
    },
  },
  {
    id: "compliance",
    patterns: [/\b(licen[cs]e|fssai|compliance|certificate|renewal|fire noc|health card|filing|gstr)\b/i, /(लाइसेंस|परवाना)/],
    plan: (lang) => {
      const due = compliance.filter((c) => !c.done).sort((a, b) => a.dueInDays - b.dueInDays).slice(0, 3);
      return {
        intent: "compliance",
        lang,
        steps: ["Checking licences, filings and certificates"],
        reply: say(lang, {
          en: `Next up: ${due[0]!.name} (${dueLabel(due[0]!.dueInDays)}). I've half-filled it — you just sign.`,
          hinglish: `Agla: ${due[0]!.name} (${dueLabel(due[0]!.dueInDays)}). Maine aadha bhar diya hai — bas sign karna hai.`,
          hi: `अगला: ${due[0]!.name} (${dueLabel(due[0]!.dueInDays)})। आधा भर दिया है — बस साइन करना है।`,
        }),
        cards: [{ type: "people", title: "Coming up", rows: due.map((c) => ({ name: c.name, meta: c.authority, value: dueLabel(c.dueInDays) })) }],
        chips: ["Remind me a week before", "What needs my OK?"],
      };
    },
  },
  {
    id: "calendar",
    patterns: [/\b(calendar|schedule|this week|tomorrow|upcoming|plans?|events?)\b/i, /(कैलेंडर|शेड्यूल|कल क्या)/],
    plan: (lang) => {
      const next = calendar.filter((e) => e.dayOffset >= 0).sort((a, b) => a.dayOffset - b.dayOffset || a.start.localeCompare(b.start)).slice(0, 4);
      return {
        intent: "calendar",
        lang,
        steps: ["Reading your calendar"],
        reply: say(lang, {
          en: `Coming up: ${next.map((e) => e.title).slice(0, 2).join(", then ")}. All on your Calendar with reminders set.`,
          hinglish: `Aage: ${next.map((e) => e.title).slice(0, 2).join(", phir ")}. Sab Calendar pe hai, reminders ke saath.`,
          hi: `आगे: ${next.map((e) => e.title).slice(0, 2).join(", फिर ")}।`,
        }),
        cards: [{ type: "people", title: "Next up", rows: next.map((e) => ({ name: e.title, meta: e.dayOffset === 0 ? "Today" : e.dayOffset === 1 ? "Tomorrow" : `In ${e.dayOffset} days`, value: e.start })) }],
        chips: ["Show tonight's bookings", "What needs my OK?"],
      };
    },
  },
  {
    id: "automations",
    patterns: [/\b(automations?|automatic(ally)?|auto[- ]?(send|reply|messages?)|on autopilot|birthday|reminders?)\b/i, /(ऑटोमेशन|अपने आप)/],
    plan: (lang) => {
      const on = automations.filter((a) => a.on);
      return {
        intent: "automations",
        lang,
        steps: ["Checking your automations"],
        reply: say(lang, {
          en: `${on.length} automations are running on their own — win-backs, review follow-ups, birthdays, booking reminders and no-show notes. ${num(on.reduce((t, a) => t + a.sentMonth, 0))} messages this month. You can switch any of them off, or add a new one, in Automations.`,
          hinglish: `${on.length} automations apne aap chal rahe hain — win-back, review follow-up, birthday, booking reminder. Is mahine ${num(on.reduce((t, a) => t + a.sentMonth, 0))} messages. Automations mein on/off kar sakte ho ya naya bana sakte ho.`,
          hi: `${on.length} ऑटोमेशन अपने आप चल रहे हैं। इस महीने ${num(on.reduce((t, a) => t + a.sentMonth, 0))} संदेश।`,
        }),
        cards: [{ type: "people", title: "Running", rows: on.map((a) => ({ name: a.name, meta: a.result, value: `${num(a.sentMonth)} sent` })) }],
        chips: ["Bring back old customers", "Ask happy customers for reviews"],
      };
    },
  },
  {
    id: "campaigns",
    patterns: [/\b(campaigns?|broadcast|newsletter|blast)\b/i, /(कैंपेन)/],
    plan: (lang) => {
      const done = campaigns.filter((c) => c.status === "done");
      return {
        intent: "campaigns",
        lang,
        steps: ["Reading your campaigns"],
        reply: say(lang, {
          en: `This month's campaigns brought in ${inr(done.reduce((t, c) => t + (c.revenue ?? 0), 0))}. Christmas cake pre-orders go out Monday, and New Year's Eve is drafted and waiting for you.`,
          hinglish: `Is mahine campaigns se ${inr(done.reduce((t, c) => t + (c.revenue ?? 0), 0))} aaye. Christmas cake pre-order Monday ko jayega, New Year's Eve draft ready hai.`,
        }),
        chips: ["Run a weekend offer", "Plan a New Year's Eve offer"],
      };
    },
  },
  {
    id: "website",
    patterns: [/\b(website|site|google (profile|listing)|online menu|sold out)\b/i, /(वेबसाइट)/],
    plan: (lang, _t, ctx) => ({
      intent: "website",
      lang,
      steps: ["Checking your website"],
      reply: say(lang, {
        en: `${site.url} had ${num(site.visitsWeek)} visits this week — ${site.bookingsWeek} bookings and ${site.ordersWeek} orders, no commission. It shows ${ctx.hours.open} – ${ctx.hours.close} and ${rating.google}★ from Google.`,
        hinglish: `Website pe is hafte ${num(site.visitsWeek)} visits — ${site.bookingsWeek} bookings aur ${site.ordersWeek} orders, bina commission ke.`,
      }),
      chips: ["Change my hours to 11 pm", "Mark cold brew sold out"],
    }),
  },
  {
    id: "download",
    patterns: [/\b(download|export|pdf|excel|csv|spreadsheet)\b/i],
    plan: (lang) => ({
      intent: "download",
      lang,
      steps: ["Getting your reports ready"],
      reply: say(lang, {
        en: "Your reports are ready to download in Reports → Download: the weekly report as a PDF, plus sales, orders, customers, campaigns, reviews, invoices and expenses as Excel files.",
        hinglish: "Reports → Download mein sab ready hai: weekly report PDF, aur sales, orders, customers, campaigns, reviews, invoices, expenses Excel mein.",
      }),
      cards: [{ type: "confirm", title: "Reports ready", lines: ["Weekly report · PDF", "Sales, orders, customers · Excel", "Campaigns, reviews · Excel", "Invoices & expenses · Excel"] }],
      chips: ["How did last week go?"],
    }),
  },
  {
    id: "catering",
    patterns: [/\b(catering|quotes?|opportunit(y|ies)|leads?|pipeline|corporate|events? booking|wedding)\b/i],
    plan: (lang) => {
      const open = opportunities.filter((o) => o.stage !== "won" && o.stage !== "lost");
      return {
        intent: "catering",
        lang,
        steps: ["Checking catering leads and quotes"],
        reply: say(lang, {
          en: `${open.length} catering leads worth ${inr(open.reduce((t, o) => t + o.value, 0))} are open. Hottest: ${open.find((o) => o.stage === "quoted")?.name} — quote viewed twice, I'll nudge on Friday.`,
          hinglish: `${open.length} catering leads khule hain, ${inr(open.reduce((t, o) => t + o.value, 0))} ke. Sabse garam: ${open.find((o) => o.stage === "quoted")?.name}.`,
        }),
        cards: [{ type: "people", title: "Open leads", rows: open.map((o) => ({ name: o.name, meta: o.next, value: inr(o.value) })) }],
        chips: ["Send a quote", "What needs my OK?"],
      };
    },
  },
  {
    id: "staff",
    patterns: [/\b(staff|team|shift|who'?s (in|working)|clock(ed)? in|attendance|payroll|wages?)\b/i, /(स्टाफ़|स्टाफ)/],
    plan: (lang) => {
      const inNow = staff.filter((s) => s.inAt);
      return {
        intent: "staff",
        lang,
        steps: ["Checking who's clocked in"],
        reply: say(lang, {
          en: `${inNow.length} of ${staff.length} on shift right now: ${inNow.map((s) => s.name.split(" ")[0]).join(", ")}. Hours and pay are in Time tracking.`,
          hinglish: `Abhi ${staff.length} mein se ${inNow.length} shift pe hain: ${inNow.map((s) => s.name.split(" ")[0]).join(", ")}.`,
        }),
        chips: ["Show this week's expenses"],
      };
    },
  },
  {
    id: "calls",
    patterns: [/\b(calls?|missed calls?|phone|rang|voicemail)\b/i, /(कॉल|फ़ोन)/],
    plan: (lang) => {
      const todays = calls.filter((c) => c.dayOffset === 0);
      return {
        intent: "calls",
        lang,
        steps: ["Reading today's calls"],
        reply: say(lang, {
          en: `I picked up ${todays.length} calls today — ${todays.filter((c) => c.outcome === "booked").length} became bookings. Every call has a summary in Calls.`,
          hinglish: `Aaj ${todays.length} calls uthaye — ${todays.filter((c) => c.outcome === "booked").length} booking ban gaye. Sabki summary Calls mein hai.`,
        }),
        cards: [{ type: "people", title: "Today's calls", rows: todays.slice(0, 5).map((c) => ({ name: c.caller, meta: c.summary, value: c.at })) }],
        chips: ["Show tonight's bookings"],
      };
    },
  },
  {
    id: "customers_count",
    patterns: [/\b(how many customers|customer list|customers?)\b/i, /(ग्राहक)/],
    plan: (lang) => ({
      intent: "customers_count",
      lang,
      steps: ["Reading your customer list"],
      reply: say(lang, {
        en: `${num(customersOnFile)} customers on file, 842 happy to get WhatsApp offers. 4 regulars are slipping away — want me to win them back?`,
        hinglish: `${num(customersOnFile)} customers hain, 842 WhatsApp offers lete hain. 4 regulars door ho rahe hain — wapas bulaun?`,
      }),
      chips: ["Bring back old customers", "Who are my best customers?"],
    }),
  },
];

export const fallbackReply = (lang: Lang) =>
  say(lang, {
    en: "I didn't quite catch that. I can run offers, handle bookings, orders and chats, reply to reviews, make invoices and file bills, keep money, stock and licences in check, and run automations. Try one of these:",
    hi: "यह ठीक से समझ नहीं आया। मैं ऑफ़र, इनवॉइस, बुकिंग, ऑर्डर, चैट, रिव्यू, हिसाब, स्टॉक और ऑटोमेशन संभाल सकता हूँ। इनमें से कुछ आज़माइए:",
    mr: "हे नीट कळलं नाही. मी ऑफर, इनव्हॉइस, बुकिंग, ऑर्डर, रिव्ह्यू, हिशोब, स्टॉक सांभाळू शकतो. यापैकी काही करून बघा:",
    hinglish: "Yeh theek se samajh nahi aaya. Main offers, invoices, bookings, orders, chats, reviews, hisaab, stock aur automations sambhal sakta hoon. Inme se kuch try karo:",
  });
