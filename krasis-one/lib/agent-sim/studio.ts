import { BASE } from "@/lib/base";
import { bestCustomers, bookingsToday, business, earnings, festivals, today, weekTotal } from "@/lib/mock/emberOak";
import { automations, campaigns, customers, customersOnFile, optedIn, rating, reviews, site } from "@/lib/mock/growth";
import { calls, channels, invoiceTotals, jobs, opportunities, staff } from "@/lib/mock/operations";
import { menu } from "@/lib/mock/emberOak";
import { inr, num } from "@/lib/format/money";
import { say } from "./lang";
import type { Ctx, Intent } from "./more";

/**
 * The studio edition's answers (NEXT_PUBLIC_TENANT=krasis). They are checked before the
 * café intents in engine.ts, so every question in the studio's menu, and every chip these
 * answers offer, is answered in a web studio's words from the studio's own data.
 */

const P = `${BASE}/photos/krasis`;
const first = business.owner;
const hourIST = (now: Date) => Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(now));
const bestDay = () => earnings.daily.reduce((a, b) => (b.amount > a.amount ? b : a));
const dayName: Record<string, string> = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };
const live = () => jobs.filter((j) => j.stage !== "done");
const stageLabel: Record<string, string> = { booked: "signed", prepping: "in design", out: "in review", done: "live" };

export const studioFallbackChips = ["Run a New Year offer", "How did last week go?", "Follow up old leads"];

