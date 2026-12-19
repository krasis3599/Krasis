import { describe, expect, it } from "vitest";
import { plan, proactiveOpener } from "./engine";
import { detectLang } from "./lang";

const ctx = { hours: { open: "8:00 am", close: "11:00 pm" }, now: new Date("2026-12-18T19:00:00+05:30") };

describe("language detection", () => {
  it.each([
    ["Run a Sunday brunch offer", "en"],
    ["मेरे cafe के लिए Sunday brunch का offer बनाओ", "hi"],
    ["माझ्या कॅफेसाठी ऑफर बनवा, किती खर्च आहे?", "mr"],
    ["is hafte kitna kamaya?", "hinglish"],
  ])("%s → %s", (t, l) => expect(detectLang(t)).toBe(l));
});

describe("intent matching", () => {
  it.each([
    ["Run a Sunday brunch offer", "weekend_offer"],
    ["मेरे cafe के लिए Sunday brunch का offer बनाओ", "weekend_offer"],
    ["Make it 20% off", "weekend_offer"],
    ["How did last week go?", "numbers"],
    ["is hafte kitna kamaya?", "numbers"],
    ["इस हफ़्ते की कमाई बताओ", "numbers"],
    ["Bring back old customers", "winback"],
    ["purane customers ko wapas bulao", "winback"],
    ["We are open till 11:30 pm from today", "hours"],
    ["Reply to my reviews", "reviews"],
    ["Who are my best customers?", "best_customers"],
    ["Make a Christmas post", "creative"],
    ["Spend 2000 on Instagram ads", "ads_off"],
    ["Hey", "greeting"],
    ["hi there", "greeting"],
    ["Good morning!", "greeting"],
    ["namaste", "greeting"],
    ["thanks", "thanks"],
    ["What can you do?", "help"],
    ["What needs my OK?", "approvals"],
    ["Show today's orders", "orders"],
    ["Any unpaid invoices?", "money"],
    ["What's running low in stock?", "stock"],
    ["When is my FSSAI licence due?", "compliance"],
    ["Show my automations", "automations"],
    ["Download my report as PDF", "download"],
    ["Any catering leads?", "catering"],
    ["Who's working right now? staff", "staff"],
    ["Any missed calls?", "calls"],
    ["How is my website doing?", "website"],
    ["Offer Kabir a free coffee", "customer_message"],
    ["Send Meera a free dessert", "customer_message"],
    ["Say sorry to Kabir — the cold brew is 2 minutes away", "customer_message"],
    ["What should I do for Meera?", "customer_advice"],
    ["Add a staff meeting on Monday at 4 pm", "calendar_add"],
    ["Spend ₹2,000 on Instagram this weekend", "ads_off"],
    ["Make an invoice for Pulse Studio, 30 guests at ₹450", "create_invoice"],
    ["Invoice Zen Yoga Aundh for ₹6,000", "create_invoice"],
    ["Create an invoice", "create_invoice_help"],
    ["Send INV-1186", "send_invoice"],
    ["Add a bill from Chitale Dairy, ₹4,200, paid", "add_bill"],
    ["I paid the electricity bill to MSEDCL, ₹14,280", "add_bill"],
    ["Add a bill", "add_bill_help"],
    ["Which invoices are overdue?", "money"],
    ["Send reminders for overdue invoices", "send_reminders"],
    ["Closed on 25th for Christmas", "closed_day"],
    ["Make it ₹150 off", "make_it_amount"],
    ["Which channel sells most?", "channels"],
    ["Show this week's expenses", "money"],
    ["Send reminders to all", "send_reminders"],
    ["Pause all ads", "ads_off"],
    ["Make it shorter", "draft_tweak"],
    ["Move it to Saturday", "draft_tweak"],
    ["Use version 2", "draft_tweak"],
    ["Show today's bookings", "bookings"],
    ["what's the meaning of life", "fallback"],
  ])("%s → %s", (t, id) => expect(plan(t, ctx).intent).toBe(id));

  it("replies in the owner's language", () => {
    expect(plan("मेरे cafe के लिए Sunday brunch का offer बनाओ", ctx).reply).toMatch(/ऑफ़र/);
    expect(plan("is hafte kitna kamaya?", ctx).reply).toMatch(/hafte/);
  });

  it("offer approval carries cost and audience", () => {
    const card = plan("Run a weekend offer", ctx).cards?.[0];
    expect(card?.type).toBe("approval");
    if (card?.type === "approval") {
      expect(card.audience).toBe(842);
      expect(card.cost).toBe(270);
    }
  });
});

describe("proactive opener", () => {
  it("suggests the next festival when close", () => {
    expect(proactiveOpener(ctx.now, "Arrth").text).toMatch(/Christmas is in 7 days/);
  });
});

describe("everyday conversation", () => {
  it("never answers a greeting with the fallback", () => {
    for (const t of ["Hey", "hello", "hii", "yo", "Hey!"]) expect(plan(t, ctx).intent).toBe("greeting");
  });
  it("a long message that starts with hi still runs the task", () => {
    expect(plan("hi can you run a sunday brunch offer", ctx).intent).toBe("weekend_offer");
  });
  it("the fallback offers help, not a refusal", () => {
    const p = plan("qwerty zxcv", ctx);
    expect(p.intent).toBe("fallback");
    expect(p.reply).not.toMatch(/can't do that/i);
  });
});

describe("invoices and bills from chat", () => {
  it("works out items, GST and the next invoice number", () => {
    const p = plan("Make an invoice for Pulse Studio, 30 guests at ₹450, due in 7 days", ctx);
    expect(p.create?.invoice).toMatchObject({ client: "Pulse Studio", amount: 14175, dueInDays: 7, status: "draft", items: [{ name: "Catering, per guest", qty: 30, rate: 450 }] });
    expect(p.reply).toMatch(/INV-1187/);
  });
  it("a total with no items becomes one line, and 'send' sends it", () => {
    const p = plan("Send an invoice to Zen Yoga Aundh for ₹6,000", ctx);
    expect(p.create?.invoice).toMatchObject({ client: "Zen Yoga Aundh", amount: 6300, status: "sent" });
  });
  it("files a bill with the GST that can be claimed", () => {
    const p = plan("Add a bill from Blue Tokai Roasters, ₹10,500 for coffee beans", ctx);
    expect(p.create?.bill).toMatchObject({ vendor: "Blue Tokai Roasters", category: "Coffee", amount: 10500, gst: 500, status: "review" });
    const d = plan("Add a bill from Chitale Dairy, ₹4,200, paid", ctx);
    expect(d.create?.bill).toMatchObject({ category: "Dairy", gst: 0, status: "paid" });
  });
});
