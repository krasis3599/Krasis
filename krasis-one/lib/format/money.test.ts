import { describe, expect, it } from "vitest";
import { inr, inrCompact, num, pct } from "./money";

describe("inr", () => {
  it("uses Indian grouping", () => {
    expect(inr(125000)).toBe("₹1,25,000");
    expect(inr(142800)).toBe("₹1,42,800");
    expect(inr(12345678)).toBe("₹1,23,45,678");
    expect(inr(999)).toBe("₹999");
  });
  it("handles decimals and signs", () => {
    expect(inr(270.5, { decimals: true })).toBe("₹270.50");
    expect(inr(-38400)).toBe("−₹38,400");
    expect(inr(500, { sign: true })).toBe("+₹500");
  });
  it("rounds", () => {
    expect(inr(1999.6)).toBe("₹2,000");
  });
});

describe("inrCompact", () => {
  it("uses K / L / Cr", () => {
    expect(inrCompact(38400)).toBe("₹38.4K");
    expect(inrCompact(142800)).toBe("₹1.4L");
    expect(inrCompact(23000000)).toBe("₹2.3Cr");
    expect(inrCompact(800)).toBe("₹800");
  });
});

describe("num / pct", () => {
  it("formats", () => {
    expect(num(1240)).toBe("1,240");
    expect(pct(0.153, 1)).toBe("15.3%");
  });
});
