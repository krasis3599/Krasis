import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { resetEnv } from "./env";
import { isAutomatic, pinned, seal, unseal } from "./mailboxes";

beforeEach(() => {
  process.env.MAILBOX_KEY = randomBytes(32).toString("base64");
  delete process.env.MAILBOX_TEST_BASE;
  resetEnv();
});
afterEach(() => {
  delete process.env.MAILBOX_KEY;
  resetEnv();
});

describe("sealed mailbox logins", () => {
  it("round-trips and never contains the plain text", () => {
    const s = seal({ pass: "Saffron-Door-2026" }, "mbx:1");
    expect(s.startsWith("v1.")).toBe(true);
    expect(s).not.toContain("Saffron");
    expect(unseal<{ pass: string }>(s, "mbx:1").pass).toBe("Saffron-Door-2026");
  });
  it("uses a fresh nonce each time", () => {
    expect(seal("x", "a")).not.toBe(seal("x", "a"));
  });
  it("refuses a login moved to another mailbox", () => {
    expect(() => unseal(seal("x", "mbx:1"), "mbx:2")).toThrow();
  });
  it("refuses anything changed", () => {
    const s = seal("x", "a");
    const flip = s.slice(0, -2) + (s.endsWith("A") ? "B" : "A") + s.slice(-1);
    expect(() => unseal(flip, "a")).toThrow();
    expect(() => unseal("v1.garbage", "a")).toThrow();
  });
  it("refuses another key", () => {
    const s = seal("x", "a");
    process.env.MAILBOX_KEY = randomBytes(32).toString("base64");
    resetEnv();
    expect(() => unseal(s, "a")).toThrow();
  });
});

describe("mail server addresses", () => {
  it("refuses IP addresses, private networks and odd ports", async () => {
    await expect(pinned({ host: "10.0.0.5", port: 993 }, "imap")).rejects.toMatchObject({ code: "bad_host" });
    await expect(pinned({ host: "localhost", port: 993 }, "imap")).rejects.toMatchObject({ code: "bad_host" });
    await expect(pinned({ host: "imap.titan.email", port: 143 }, "imap")).rejects.toMatchObject({ code: "bad_port" });
    await expect(pinned({ host: "smtp.titan.email", port: 25 }, "smtp")).rejects.toMatchObject({ code: "bad_port" });
  });
});

describe("mail no person wrote", () => {
  const h = (m: Record<string, string>) => (name: string) => m[name];
  it("flags auto-replies, lists and no-reply senders", () => {
    expect(isAutomatic("a@b.com", h({ "auto-submitted": "auto-replied" }))).toBe(true);
    expect(isAutomatic("a@b.com", h({ precedence: "bulk" }))).toBe(true);
    expect(isAutomatic("a@b.com", h({ "list-unsubscribe": "<mailto:x@y.com>" }))).toBe(true);
    expect(isAutomatic("no-reply@bank.com", h({}))).toBe(true);
    expect(isAutomatic("MAILER-DAEMON@mx.example.com", h({}))).toBe(true);
  });
  it("leaves a customer's own email alone", () => {
    expect(isAutomatic("priya@gmail.com", h({ "auto-submitted": "no" }))).toBe(false);
    expect(isAutomatic("noreen@example.com", h({}))).toBe(false);
  });
});

describe("forged senders", async () => {
  const { failedSenderCheck } = await import("./email");
  const h = (ar?: string) => (name: string) => (name === "authentication-results" ? ar : undefined);
  it("trusts a pass and treats missing results as unknown", () => {
    expect(failedSenderCheck(h("mx.resend.com; spf=pass smtp.mailfrom=a.com; dkim=pass; dmarc=pass"))).toBe(false);
    expect(failedSenderCheck(h())).toBe(false);
  });
  it("flags a failed check", () => {
    expect(failedSenderCheck(h("mx; spf=fail smtp.mailfrom=bank.com; dkim=none; dmarc=fail"))).toBe(true);
    expect(failedSenderCheck(h("mx; spf=softfail; dkim=none"))).toBe(true);
    expect(failedSenderCheck(h("mx; spf=softfail; dkim=pass"))).toBe(false);
  });
});
