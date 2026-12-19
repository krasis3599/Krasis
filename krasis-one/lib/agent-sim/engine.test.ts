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
    ["Spend 2000 on Instagram ads", "ads"],
    ["Pause all ads", "pause_ads"],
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
