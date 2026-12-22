import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { normalizeEmail, normalizePhone, parseAddress, safeLine } from "./phone";
import { parseWebhook, safeEqual, verifyMetaSignature } from "./whatsapp";
import { stripQuoted, textToHtml } from "./email";
import { resetEnv } from "./env";
import { config, me, send, whatsappEvent, whatsappVerify, emailEvent } from "./handlers";
import { handle } from "./http";
import { pushHostAllowed } from "./push";

const SECRET = "test-app-secret-0123456789";
const sign = (raw: string) => "sha256=" + createHmac("sha256", SECRET).update(raw).digest("hex");

beforeEach(() => {
  process.env.WHATSAPP_APP_SECRET = SECRET;
  process.env.WHATSAPP_VERIFY_TOKEN = "verify-token-abcdefghijkl";
  process.env.WHATSAPP_TOKEN = "EAAtesttokenvalue0000000000";
  process.env.RESEND_API_KEY = "re_test_123456";
  process.env.RESEND_WEBHOOK_SECRET = "whsec_dGVzdHNlY3JldHRlc3RzZWNyZXQ=";
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_ANON_KEY;
  for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY", "SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "POSTGRES_URL", "POSTGRES_URL_NON_POOLING"]) delete process.env[k];
  resetEnv();
});
afterEach(() => resetEnv());

describe("input cleaning", () => {
  it("normalises phone numbers to WhatsApp's digits-only form", () => {
    expect(normalizePhone("98765 43210")).toBe("919876543210");
    expect(normalizePhone("+91 98765-43210")).toBe("919876543210");
    expect(normalizePhone("098765 43210")).toBe("919876543210");
    expect(normalizePhone("+44 7700 900123")).toBe("447700900123");
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("98765abc10")).toBeNull();
    expect(normalizePhone("'; drop table contacts;--")).toBeNull();
  });
  it("accepts real emails and refuses tricks", () => {
    expect(normalizeEmail(" Meera@Example.com ")).toBe("meera@example.com");
    expect(normalizeEmail("a@b")).toBeNull();
    expect(normalizeEmail("x@example.com\r\nBcc: victim@example.com")).toBeNull();
    expect(normalizeEmail("<script>@x.com")).toBeNull();
    expect(parseAddress('"Meera Nair" <meera@example.com>')).toEqual({ name: "Meera Nair", email: "meera@example.com" });
  });
  it("can't break out of a header line", () => {
    expect(safeLine("Hello\r\nBcc: someone@evil.com", 200)).toBe("Hello Bcc: someone@evil.com");
  });
  it("escapes everything in email HTML", () => {
    const html = textToHtml(`<img src=x onerror=alert(1)>\n"quoted" & 'single'`);
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;<br>&quot;quoted&quot; &amp; &#39;single&#39;");
  });
  it("drops the quoted thread from email replies", () => {
    expect(stripQuoted("Yes, Saturday works.\n\nOn Mon, 21 Dec 2026 at 10:00, Ember & Oak <x@y.com> wrote:\n> Can you come Saturday?")).toBe("Yes, Saturday works.");
  });
});

