import { BASE } from "@/lib/base";
import { bestCustomers, bookingsToday, earnings, festivals, weekTotal } from "@/lib/mock/emberOak";
import { inr, num } from "@/lib/format/money";
import { detectLang, say } from "./lang";
import type { Plan } from "./types";
import { features as flags } from "@/lib/features";

import { creators, early, fallbackReply, features, smallTalk, type Ctx, type Intent } from "./more";
import { studio } from "@/lib/tenant";
import { studioFallbackChips, studioIntents, studioOpener } from "./studio";

/** Studio answers, most specific first so "Offer past clients a care plan" isn't read as an offer. */
const studioFirst = ["make_proposal", "care_plan", "ask_reviews", "customers_count", "tell_client", "case_study", "send_reminders"];
const studioOrder = [...studioFirst.map((id) => studioIntents.find((i) => i.id === id)!), ...studioIntents.filter((i) => !studioFirst.includes(i.id))];

const P = `${BASE}/photos/ember-oak`;

function nextFestival(now: Date) {
  const upcoming = festivals.map((f) => ({ ...f, at: new Date(`${f.date}T00:00:00+05:30`) })).filter((f) => f.at.getTime() > now.getTime());
  const f = upcoming[0];
  if (!f) return null;
  return { name: f.name, days: Math.ceil((f.at.getTime() - now.getTime()) / 86_400_000) };
}

