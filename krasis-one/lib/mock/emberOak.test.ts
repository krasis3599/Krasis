import { describe, expect, it } from "vitest";
import { earnings, weekTotal, bookingsToday, approvals } from "./emberOak";

describe("Ember & Oak demo data", () => {
  it("headline equals measured + estimated", () => {
    expect(weekTotal).toBe(130600);
  });
  it("breakdown adds up to the headline and to each bucket", () => {
    const sum = earnings.breakdown.reduce((s, b) => s + b.amount, 0);
    expect(sum).toBe(weekTotal);
    expect(earnings.breakdown.filter((b) => b.kind === "measured").reduce((s, b) => s + b.amount, 0)).toBe(earnings.measured);
    expect(earnings.breakdown.filter((b) => b.kind === "estimated").reduce((s, b) => s + b.amount, 0)).toBe(earnings.estimated);
  });
  it("trend ends at this week's total", () => {
    expect(earnings.trend[earnings.trend.length - 1]! * 1000).toBe(weekTotal);
  });
  it("no two bookings share a table at the same time", () => {
    const keys = bookingsToday.map((b) => `${b.table}@${b.time}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("daily figures add up to the week", () => {
    expect(earnings.daily.reduce((t, d) => t + d.amount, 0)).toBe(weekTotal);
  });
  it("paid ads are parked: no ad approval or ad revenue in the seed", () => {
    expect(approvals.some((a) => a.kind === "ad")).toBe(false);
    expect(earnings.breakdown.some((b) => /\bad\b/i.test(b.label))).toBe(false);
  });
  it("approvals have unique ids", () => {
    expect(new Set(approvals.map((a) => a.id)).size).toBe(approvals.length);
  });
});
