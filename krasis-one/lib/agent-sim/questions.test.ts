import { describe, expect, it } from "vitest";
import { plan } from "./engine";
import { allQuestions } from "./questions";
import { invoices, expenses } from "@/lib/mock/operations";

describe("question menu", () => {
  const ctx = { hours: { open: "8:00 am", close: "11:00 pm" }, now: new Date("2026-12-21T12:00:00+05:30"), money: { invoices, expenses } };
  it.each(allQuestions)("%s gets a real answer", (q) => {
    const p = plan(q, ctx);
    expect(p.intent).not.toBe("fallback");
    expect(p.reply.length).toBeGreaterThan(20);
  });
  it("each question has its own answer", () => {
    const intents = allQuestions.map((q) => plan(q, ctx).intent);
    expect(new Set(intents).size).toBe(intents.length);
  });
});
