import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { resetEnv } from "./env";
import { pinned, seal, unseal } from "./mailboxes";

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