describe("WhatsApp webhooks", () => {
  const body = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: {
              metadata: { phone_number_id: "123456789012345" },
              contacts: [{ wa_id: "919876543210", profile: { name: "Meera" } }],
              messages: [{ from: "919876543210", id: "wamid.ABC", timestamp: "1766300000", type: "text", text: { body: "Table for 4 tonight?" } }, { from: "bad", id: "x", timestamp: "1", type: "text" }],
              statuses: [{ id: "wamid.OUT", status: "read" }, { id: "wamid.X", status: "weird" }],
            },
          },
        ],
      },
    ],
  });

  it("checks Meta's signature in constant time", () => {
    expect(verifyMetaSignature(body, sign(body), SECRET)).toBe(true);
    expect(verifyMetaSignature(body + " ", sign(body), SECRET)).toBe(false);
    expect(verifyMetaSignature(body, sign(body).replace(/.$/, "0"), SECRET)).toBe(sign(body).endsWith("0"));
    expect(verifyMetaSignature(body, null, SECRET)).toBe(false);
    expect(verifyMetaSignature(body, "sha1=abc", SECRET)).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });

  it("reads messages and statuses and skips malformed ones", () => {
    const r = parseWebhook(JSON.parse(body));
    expect(r.inbound).toEqual([{ phoneNumberId: "123456789012345", from: "919876543210", name: "Meera", id: "wamid.ABC", at: new Date(1766300000 * 1000), text: "Table for 4 tonight?" }]);
    expect(r.statuses).toEqual([{ phoneNumberId: "123456789012345", id: "wamid.OUT", status: "read", error: null }]);
    expect(parseWebhook({ object: "page" })).toEqual({ inbound: [], statuses: [] });
  });

  it("rejects unsigned or wrongly signed events before touching the database", async () => {
    const post = (sig?: string) => new Request("https://x/api/webhooks/whatsapp", { method: "POST", body, headers: sig ? { "x-hub-signature-256": sig } : {} });
    expect((await handle(whatsappEvent)(post())).status).toBe(401);
    expect((await handle(whatsappEvent)(post("sha256=" + "0".repeat(64)))).status).toBe(401);
    // Correctly signed gets past the check (and then needs the database, which isn't set up here).
    expect((await handle(whatsappEvent)(post(sign(body)))).status).toBe(503);
  });

  it("answers Meta's verification only with the right token", async () => {
    const get = (token: string, challenge = "1158201444") => handle(whatsappVerify)(new Request(`https://x/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=${token}&hub.challenge=${challenge}`));
    const ok = await get("verify-token-abcdefghijkl");
    expect(ok.status).toBe(200);
    expect(await ok.text()).toBe("1158201444");
    expect((await get("wrong-token-abcdefghijkl")).status).toBe(403);
    expect((await get("verify-token-abcdefghijkl", "<script>")).status).toBe(403);
  });

  it("refuses oversized bodies", async () => {
    const big = "x".repeat(1_000_001);
    const r = await handle(whatsappEvent)(new Request("https://x", { method: "POST", body: big, headers: { "x-hub-signature-256": sign(big) } }));
    expect(r.status).toBe(413);
  });
});

describe("email webhooks", () => {
  it("rejects unsigned and forged events", async () => {
    const body = JSON.stringify({ type: "email.received", data: { email_id: "e1" } });
    const plain = await handle(emailEvent)(new Request("https://x", { method: "POST", body }));
    expect(plain.status).toBe(401);
    const forged = await handle(emailEvent)(new Request("https://x", { method: "POST", body, headers: { "svix-id": "msg_1", "svix-timestamp": String(Math.floor(Date.now() / 1000)), "svix-signature": "v1,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=" } }));
    expect(forged.status).toBe(401);
  });
});

