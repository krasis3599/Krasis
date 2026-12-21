import { describe, expect, it } from "vitest";
import { yearly, weekEnd } from "./yearly";
import { earnings } from "./emberOak";

describe("yearly revenue", () => {
  const now = new Date("2026-12-21T12:00:00+05:30"); // a Monday
  const months = yearly(now);
  const days = months.flatMap((m) => m.days);

  it("has 12 months ending with the current one, marked as so far", () => {
    expect(months).toHaveLength(12);
    expect(months[0]!.label).toBe("Jan");
    expect(months[11]!.long).toBe("December 2026");
    expect(months[11]!.partial).toBe(true);
    expect(months[10]!.partial).toBe(false);
  });

  it("ends this week on Sunday with exactly the daily figures shown on Home", () => {
    expect(weekEnd(now).toISOString().slice(0, 10)).toBe("2026-12-20");
    expect(days.slice(-7).map((d) => d.amount)).toEqual(earnings.daily.map((d) => d.amount));
  });

  it("matches the 12-week trend week by week", () => {
    for (let k = 0; k < 12; k++) {
      const week = days.slice(days.length - 7 * (k + 1), days.length - 7 * k).reduce((s, d) => s + d.amount, 0);
      expect(week).toBe(Math.round(earnings.trend[11 - k]! * 1000));
    }
  });

  it("month totals are the sum of their days and stay stable", () => {
    for (const m of months) expect(m.total).toBe(m.days.reduce((s, d) => s + d.amount, 0));
    expect(yearly(now).map((m) => m.total)).toEqual(months.map((m) => m.total));
    expect(months.every((m) => m.days.every((d) => d.amount > 0))).toBe(true);
  });
});