const intents: Intent[] = [
  {
    id: "weekend_offer",
    patterns: [/\d+\s*%\s*off/i, /\b(brunch|weekend|sunday|saturday)\b.*\b(offer|deal|discount)\b/i, /\b(offer|deal|discount)\b/i, /ऑफ़?र|ऑफर|ऑफर बनव/, /\boffer\s*(bana|banao|chalao|lagao)\b/i],
    plan: (lang, text) => {
      const pctMatch = text.match(/(\d{1,2})\s*%/);
      const pct = pctMatch ? Number(pctMatch[1]) : 15;
      const audience = 842;
      const cost = 270;
      return {
        intent: "weekend_offer",
        lang,
        steps: ["Reading last 8 Sundays", "Finding your slow hours: Sun 10–11 am", `Picking regulars who like brunch · ${num(audience)} people`, "Writing the message", "Estimating cost"],
        reply: say(lang, {
          en: `Done. Sunday brunch offer is ready for ${num(audience)} regulars — ${pct}% off, Sundays 10–1. It'll cost about ${inr(cost)} to send. Approve?`,
          hi: `हो गया। ${num(audience)} रेगुलर ग्राहकों के लिए संडे ब्रंच ऑफ़र तैयार है — ${pct}% छूट, रविवार 10 से 1। भेजने का खर्च लगभग ${inr(cost)}। मंज़ूरी दें?`,
          mr: `झालं. ${num(audience)} नियमित ग्राहकांसाठी रविवार ब्रंच ऑफर तयार आहे — ${pct}% सूट, रविवारी 10 ते 1. पाठवायला सुमारे ${inr(cost)} लागतील. मंजूर करू?`,
          hinglish: `Ho gaya. ${num(audience)} regulars ke liye Sunday brunch offer ready hai — ${pct}% off, Sunday 10 se 1. Bhejne ka kharcha lagbhag ${inr(cost)}. Approve karein?`,
        }),
        cards: [
          {
            type: "approval",
            approvalId: `chat-brunch-${Date.now()}`,
            title: "Sunday brunch offer",
            detail: `${pct}% off · Sundays 10 am – 1 pm`,
            audience,
            cost,
            photo: `${P}/brunch.webp`,
            preview: `Hi Priya! This Sunday, brunch at Ember & Oak is ${pct}% off for you — 10 am to 1 pm. Show this message at the counter. ☕`,
            state: "pending",
          },
        ],
        chips: ["Make it 20% off", flags.ads ? "Also run an Instagram ad" : "Make a post for it", "How did last week go?"],
      };
    },
  },
  {
    id: "numbers",
    patterns: [/\b(numbers|revenue|sales|earn(ed|ings)?|made|week|report|how did)\b/i, /(हिसाब|कमाई|कितना कमाया|बिक्री)/, /(kitna|kaisa)\s*(raha|kamaya|hua)/i, /\bhisaab\b/i],
    plan: (lang) => ({
      intent: "numbers",
      lang,
      steps: ["Adding up orders and bookings", "Matching coupons to campaigns", "Separating measured from estimated"],
      reply: say(lang, {
        en: `Krasis One made you ${inr(weekTotal)} this week — ${inr(earnings.measured)} measured, ${inr(earnings.estimated)} estimated. Sunday was your best day.`,
        hi: `इस हफ़्ते Krasis One ने आपको ${inr(weekTotal)} कमाकर दिए — ${inr(earnings.measured)} पक्का, ${inr(earnings.estimated)} अनुमानित। रविवार सबसे अच्छा दिन रहा।`,
        mr: `या आठवड्यात Krasis One मुळे ${inr(weekTotal)} मिळाले — ${inr(earnings.measured)} नक्की, ${inr(earnings.estimated)} अंदाजे. रविवार सर्वात चांगला दिवस होता.`,
        hinglish: `Is hafte Krasis One ne aapko ${inr(weekTotal)} kama ke diye — ${inr(earnings.measured)} measured, ${inr(earnings.estimated)} estimated. Sunday sabse best din tha.`,
      }),
      cards: [
        {
          type: "chart",
          title: "This week, by day",
          bars: earnings.daily.map((d) => ({ label: d.day, value: d.amount })),
          total: weekTotal,
          note: `Measured ${inr(earnings.measured)} · Estimated ${inr(earnings.estimated)}`,
        },
      ],
      chips: ["Who are my best customers?", "Run a weekend offer", "Bring back old customers"],
    }),
  },
  {
    id: "winback",
    patterns: [/\b(win ?back|bring back|lapsed|old customers|haven'?t (come|visited)|miss(ed)? (us|customers))\b/i, /(पुराने ग्राहक|वापस बुला)/, /\bpurane\b/i, /(जुने ग्राहक|परत बोलव)/],
    plan: (lang) => ({
      intent: "winback",
      lang,
      steps: ["Finding regulars who stopped coming", "312 people, last visit 30–90 days ago", "Writing a warm note with a ₹100 coupon"],
      reply: say(lang, {
        en: "312 regulars haven't been in for a month or more. I'll send them a warm note with ₹100 off their next visit. About ₹100 to send. Approve?",
        hi: "312 रेगुलर ग्राहक महीने भर से नहीं आए। उन्हें अगली विज़िट पर ₹100 छूट के साथ एक प्यारा संदेश भेजूँ? भेजने का खर्च लगभग ₹100।",
        mr: "312 नियमित ग्राहक महिनाभर आले नाहीत. पुढच्या भेटीवर ₹100 सूट देऊन त्यांना संदेश पाठवू? खर्च सुमारे ₹100.",
        hinglish: "312 regulars mahine bhar se nahi aaye. Unko next visit pe ₹100 off ke saath ek pyaara message bhej doon? Kharcha lagbhag ₹100.",
      }),
      cards: [
        {
          type: "approval",
          approvalId: `chat-winback-${Date.now()}`,
          title: "Win back 312 regulars",
          detail: "₹100 off next visit · valid 14 days",
          audience: 312,
          cost: 100,
          photo: `${P}/cheers.webp`,
          preview: "Hi Rohan, we've missed you at Ember & Oak! Here's ₹100 off your next coffee — valid for 14 days. See you soon?",
          state: "pending",
        },
      ],
      chips: ["Make it ₹150 off", "How did last week go?"],
    }),
  },
  {
    id: "hours",
    patterns: [/\b(hours|timing|open|close|closing|opening)\b.*\d/i, /\b(open|close)\s*(till|until|at)\b/i, /(बजे तक|टाइमिंग|वाजेपर्यंत|वेळ)/],
    plan: (lang, text, ctx) => {
      const m = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|baje|बजे|वाजे)?/i);
      let h = m ? Number(m[1]) : 11;
      const min = m?.[2] ?? "00";
      const ampm = m?.[3]?.toLowerCase() === "am" ? "am" : "pm";
      if (h > 12) h -= 12;
      const close = `${h}:${min} ${ampm}`;
      return {
        intent: "hours",
        lang,
        steps: ["Updating your hours", "Updating website & Google listing", "Telling the front desk"],
        reply: say(lang, {
          en: `Done. You're now open ${ctx.hours.open} – ${close}. Website, Google listing and the front desk all know.`,
          hi: `हो गया। अब आप ${ctx.hours.open} से ${close} तक खुले हैं। वेबसाइट और Google पर भी अपडेट कर दिया।`,
          mr: `झालं. आता तुम्ही ${ctx.hours.open} ते ${close} उघडे आहात. वेबसाइट आणि Google वरही बदल केला.`,
          hinglish: `Ho gaya. Ab aap ${ctx.hours.open} se ${close} tak open ho. Website aur Google pe bhi update kar diya.`,
        }),
        cards: [{ type: "confirm", title: "Hours updated", lines: [`Mon–Sun · ${ctx.hours.open} – ${close}`, "Website ✓ · Google ✓ · Front desk ✓"] }],
        chips: ["Closed on 25th for Christmas", "Show today's bookings"],
      };
    },
  },
  {
    id: "reviews",
    patterns: [/\breview/i, /(रिव्यू|समीक्षा|प्रतिक्रिया)/],
    plan: (lang) => ({
      intent: "reviews",
      lang,
      steps: ["Reading 6 new Google reviews", "Drafting replies in your tone"],
      reply: say(lang, {
        en: "You got 6 new reviews this week — average 4.7★. I've drafted replies; the 5★ ones can go now, the 3★ needs your eye.",
        hi: "इस हफ़्ते 6 नए रिव्यू आए — औसत 4.7★। जवाब तैयार हैं; 3★ वाला आप एक बार देख लें।",
        mr: "या आठवड्यात 6 नवीन रिव्ह्यू — सरासरी 4.7★. उत्तरं तयार आहेत; 3★ वाला एकदा बघा.",
        hinglish: "Is hafte 6 naye reviews aaye — average 4.7★. Replies ready hain; 3★ wala ek baar dekh lo.",
      }),
      cards: [
        {
          type: "reviews",
          rows: [
            { author: "Sneha P.", stars: 5, text: "Best pour-over in Baner. Lovely staff!", reply: "Thank you, Sneha! Next time try our Ethiopian single origin — it's a favourite. ☕", posted: false },
            { author: "Rohan D.", stars: 3, text: "Coffee great, service slow on Saturday.", reply: "Thank you, Rohan — sorry about the wait. We've added a second barista on weekends. Your next cappuccino is on us.", posted: false },
          ],
        },
      ],
      chips: ["Auto-reply to 4–5★ from now", "Ask happy customers for reviews"],
    }),
  },
  {
    id: "best_customers",
    patterns: [/\b(best|top|loyal|regular|vip)\b.*\bcustomers?\b/i, /(सबसे अच्छे ग्राहक|best customers)/i, /(चांगले ग्राहक)/],
    plan: (lang) => ({
      intent: "best_customers",
      lang,
      steps: ["Ranking customers by visits and spend"],
      reply: say(lang, {
        en: "Your top 5 regulars spent ₹38,820 between them. Meera has come 21 times — want me to send her a thank-you treat?",
        hi: "आपके टॉप 5 ग्राहकों ने कुल ₹38,820 खर्च किए। मीरा 21 बार आई हैं — उन्हें थैंक-यू ट्रीट भेजूँ?",
        mr: "तुमच्या टॉप 5 ग्राहकांनी मिळून ₹38,820 खर्च केले. मीरा 21 वेळा आल्या आहेत — त्यांना थँक-यू ट्रीट पाठवू?",
        hinglish: "Aapke top 5 regulars ne milke ₹38,820 kharch kiye. Meera 21 baar aayi hai — usko thank-you treat bhej doon?",
      }),
      cards: [{ type: "people", title: "Top regulars", rows: bestCustomers.map((c) => ({ name: c.name, meta: `${c.visits} visits · last ${c.last}`, value: inr(c.ltv) })) }],
      chips: ["Send Meera a free dessert", "Bring back old customers"],
    }),
  },
  {
    id: "creative",
    patterns: [/\b(post|poster|creative|story|instagram post|design)\b/i, /(पोस्ट|पोस्टर)/],
    plan: (lang, text) => {
      const fest = /christmas|क्रिसमस/i.test(text) ? "Christmas" : /new year|नया साल/i.test(text) ? "New Year" : /diwali|दिवाली/i.test(text) ? "Diwali" : null;
      const head = fest ? `${fest} at Ember & Oak` : "Slow Sundays, done right";
      return {
        intent: "creative",
        lang,
        steps: ["Reading your brand kit", "Picking 3 styles", "Laying out text over your photos"],
        reply: say(lang, {
          en: "Here are 3 directions in your brand style. Pick one and I'll make the story size too.",
          hi: "आपके ब्रांड स्टाइल में 3 डिज़ाइन तैयार हैं। एक चुनें, मैं स्टोरी साइज़ भी बना दूँगा।",
          mr: "तुमच्या ब्रँड स्टाइलमध्ये 3 डिझाइन तयार आहेत. एक निवडा, स्टोरी साइजही बनवतो.",
          hinglish: "Aapke brand style mein 3 designs ready hain. Ek choose karo, story size bhi bana dunga.",
        }),
        cards: [
          {
            type: "creatives",
            title: head,
            variants: [
              { photo: `${P}/brunch.webp`, headline: head, sub: "15% off brunch · Sun 10–1", style: "editorial" },
              { photo: `${P}/latte-plants.webp`, headline: "Brunch. Slowly.", sub: "Ember & Oak · Baner", style: "minimal" },
              { photo: `${P}/cafe-sign.webp`, headline: "SUNDAY 15% OFF", sub: "Show this post at the counter", style: "bold" },
            ],
          },
        ],
        chips: ["Post the first one", "Make a story version"],
      };
    },
  },
  {
    id: "ads",
    patterns: [/\b(ad|ads|advert|boost|promote|instagram ad|facebook ad|meta)\b/i, /\b(spend|budget)\b.*\b(instagram|facebook|insta)\b/i, /(विज्ञापन|ऍड|जाहिरात)/],
    plan: (lang, text) => {
      if (!flags.ads)
        return {
          intent: "ads_off",
          lang,
          steps: [],
          reply: say(lang, {
            en: "Paid ads are switched off for now. A WhatsApp offer to your regulars costs a fraction and worked well — the Sunday brunch one brought in ₹38,400. Want me to plan one?",
            hi: "पेड विज्ञापन अभी बंद हैं। नियमित ग्राहकों को WhatsApp ऑफ़र बहुत सस्ता पड़ता है — संडे ब्रंच वाले से ₹38,400 आए। एक प्लान करूँ?",
            hinglish: "Paid ads abhi band hain. Regulars ko WhatsApp offer bahut sasta padta hai — Sunday brunch wale se ₹38,400 aaye. Ek plan karoon?",
          }),
          chips: ["Run a weekend offer", "Make a Christmas post"],
        };
      if (/\b(pause|stop|band)\b/i.test(text) || /(रोक|बंद)/.test(text))
        return {
          intent: "pause_ads",
          lang,
          steps: ["Pausing all running ads"],
          reply: say(lang, {
            en: "Paused. Your ads stopped spending at ₹3,200 this month. Say the word and I'll restart them.",
            hi: "रोक दिया। इस महीने ₹3,200 खर्च होकर विज्ञापन रुक गए। कहें तो फिर शुरू कर दूँ।",
            hinglish: "Pause kar diya. Is mahine ₹3,200 kharch hoke ads ruk gaye. Bolo toh phir start kar doon.",
          }),
          cards: [{ type: "confirm", title: "Ads paused", lines: ["2 campaigns paused", "Spent this month ₹3,200 of ₹5,000 cap"] }],
          chips: ["Restart ads", "How did last week go?"],
        };
      const amt = Number(text.match(/(\d[\d,]{2,})/)?.[1]?.replace(/,/g, "") ?? 2000);
      return {
        intent: "ads",
        lang,
        steps: ["Checking your monthly cap · ₹1,800 left", "Drawing a 3 km circle around Baner", "Choosing your best photo", "Estimating results"],
        reply: say(lang, {
          en: `Here's a ${inr(amt)} Instagram plan for the weekend — expect roughly 40–70 chats. It stays under your ₹5,000 monthly cap. Approve?`,
          hi: `वीकेंड के लिए ${inr(amt)} का Instagram प्लान — लगभग 40–70 चैट्स की उम्मीद। आपकी ₹5,000 मासिक सीमा के अंदर है। मंज़ूरी दें?`,
          hinglish: `Weekend ke liye ${inr(amt)} ka Instagram plan — lagbhag 40–70 chats expect karo. ₹5,000 monthly cap ke andar hai. Approve?`,
        }),
        cards: [
          {
            type: "approval",
            approvalId: `chat-ad-${Date.now()}`,
            title: "Instagram ad · weekend brunch",
            detail: `3 km around Baner · 5 days · ${inr(Math.round(amt / 5))}/day`,
            cost: amt,
            photo: `${P}/latte-plants.webp`,
            state: "pending",
          },
        ],
        chips: ["Make it ₹1,000", "Show ad results so far"],
      };
    },
  },
  {
    id: "bookings",
    patterns: [/\b(booking|bookings|reservation|tables?)\b/i, /(बुकिंग|टेबल)/],
    plan: (lang) => {
      const upcoming = bookingsToday.filter((b) => b.status === "confirmed" || b.status === "pending");
      return {
        intent: "bookings",
        lang,
        steps: ["Checking tonight's tables"],
        reply: say(lang, {
          en: `${upcoming.length} more bookings tonight, ${upcoming.reduce((s, b) => s + b.party, 0)} people. The patio is full from 8.`,
          hi: `आज रात ${upcoming.length} और बुकिंग, ${upcoming.reduce((s, b) => s + b.party, 0)} लोग। 8 बजे से पेटियो फुल है।`,
          hinglish: `Aaj raat ${upcoming.length} aur bookings, ${upcoming.reduce((s, b) => s + b.party, 0)} log. 8 baje se patio full hai.`,
        }),
        cards: [{ type: "bookings", title: "Tonight", rows: upcoming.map((b) => ({ time: b.time, name: b.name, party: b.party, table: b.table })) }],
        chips: ["Send reminders to all", "Block the patio after 9"],
      };
    },
  },
];

