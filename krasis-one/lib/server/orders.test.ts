import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { summarize } = await import("./orders");

const now = new Date("2026-12-22T10:00:00+05:30");
const at = (daysAgo: number, hour = 12) => new Date(now.getTime() - daysAgo * 86_400_000 + (hour - 10) * 3_600_000).toISOString();
const row = (paise: number, placed: string, extra: Partial<{ status: string; needs_check: boolean; channel: string }> = {}) => ({ amount_paise: paise, placed_at: placed, status: "paid", needs_check: false, channel: "Website", ...extra }) as Parameters<typeof summarize>[0][number];

describe("earnings summary", () => {
  it("counts paid, confirmed orders by India day, week and month", () => {
    const s = summarize([row(10000, at(0)), row(5000, at(1), { channel: "Swiggy" }), row(2000, at(8)), row(9999, at(0), { status: "refunded" }), row(7777, at(0), { needs_check: true })], now);
    expect(s.today).toMatchObject({ paise: 10000, orders: 1 });
    expect(s.week).toMatchObject({ paise: 15000, orders: 2, previousPaise: 2000 });
    expect(s.month.paise).toBe(17000);
    expect(s.days).toHaveLength(30);
    expect(s.channels[0]).toMatchObject({ channel: "Website", paise: 12000 });
  });

  it("an order at 00:30 IST belongs to that India day, not the UTC one", () => {
    const s = summarize([row(500, "2026-12-21T19:00:00Z")], now);
    expect(s.today.paise).toBe(500);
  });
});
