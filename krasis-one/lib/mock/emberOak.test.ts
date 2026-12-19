import { describe, expect, it } from "vitest";
import { earnings, weekTotal, bookingsToday, approvals } from "./emberOak";

describe("Ember & Oak demo data", () => {
  it("headline equals measured + estimated", () => {
    expect(weekTotal).toBe(142800);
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
  it("approvals have unique ids", () => {
    expect(new Set(approvals.map((a) => a.id)).size).toBe(approvals.length);
  });
});