const fallbackChips = ["Run a weekend offer", "How did last week go?", "Bring back old customers"];

export function plan(text: string, ctx: Ctx): Plan {
  const lang = detectLang(text);
  const t = text.trim();
  const short = t.split(/\s+/).length <= 4;
  const download = features.find((f) => f.id === "download")!;
  const money = features.find((f) => f.id === "money")!;
  // The studio's own answers come first, after the one-sentence invoice and bill makers.
  const own = studio ? [...creators, ...studioOrder.filter((s) => !s.short || short)] : [];
  const order = [...own, ...smallTalk.filter((s) => !s.short || short), download, ...early, money, ...intents, ...features.filter((f) => f !== download && f !== money)];
  for (const it of order) if (it.patterns.some((p) => p.test(t))) return it.plan(lang, t, ctx);
  return { intent: "fallback", lang, steps: [], reply: fallbackReply(lang), chips: studio ? studioFallbackChips : fallbackChips };
}

/** The agent's opener for today, based on the calendar. */
export function proactiveOpener(now: Date, owner: string): { text: string; chips: string[] } {
  if (studio) return studioOpener(now, owner);
  const f = nextFestival(now);
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(now));
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  if (f && f.days <= 14)
    return {
      text: `${greet}, ${owner}. ${f.name} is ${f.days === 1 ? "tomorrow" : `in ${f.days} days`} — want me to plan a festive brunch offer and a post for your regulars?`,
      chips: [`Plan a ${f.name} offer`, `Make a ${f.name} post`, "How did last week go?"],
    };
  return { text: `${greet}, ${owner}. Sundays before 11 are quiet — want me to fill them?`, chips: fallbackChips };
}