export const studioIntents: Intent[] = [
  {
    id: "greeting",
    short: true,
    patterns: [/^(hi+|hey+|hello+|hola|yo|sup|namaste|namaskar|namaskaar|hii+|helo|good (morning|afternoon|evening)|gm|kaise ho|kya haal|kasa aahes|kay chalu)\b/i, /^(नमस्ते|नमस्कार|हाय|हॅलो)/],
    plan: (lang, _t, ctx) => {
      const h = hourIST(ctx.now);
      const greet = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
      const n = ctx.pending?.length ?? 2;
      return {
        intent: "greeting",
        lang,
        steps: [],
        reply: say(lang, {
          en: `${greet}, ${first}! Today: ${today.bookings} meetings, ${live().length} projects in progress${n ? `, and ${n} thing${n === 1 ? "" : "s"} waiting for your OK` : ""}. What should I take off your plate?`,
          hinglish: `Hey ${first}! Aaj: ${today.bookings} meetings, ${live().length} projects chal rahe hain${n ? `, aur ${n} cheezein aapke OK ka wait kar rahi hain` : ""}. Kya sambhaloon?`,
          hi: `नमस्ते ${first}! आज ${today.bookings} मीटिंग, ${live().length} प्रोजेक्ट चल रहे हैं। क्या संभालूँ?`,
        }),
        chips: n ? ["What needs my OK?", "How did last week go?", "Show today's meetings"] : ["How did last week go?", "Show today's meetings", "Run a New Year offer"],
      };
    },
  },
  {
    id: "help",
    patterns: [/\b(help|what can you do|what do you do|features|capabilities|how does this work|kya kar sakte|kya karte ho)\b/i, /(क्या कर सकते|मदद|काय करू शकतोस)/],
    plan: (lang) => ({
      intent: "help",
      lang,
      steps: [],
      reply: say(lang, {
        en: "I'm your studio's growth team in one chat. I answer enquiries on WhatsApp and the site, quote Standard and Premium websites, book discovery calls, follow up proposals, make GST invoices, chase payments, file bills, reply to reviews, post your work on Instagram and send you a weekly report. Anything that spends money or messages clients in bulk waits for your OK.",
        hinglish: "Main ek chat mein aapke studio ki growth team hoon — enquiries ka jawab, Standard aur Premium quotes, discovery calls, proposal follow-ups, GST invoices, payment reminders, bills, reviews, Instagram posts aur weekly report. Paise ya bulk message wale kaam aapke OK ke baad hi.",
      }),
      chips: ["Show my open leads", "Reply to my reviews", "Show my automations"],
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
        en: `I'm Krasis One — the AI that answers enquiries, books calls and handles the busywork for ${business.name}. I talk to leads and clients as the studio, and I always ask before spending money.`,
        hinglish: `Main Krasis One hoon — ${business.name} ka AI jo enquiries, calls aur saara busywork sambhalta hai. Paise kharch karne se pehle hamesha poochta hoon.`,
      }),
      chips: ["What can you do?", "What needs my OK?"],
    }),
  },
  {
    id: "weekend_offer",
    patterns: [/\b(offer|deal|discount)\b/i, /\boffer\s*(bana|banao|chalao|lagao)\b/i, /ऑफ़?र|ऑफर/],
    plan: (lang) => {
      const c = campaigns.find((x) => x.status === "waiting") ?? campaigns[0]!;
      return {
        intent: "weekend_offer",
        lang,
        steps: ["Reading this year's enquiries", `Finding leads who asked for a quote and never signed · ${num(c.audience)} people`, "Writing the message", "Estimating cost"],
        reply: say(lang, {
          en: `Done. "${c.name}" is ready for ${num(c.audience)} past leads — ${c.offer.toLowerCase()}. It'll cost about ${inr(c.cost)} to send on WhatsApp. Approve?`,
          hinglish: `Ho gaya. "${c.name}" ${num(c.audience)} purane leads ke liye ready hai — ${c.offer.toLowerCase()}. WhatsApp pe bhejne ka kharcha lagbhag ${inr(c.cost)}. Approve karein?`,
        }),
        cards: [{ type: "approval", approvalId: `chat-offer-${Date.now()}`, title: c.name, detail: c.offer, audience: c.audience, cost: c.cost, photo: c.photo, preview: c.message.replace("{name}", "Meher"), state: "pending" }],
        chips: ["Make a post for it", "How did last week go?"],
      };
    },
  },
  {
    id: "numbers",
    patterns: [/\b(numbers|revenue|sales|earn(ed|ings)?|made|week|report|how did)\b/i, /(हिसाब|कमाई|कितना कमाया)/, /(kitna|kaisa)\s*(raha|kamaya|hua)/i, /\bhisaab\b/i],
    plan: (lang) => {
      const b = bestDay();
      return {
        intent: "numbers",
        lang,
        steps: ["Adding up signed projects and payments", "Matching each one to the chat, offer or follow-up that brought it", "Separating measured from estimated"],
        reply: say(lang, {
          en: `Krasis One brought in ${inr(weekTotal)} this week — ${inr(earnings.measured)} measured, ${inr(earnings.estimated)} estimated. ${dayName[b.day]} was the best day: ${inr(b.amount)}.`,
          hinglish: `Is hafte Krasis One se ${inr(weekTotal)} aaye — ${inr(earnings.measured)} measured, ${inr(earnings.estimated)} estimated. ${dayName[b.day]} sabse best din tha: ${inr(b.amount)}.`,
          hi: `इस हफ़्ते Krasis One से ${inr(weekTotal)} आए — ${inr(earnings.measured)} पक्का, ${inr(earnings.estimated)} अनुमानित।`,
        }),
        cards: [{ type: "chart", title: "This week, by day", bars: earnings.daily.map((d) => ({ label: d.day, value: d.amount })), total: weekTotal, note: earnings.breakdown.map((x) => `${x.label} ${inr(x.amount)}`).join(" · ") }],
        chips: ["Who are my best clients?", "Show my open leads", "Follow up old leads"],
      };
    },
  },
  {
    id: "winback",
    patterns: [/\b(follow up|win ?back|bring back|old leads|lapsed|old (customers|clients)|cold leads)\b/i, /\bpurane\b/i],
    plan: (lang) => {
      const cold = customers.filter((c) => c.segment === "lapsing");
      return {
        intent: "winback",
        lang,
        steps: ["Finding leads and clients who went quiet", `${cold.length} with a proposal or an unpaid invoice, quiet 30+ days`, "Writing a short, friendly note"],
        reply: say(lang, {
          en: `${cold.length} leads and clients have gone quiet for a month or more — ${cold.map((c) => c.name).slice(0, 3).join(", ")} and more. I'll send each a short note with a fresh slot for a call. Approve?`,
          hinglish: `${cold.length} leads aur clients mahine bhar se chup hain. Sabko ek chhota note bhej doon, call ke naye slot ke saath? Approve?`,
        }),
        cards: [{ type: "approval", approvalId: `chat-followup-${Date.now()}`, title: `Follow up ${cold.length} quiet leads`, detail: "WhatsApp · a fresh slot for a call", audience: cold.length, cost: 5, photo: `${P}/process.webp`, preview: "Hi {name}, it's Arrth from Krasis. Still thinking about the website? I have a slot on Thursday at 11 am or 5 pm — happy to walk you through ideas, no pressure.", state: "pending" }],
        chips: ["Show my open leads", "How did last week go?"],
      };
    },
  },
  {
    id: "reviews",
    patterns: [/\breview/i, /(रिव्यू|समीक्षा)/],
    plan: (lang) => {
      const open = reviews.filter((r) => r.status !== "replied");
      return {
        intent: "reviews",
        lang,
        steps: [`Reading ${reviews.length} recent Google reviews`, "Drafting replies in your tone"],
        reply: say(lang, {
          en: `You're at ${rating.google}★ from ${rating.count} Google reviews. ${open.length} new ones have drafted replies — the 5★ ones can go now, the 3★ needs your eye.`,
          hinglish: `Google pe ${rating.google}★, ${rating.count} reviews. ${open.length} naye reviews ke replies ready hain; 3★ wala ek baar dekh lo.`,
        }),
        cards: [{ type: "reviews", rows: open.map((r) => ({ author: r.author, stars: r.stars, text: r.text, reply: r.reply ?? "", posted: false })) }],
        chips: ["Auto-reply to 4–5★ from now", "Ask happy clients for reviews"],
      };
    },
  },
  {
    id: "best_customers",
    patterns: [/\b(best|top|loyal|vip)\b.*\b(customers?|clients?)\b/i],
    plan: (lang) => {
      const top = bestCustomers.slice(0, 5);
      const spent = top.reduce((t, c) => t + c.ltv, 0);
      return {
        intent: "best_customers",
        lang,
        steps: ["Ranking clients by projects and billing"],
        reply: say(lang, {
          en: `Your top ${top.length} clients have billed ${inr(spent)} between them. ${top[0]!.name} leads with ${inr(top[0]!.ltv)} — a care plan or the next launch would be a natural next step.`,
          hinglish: `Top ${top.length} clients se milke ${inr(spent)} aaye. ${top[0]!.name} sabse aage hai, ${inr(top[0]!.ltv)}.`,
        }),
        cards: [{ type: "people", title: "Top clients", rows: top.map((c) => ({ name: c.name, meta: `${c.visits} project${c.visits === 1 ? "" : "s"} · last ${c.last}`, value: inr(c.ltv) })) }],
        chips: ["Offer past clients a care plan", "Follow up old leads"],
      };
    },
  },
  {
    id: "make_proposal",
    patterns: [/\b(make|draft|write|prepare|create|new)\b.{0,20}\b(proposal|quote)\b/i],
    plan: (lang, text) => {
      const premium = !/standard/i.test(text);
      const site = menu.find((m) => (premium ? /premium/i : /^standard/i).test(m.name))!;
      const items = [{ name: site.name, qty: 1, rate: site.price }, { name: "Copywriting, per page", qty: 4, rate: menu.find((m) => /copy/i.test(m.name))!.price }];
      const t = invoiceTotals(items);
      return {
        intent: "make_proposal",
        lang,
        steps: ["Reading the brief from the chat", "Pricing it from your services", "Adding 18% GST and a ₹5,000 advance to start"],
        reply: say(lang, {
          en: `Drafted: ${site.name} with copy for 4 pages — ${inr(t.total)} with GST, ₹5,000 advance to start, 2–3 weeks to launch. It's in Proposals; send it from there or tell me who it's for.`,
          hinglish: `Draft ready: ${site.name}, 4 pages ki copy ke saath — GST ke saath ${inr(t.total)}, ₹5,000 advance. Proposals mein hai.`,
        }),
        cards: [{ type: "confirm", title: "Proposal · draft", lines: [...items.map((i) => `${i.name} × ${i.qty} · ${inr(i.qty * i.rate)}`), `GST 18% · ${inr(t.gst)}`, `Total ${inr(t.total)} · ₹5,000 advance`] }],
        chips: ["Show my open leads"],
      };
    },
  },
  {
    id: "care_plan",
    patterns: [/\bcare plan\b/i],
    plan: (lang) => {
      const c = campaigns.find((x) => /care plan/i.test(x.name))!;
      return {
        intent: "care_plan",
        lang,
        steps: ["Finding past clients without a care plan", "Writing the offer"],
        reply: say(lang, { en: `Drafted: ${c.offer} to ${num(c.audience)} past clients. About ${inr(c.cost)} to send. Approve?`, hinglish: `Draft ready: ${c.offer}, ${num(c.audience)} purane clients ko. Kharcha ${inr(c.cost)}. Approve?` }),
        cards: [{ type: "approval", approvalId: `chat-care-${Date.now()}`, title: c.name, detail: c.offer, audience: c.audience, cost: c.cost, photo: c.photo, preview: c.message.replace("{name}", "Aditi"), state: "pending" }],
        chips: ["Who are my best clients?"],
      };
    },
  },
  {
    id: "creative",
    patterns: [/\b(post|poster|creative|story|reel|instagram post|design)\b/i, /(पोस्ट|पोस्टर)/],
    plan: (lang) => ({
      intent: "creative",
      lang,
      steps: ["Reading your brand kit", "Picking 3 styles", "Laying out text over your work"],
      reply: say(lang, {
        en: "Here are 3 directions in the Krasis style, each built from your own work. Pick one and I'll make the story size too.",
        hinglish: "Krasis style mein 3 designs ready hain, aapke kaam se bane. Ek choose karo, story size bhi bana dunga.",
      }),
      cards: [
        {
          type: "creatives",
          title: "New year. New website.",
          variants: [
            { photo: `${P}/newyear.webp`, headline: "New year. New website.", sub: "Free scroll animations · sign by 31 Dec", style: "editorial" },
            { photo: `${P}/luminae.webp`, headline: "Websites that move.", sub: "Krasis · Pune", style: "minimal" },
            { photo: `${P}/ballr.webp`, headline: "₹20,000. LIVE IN 3 WEEKS.", sub: "DM to book a call", style: "bold" },
          ],
        },
      ],
      chips: ["Post the first one", "Make a story version"],
    }),
  },
  {
    id: "bookings",
    patterns: [/\b(meetings?|calls? today|discovery|bookings?|tables?|tonight)\b/i, /(मीटिंग|बुकिंग)/],
    plan: (lang) => {
      const upcoming = bookingsToday.filter((b) => b.status === "confirmed" || b.status === "pending" || b.status === "seated");
      return {
        intent: "bookings",
        lang,
        steps: ["Checking today's meetings"],
        reply: say(lang, {
          en: `${bookingsToday.length} meetings today, ${upcoming.length} still to go — next is ${upcoming[0]?.name ?? "nothing"} at ${upcoming[0]?.time ?? "—"}. Two are discovery calls with new leads.`,
          hinglish: `Aaj ${bookingsToday.length} meetings, ${upcoming.length} baaki — agla ${upcoming[0]?.name ?? "kuch nahi"} ${upcoming[0]?.time ?? ""} baje.`,
        }),
        cards: [{ type: "bookings", title: "Still today", rows: upcoming.map((b) => ({ time: b.time, name: b.name, party: b.party, table: b.table })) }],
        chips: ["Send reminders to all", "Show my open leads"],
      };
    },
  },
  {
    id: "send_reminders",
    patterns: [/\bsend reminders?\b/i],
    plan: (lang) => {
      const n = bookingsToday.filter((b) => b.status === "confirmed" || b.status === "pending").length;
      return {
        intent: "send_reminders",
        lang,
        steps: ["Finding the rest of today's meetings", `Sending ${n} reminders on WhatsApp`],
        reply: say(lang, { en: `Done — ${n} reminders sent, each with the time and the Meet link or the studio address. I'll tell you if anyone reschedules.`, hinglish: `Ho gaya — ${n} reminders bhej diye, time aur Meet link ya studio address ke saath.` }),
        chips: ["Show today's meetings"],
      };
    },
  },
  {
    id: "orders",
    patterns: [/\b(projects?|in progress|launch(es)?|orders?)\b/i, /(प्रोजेक्ट)/],
    plan: (lang) => {
      const l = live().sort((a, b) => a.dayOffset - b.dayOffset);
      const next = l[0]!;
      return {
        intent: "orders",
        lang,
        steps: ["Reading every project's stage"],
        reply: say(lang, {
          en: `${l.length} projects in progress, ${inr(l.reduce((t, j) => t + j.revenue, 0))} in all. Next launch: ${next.client} ${next.dayOffset === 0 ? "today" : `in ${next.dayOffset} day${next.dayOffset === 1 ? "" : "s"}`} (${stageLabel[next.stage]}).`,
          hinglish: `${l.length} projects chal rahe hain, total ${inr(l.reduce((t, j) => t + j.revenue, 0))}. Agla launch: ${next.client}.`,
        }),
        cards: [{ type: "people", title: "In progress", rows: l.map((j) => ({ name: `${j.client} · ${j.title}`, meta: `${stageLabel[j.stage]} · ${j.guests} pages · ${j.lead}`, value: inr(j.revenue) })) }],
        chips: ["What's on my calendar?", "How did last week go?"],
      };
    },
  },
  {
    id: "inbox",
    patterns: [/\b(messages?|inbox|chats?|whatsapp|enquir(y|ies)|dms?)\b/i, /(मैसेज|संदेश)/],
    plan: (lang) => ({
      intent: "inbox",
      lang,
      steps: ["Reading today's chats"],
      reply: say(lang, {
        en: "I've answered 14 enquiries today in English, Hindi and Marathi — 3 became discovery calls and Neha paid her ₹5,000 advance. One needs you: Kunal from 2BHK is worried the homepage is slow on his phone before Thursday's launch.",
        hinglish: "Aaj 14 enquiries ka jawab diya — 3 discovery calls ban gayi, Neha ne ₹5,000 advance de diya. Ek aapke liye: 2BHK ke Kunal ko launch se pehle mobile speed ki fikar hai.",
      }),
      cards: [{ type: "confirm", title: "Needs you", lines: ["Kunal Shah · 2BHK — homepage slow on mobile", "Launch Thursday · opening video is heavy"] }],
      chips: ["Tell Kunal we're on it", "Show today's meetings"],
    }),
  },
  {
    id: "tell_client",
    patterns: [/\b[Tt]ell\s+[A-Z][a-z]+\b/],
    plan: (lang, text) => {
      const n = text.match(/\b[Tt]ell\s+([A-Z][a-z]+)/)![1]!;
      const msg = `Hi ${n}, Arrth here. We're on it — Dev is compressing the opening video and lazy-loading the rest today. I'll send you a mobile preview by 7 pm, well before Thursday.`;
      return { intent: "tell_client", lang, steps: [`Opening ${n}'s chat`, "Writing as the studio"], reply: say(lang, { en: `Sent to ${n} on WhatsApp: "${msg}"`, hinglish: `${n} ko WhatsApp pe bhej diya: "${msg}"` }), chips: ["Any new messages?"] };
    },
  },
  {
    id: "channels",
    patterns: [/\b(which channel|channels?|sells? most|what sells|where does (my )?money)\b/i],
    plan: (lang) => {
      const total = channels.reduce((t, c) => t + c.value, 0);
      const top = [...channels].sort((a, b) => b.value - a.value);
      return {
        intent: "channels",
        lang,
        steps: ["Splitting this week's billing by service"],
        reply: say(lang, {
          en: `${top[0]!.label} are most of it — ${Math.round((top[0]!.value / total) * 100)}% of this week's ${inr(total)}. Care plans are small but repeat every month, so they're the ones to grow.`,
          hinglish: `${top[0]!.label} sabse bada hissa — is hafte ke ${inr(total)} ka ${Math.round((top[0]!.value / total) * 100)}%. Care plans har mahine aate hain, unhe badhana hai.`,
        }),
        cards: [{ type: "chart", title: "Billing by service", bars: top.map((c) => ({ label: c.label, value: c.value })), total, note: "This week" }],
        chips: ["Offer past clients a care plan", "How did last week go?"],
      };
    },
  },
  {
    id: "catering",
    patterns: [/\b(leads?|pipeline|opportunit(y|ies)|proposals?|quotes?)\b/i],
    plan: (lang) => {
      const open = opportunities.filter((o) => o.stage !== "won" && o.stage !== "lost");
      const hot = open.find((o) => o.stage === "quoted");
      return {
        intent: "catering",
        lang,
        steps: ["Checking leads and proposals"],
        reply: say(lang, {
          en: `${open.length} open leads worth ${inr(open.reduce((t, o) => t + o.value, 0))} before GST. Hottest: ${hot?.name} — ${hot?.next.toLowerCase()}.`,
          hinglish: `${open.length} leads khule hain, ${inr(open.reduce((t, o) => t + o.value, 0))} ke. Sabse garam: ${hot?.name}.`,
        }),
        cards: [{ type: "people", title: "Open leads", rows: open.map((o) => ({ name: o.name, meta: o.next, value: inr(o.value) })) }],
        chips: ["Follow up old leads", "What needs my OK?"],
      };
    },
  },
  {
    id: "customers_count",
    patterns: [/\bhow many (customers|clients|leads|contacts)\b/i, /\b(customers|clients|leads) (have i|on file)\b/i],
    plan: (lang) => {
      const clients = customers.filter((c) => c.visits > 0).length;
      return {
        intent: "customers_count",
        lang,
        steps: ["Counting contacts"],
        reply: say(lang, {
          en: `${num(customersOnFile)} contacts on file — ${clients} paying clients in the list, and ${num(optedIn)} happy to get WhatsApp updates. ${customers.filter((c) => c.segment === "lapsing").length} have gone quiet — want me to follow up?`,
          hinglish: `${num(customersOnFile)} contacts, ${num(optedIn)} WhatsApp updates ke liye ready. Kuch chup ho gaye hain — follow up karoon?`,
        }),
        chips: ["Follow up old leads", "Who are my best clients?"],
      };
    },
  },
  {
    id: "campaigns",
    patterns: [/\bcampaigns?\b/i],
    plan: (lang) => {
      const done = campaigns.filter((c) => c.status === "done");
      const next = campaigns.find((c) => c.status === "scheduled");
      const wait = campaigns.find((c) => c.status === "waiting");
      return {
        intent: "campaigns",
        lang,
        steps: ["Reading campaign results"],
        reply: say(lang, {
          en: `This month's campaigns signed ${inr(done.reduce((t, c) => t + (c.revenue ?? 0), 0))} of projects from ${done.reduce((t, c) => t + (c.visits ?? 0), 0)} calls booked. ${next ? `${next.name} goes out ${next.when}` : ""}${wait ? `, and ${wait.name} is waiting for your OK.` : "."}`,
          hinglish: `Is mahine campaigns se ${inr(done.reduce((t, c) => t + (c.revenue ?? 0), 0))} ke projects sign hue.`,
        }),
        cards: [{ type: "people", title: "Campaigns", rows: campaigns.map((c) => ({ name: c.name, meta: `${c.channel} · ${c.status}`, value: c.revenue ? inr(c.revenue) : c.when })) }],
        chips: ["Run a New Year offer", "Make a post for it"],
      };
    },
  },
  {
    id: "website",
    patterns: [/\b(website|site|google (profile|listing))\b/i, /(वेबसाइट)/],
    plan: (lang, _t, ctx: Ctx) => ({
      intent: "website",
      lang,
      steps: ["Reading this week's site visits"],
      reply: say(lang, {
        en: `${site.url} had ${num(site.visitsWeek)} visits this week — ${site.ordersWeek} enquiries and ${site.bookingsWeek} discovery calls booked. It shows studio hours ${ctx.hours.open} – ${ctx.hours.close} and ${rating.google}★ from Google.`,
        hinglish: `${site.url} pe is hafte ${num(site.visitsWeek)} visits — ${site.ordersWeek} enquiries, ${site.bookingsWeek} discovery calls.`,
      }),
      chips: ["Add the Luminae case study", "How did last week go?"],
    }),
  },
  {
    id: "case_study",
    patterns: [/\bcase study\b/i],
    plan: (lang) => ({
      intent: "case_study",
      lang,
      steps: ["Pulling Luminae's screenshots", "Writing the story", "Adding it to krasis.in/work"],
      reply: say(lang, { en: "The Luminae case study is drafted for krasis.in/work — before and after, the scroll story and Aditi's review. Publish it from Website.", hinglish: "Luminae case study krasis.in/work ke liye ready hai. Website se publish karo." }),
      cards: [{ type: "confirm", title: "Case study drafted", lines: ["Luminae · Premium website", "Before / after · scroll story", "Aditi's 5★ review"] }],
      chips: ["Make a post for it"],
    }),
  },
  {
    id: "automations",
    patterns: [/\bautomations?\b/i],
    plan: (lang) => {
      const on = automations.filter((a) => a.on);
      return {
        intent: "automations",
        lang,
        steps: ["Checking your automations"],
        reply: say(lang, {
          en: `${on.length} automations run on their own — proposal follow-ups, payment reminders, review & referral asks, meeting reminders and no-show notes. ${num(on.reduce((t, a) => t + a.sentMonth, 0))} messages this month. Switch any off, or add one in Automations.`,
          hinglish: `${on.length} automations apne aap chal rahe hain — follow-ups, payment reminders, reviews, meeting reminders. Is mahine ${num(on.reduce((t, a) => t + a.sentMonth, 0))} messages.`,
        }),
        cards: [{ type: "people", title: "Running", rows: on.map((a) => ({ name: a.name, meta: a.result, value: `${num(a.sentMonth)} sent` })) }],
        chips: ["Follow up old leads", "Ask happy clients for reviews"],
      };
    },
  },
  {
    id: "ask_reviews",
    patterns: [/\bask happy\b/i],
    plan: (lang) => ({
      intent: "ask_reviews",
      lang,
      steps: ["Finding clients who launched in the last month", "Writing the ask"],
      reply: say(lang, { en: "Sent a review ask to Luminae, Ballr and 1BHK — each with a direct link to your Google profile. The review & referral automation will keep doing this 14 days after every launch.", hinglish: "Luminae, Ballr aur 1BHK ko review link bhej diya. Aage se har launch ke 14 din baad apne aap jayega." }),
      chips: ["How are my reviews?"],
    }),
  },
  {
    id: "staff",
    patterns: [/\b(staff|shift|who'?s working|team|on duty)\b/i],
    plan: (lang) => {
      const inNow = staff.filter((s) => s.inAt);
      return {
        intent: "staff",
        lang,
        steps: ["Checking who's in today"],
        reply: say(lang, {
          en: `${inNow.length} of ${staff.length} are in the studio today: ${inNow.map((s) => s.name.split(" ")[0]).join(", ")}. ${staff.length - inNow.length} freelancers are on call. Hours and pay are in Time tracking.`,
          hinglish: `Aaj studio mein ${inNow.length} log: ${inNow.map((s) => s.name.split(" ")[0]).join(", ")}.`,
        }),
        cards: [{ type: "people", title: "Team", rows: staff.map((s) => ({ name: s.name, meta: s.role, value: s.inAt ? `In since ${s.inAt}` : "Freelance" })) }],
        chips: ["Show projects in progress"],
      };
    },
  },
  {
    id: "calls",
    patterns: [/\b(calls?|missed|phone)\b/i],
    plan: (lang) => {
      const todays = calls.filter((c) => c.dayOffset === 0);
      const missed = calls.filter((c) => c.outcome === "missed");
      return {
        intent: "calls",
        lang,
        steps: ["Reading today's call log"],
        reply: say(lang, {
          en: `I picked up ${todays.length} calls today — ${todays.filter((c) => c.outcome === "booked").length} became discovery calls, 1 needs a call back (Persistent's event microsite). ${missed.length} missed after hours got a WhatsApp with the portfolio.`,
          hinglish: `Aaj ${todays.length} calls uthaye — ${todays.filter((c) => c.outcome === "booked").length} discovery calls bani. Persistent ko call back karna hai.`,
        }),
        cards: [{ type: "people", title: "Today's calls", rows: todays.map((c) => ({ name: c.caller, meta: c.summary, value: c.at })) }],
        chips: ["Show my open leads", "Show today's meetings"],
      };
    },
  },
  {
    id: "download",
    patterns: [/\b(download|export|pdf|excel|csv|spreadsheet)\b/i],
    plan: (lang) => ({
      intent: "download",
      lang,
      steps: [],
      reply: say(lang, { en: "Your reports are ready in Reports → Download: the weekly report as a PDF, plus billing, clients, campaigns, reviews, invoices and expenses as Excel files.", hinglish: "Reports → Download mein sab ready hai: weekly report PDF, aur billing, clients, campaigns, invoices, expenses Excel mein." }),
      cards: [{ type: "confirm", title: "Reports ready", lines: ["Weekly report · PDF", "Billing, clients · Excel", "Campaigns, reviews · Excel", "Invoices & expenses · Excel"] }],
      chips: ["How did last week go?"],
    }),
  },
];

/** The studio's opener for today, based on the calendar. */
export function studioOpener(now: Date, owner: string): { text: string; chips: string[] } {
  const h = hourIST(now);
  const greet = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const upcoming = festivals.map((f) => ({ ...f, at: new Date(`${f.date}T00:00:00+05:30`) })).filter((f) => f.at.getTime() > now.getTime());
  const nye = upcoming.find((f) => /New Year/.test(f.name));
  if (nye) {
    const days = Math.ceil((nye.at.getTime() - now.getTime()) / 86_400_000);
    if (days <= 14)
      return {
        text: `${greet}, ${owner}. The year ends in ${days} day${days === 1 ? "" : "s"} and January enquiries usually dip — want me to send the New Year website offer to ${num(campaigns.find((c) => c.status === "waiting")?.audience ?? optedIn)} past leads?`,
        chips: ["Run a New Year offer", "Show my open leads", "How did last week go?"],
      };
  }
  return { text: `${greet}, ${owner}. ${opportunities.filter((o) => o.stage === "quoted").length} proposals are waiting on a reply — want me to follow them up?`, chips: studioFallbackChips };
}