describe("app API", () => {
  it("needs a signed-in user", async () => {
    const r = await handle(me)(new Request("https://x/api/me"));
    expect(r.status).toBe(401);
    expect(await r.json()).toMatchObject({ error: "signed_out" });
    const r2 = await handle(send)(new Request("https://x", { method: "POST", headers: { authorization: "Bearer not a token" }, body: "{}" }));
    expect(r2.status).toBe(401);
  });

  it("never leaks internals in errors and sends security headers", async () => {
    const r = await handle(async () => {
      throw new Error("connection string postgres://user:secret@host");
    })(new Request("https://x"));
    expect(r.status).toBe(500);
    const text = await r.text();
    expect(text).not.toContain("secret");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("only allows the app's own origins", async () => {
    const ok = await handle(me)(new Request("https://x/api/me", { headers: { origin: "http://localhost:3000" } }));
    expect(ok.headers.get("access-control-allow-origin")).toBe("http://localhost:3000");
    const evil = await handle(me)(new Request("https://x/api/me", { headers: { origin: "https://evil.example" } }));
    expect(evil.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("public config shares only public values", async () => {
    const off = await (await handle(config)(new Request("https://x/api/config"))).json();
    expect(off).toMatchObject({ live: false, supabaseUrl: null, supabaseAnonKey: null });
    process.env.SUPABASE_URL = "https://abc.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-secret-value-0000";
    process.env.SUPABASE_ANON_KEY = "public-anon-key-value-00000000";
    resetEnv();
    const res = await handle(config)(new Request("https://x/api/config"));
    const raw = await res.text();
    expect(JSON.parse(raw)).toMatchObject({ live: true, supabaseUrl: "https://abc.supabase.co", supabaseAnonKey: "public-anon-key-value-00000000" });
    for (const secret of ["service-role-secret-value", "re_test_123456", "EAAtesttoken", SECRET, "whsec_", "verify-token"]) expect(raw).not.toContain(secret);
  });
});

describe("setup helpers", () => {
  it("accepts the names the Vercel integrations create, and falls back to Resend's test sender", async () => {
    const from = process.env.EMAIL_FROM;
    delete process.env.EMAIL_FROM;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abc.supabase.co";
    process.env.SUPABASE_SECRET_KEY = "service-role-secret-value-0000";
    process.env.SUPABASE_PUBLISHABLE_KEY = "public-anon-key-value-00000000";
    resetEnv();
    const raw = await (await handle(config)(new Request("https://x/api/config"))).text();
    expect(JSON.parse(raw)).toMatchObject({ live: true, supabaseUrl: "https://abc.supabase.co", server: { email: true, emailTestMode: true } });
    expect(raw).not.toContain("service-role-secret-value");
    if (from) process.env.EMAIL_FROM = from;
  });

  it("reads a sender written as Name <address>", async () => {
    const from = process.env.EMAIL_FROM;
    process.env.EMAIL_FROM = "Krasis One <hello@mail.krasis.in>";
    resetEnv();
    const { env } = await import("./env");
    expect(env().EMAIL_FROM).toBe("hello@mail.krasis.in");
    if (from) process.env.EMAIL_FROM = from;
    else delete process.env.EMAIL_FROM;
    resetEnv();
  });

  it("embedded schema matches the migration file", async () => {
    const { readFileSync } = await import("node:fs");
    const { MIGRATIONS } = await import("./schema");
    expect(MIGRATIONS.map((m) => m.name)).toEqual(["0001_messaging.sql", "0002_accounts.sql", "0003_automations.sql", "0004_team.sql", "0005_mailboxes.sql", "0006_safeguards.sql", "0007_orders.sql", "0008_private_helpers.sql", "0009_support.sql", "0010_support_notifications.sql"]);
    for (const m of MIGRATIONS) expect(m.sql).toBe(readFileSync(`supabase/migrations/${m.name}`, "utf8"));
  });
});

describe("push addresses", () => {
  it("only accepts the browsers' own push services", () => {
    expect(pushHostAllowed("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(pushHostAllowed("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(true);
    expect(pushHostAllowed("https://web.push.apple.com/QGx")).toBe(true);
    expect(pushHostAllowed("https://wns2-db5p.notify.windows.com/w/?token=x")).toBe(true);
    expect(pushHostAllowed("http://fcm.googleapis.com/x")).toBe(false);
    expect(pushHostAllowed("https://fcm.googleapis.com:8443/x")).toBe(false);
    expect(pushHostAllowed("https://evil.example.com/fcm.googleapis.com")).toBe(false);
    expect(pushHostAllowed("https://fcm.googleapis.com.evil.com/x")).toBe(false);
    expect(pushHostAllowed("https://169.254.169.254/latest")).toBe(false);
    expect(pushHostAllowed("not a url")).toBe(false);
  });
});

describe("mailbox provider from MX records", () => {
  it("follows the domain's mail records, not the button picked", async () => {
    const { providerFromMx } = await import("./mailboxes");
    expect(providerFromMx(["smtp.secureserver.net.", "mailstore1.secureserver.net"])).toBe("godaddy");
    expect(providerFromMx(["mx1.titan.email", "mx2.titan.email"])).toBe("titan");
    expect(providerFromMx(["mx.zoho.in"])).toBe("zoho");
    expect(providerFromMx(["krasis-in.mail.protection.outlook.com"])).toBe("microsoft");
    expect(providerFromMx(["aspmx.l.google.com"])).toBe("google");
    expect(providerFromMx(["mail.example.com"])).toBe(null);
  });
});
