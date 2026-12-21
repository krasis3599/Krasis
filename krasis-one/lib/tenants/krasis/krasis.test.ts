import { afterAll, describe, expect, it, vi } from "vitest";

// Build the studio edition's module graph for this file: the tenant flag on, and the
// studio's data in place of the café's, exactly as next.config.ts aliases it.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_TENANT = "krasis";
});
vi.mock("@/lib/mock/emberOak", () => import("./emberOak"));
vi.mock("@/lib/mock/growth", () => import("./growth"));
vi.mock("@/lib/mock/operations", () => import("./operations"));

import * as E from "../../mock/emberOak";
import * as G from "../../mock/growth";
import * as O from "../../mock/operations";
import * as KE from "./emberOak";
import * as KG from "./growth";
import * as KO from "./operations";
import { plan, proactiveOpener } from "@/lib/agent-sim/engine";
import { allQuestions } from "@/lib/agent-sim/questions";
import { parseBill, parseInvoice } from "@/lib/agent-sim/more";

afterAll(() => {
  delete process.env.NEXT_PUBLIC_TENANT;
});

const ctx = { hours: KE.business.hours, now: new Date("2026-12-21T12:00:00+05:30"), money: { invoices: KO.invoices, expenses: KO.expenses } };

describe("Krasis studio edition · data", () => {
  it("exports everything the café data exports", () => {
    for (const [cafe, studio] of [[E, KE], [G, KG], [O, KO]] as const) expect(Object.keys(studio).sort()).toEqual(expect.arrayContaining(Object.keys(cafe).filter((k) => k !== "expenseCategories" || true)));
  });
  it("headline = measured + estimated = breakdown = days = last trend point", () => {
    const { earnings, weekTotal } = KE;
    expect(earnings.breakdown.reduce((s, b) => s + b.amount, 0)).toBe(weekTotal);
    expect(earnings.breakdown.filter((b) => b.kind === "measured").reduce((s, b) => s + b.amount, 0)).toBe(earnings.measured);
    expect(earnings.daily.reduce((t, d) => t + d.amount, 0)).toBe(weekTotal);
    expect(earnings.trend.at(-1)! * 1000).toBe(weekTotal);
    expect(earnings.lastWeek).toBe(earnings.trend.at(-2)! * 1000);
  });
  it("attributed revenue ties to the campaign and automations that earned it", () => {
    const b = (l: RegExp) => KE.earnings.breakdown.find((x) => l.test(x.label))!.amount;
    expect(KG.campaigns.find((c) => c.id === "cp2")!.revenue).toBe(b(/December/));
    expect(KG.automations.find((a) => a.id === "au1")!.revenue).toBe(b(/Proposal/));
    expect(KG.automations.find((a) => a.id === "au2")!.revenue).toBe(b(/Payment/));
    expect(KG.automations.find((a) => a.id === "au3")!.revenue).toBe(b(/Reviews/));
    expect(KG.campaigns.find((c) => c.status === "waiting")!.audience).toBe(KG.optedIn);
  });
  it("billing by service adds up to this week's sales, which cover what Krasis One brought in", () => {
    expect(KO.channels.reduce((t, c) => t + c.value, 0)).toBe(KO.salesTrend.at(-1));
    expect(KO.salesTrend.at(-1)!).toBeGreaterThan(KE.weekTotal);
  });
  it("a project's revenue is its invoice; a won lead's value is its signed proposal", () => {
    for (const inv of KO.invoices.filter((i) => i.jobId)) expect(KO.jobs.find((j) => j.id === inv.jobId)!.revenue).toBe(inv.amount);
    const q = KO.quotes.find((x) => x.status === "accepted")!;
    expect(KO.jobs.find((j) => j.client === q.client)!.revenue).toBe(KO.quoteTotal(q).total);
    for (const qq of KO.quotes) {
      const op = KO.opportunities.find((o) => o.name.toLowerCase().includes(qq.client.split(" ")[0]!.toLowerCase()));
      if (op) expect(op.value).toBe(KO.quoteTotal(qq).sub);
    }
  });
  it("clients' billing matches their invoices and the best-clients list", () => {
    for (const c of KE.bestCustomers) expect(KG.customers.find((x) => x.name === c.name)?.ltv).toBe(c.ltv);
    const ballr = KO.invoices.filter((i) => i.client === "Ballr").reduce((t, i) => t + i.amount, 0);
    expect(KG.customers.find((c) => c.name === "Ballr")!.ltv).toBe(ballr);
  });
  it("18% GST on services", () => {
    expect(KO.invoiceTotals([{ qty: 1, rate: 25000 }])).toEqual({ sub: 25000, gst: 4500, total: 29500 });
  });
  it("no two meetings share a place at the same time, and today's count matches", () => {
    const keys = KE.bookingsToday.map((b) => `${b.table}@${b.time}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(KE.today.bookings).toBe(KE.bookingsToday.length);
    expect(KE.today.covers).toBe(KE.bookingsToday.reduce((t, b) => t + b.party, 0));
    expect(KE.today.orders).toBe(KO.jobs.filter((j) => j.stage !== "done").length);
  });
  it("no paid ads, no café leftovers", () => {
    const text = JSON.stringify([KE, KG, KO]);
    expect(text).not.toMatch(/café|brunch|barista|cold brew|cappuccino/i);
    expect(text).not.toMatch(/Ember/);
    expect(KE.approvals.some((a) => a.kind === "ad")).toBe(false);
  });
});

describe("Krasis studio edition · chat", () => {
  it.each(allQuestions)("%s gets a studio answer", (q) => {
    const p = plan(q, ctx);
    expect(p.intent).not.toBe("fallback");
    expect(p.reply.length).toBeGreaterThan(20);
    expect(p.reply).not.toMatch(/brunch|café|cafe|table for|coffee|orders today|regulars/i);
  });
  it("each question has its own answer", () => {
    const intents = allQuestions.map((q) => plan(q, ctx).intent);
    expect(new Set(intents).size).toBe(intents.length);
  });
  it("every chip an answer offers is answered too", () => {
    const seen = new Set<string>();
    const queue = [...allQuestions];
    while (queue.length) {
      const q = queue.shift()!;
      if (seen.has(q)) continue;
      seen.add(q);
      const p = plan(q, ctx);
      expect(p.intent, q).not.toBe("fallback");
      queue.push(...(p.chips ?? []));
    }
    expect(seen.size).toBeGreaterThan(30);
  });
  it("the opener is about the studio", () => {
    expect(proactiveOpener(ctx.now, "Arrth").text).toMatch(/New Year website offer to 186 past leads/);
  });
  it("invoices and bills read the studio's way", () => {
    const i = parseInvoice("Invoice Meher Interiors, Premium website at ₹25,000");
    expect(i.client).toBe("Meher Interiors");
    expect(i.items).toEqual([{ name: "Premium website", qty: 1, rate: 25000 }]);
    expect(parseInvoice("Invoice Ballr for 3 pages at ₹2,500").items).toEqual([{ name: "Pages", qty: 3, rate: 2500 }]);
    const b = parseBill("Add a bill from Figma, ₹4,100, paid");
    expect(b).toMatchObject({ vendor: "Figma", category: "Software", amount: 4100, gst: 625, paid: true });
    expect(plan("Invoice Meher Interiors, Premium website at ₹25,000", ctx).reply).toMatch(/INV-2047 for Meher Interiors .*₹29,500/);
  });
});
