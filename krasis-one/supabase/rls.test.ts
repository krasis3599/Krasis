import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

/**
 * Runs the real migration in an in-process Postgres with Supabase's auth pieces stubbed,
 * then checks the row-level security from the point of view of each role.
 */
const A_USER = "00000000-0000-0000-0000-0000000000a1";
const B_USER = "00000000-0000-0000-0000-0000000000b1";
let db: PGlite;
let bizA: string;
let bizB: string;

async function as<T>(role: "anon" | "authenticated", sub: string | null, sql: string): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    if (sub) await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [sub]);
    return (await tx.query<T>(sql)).rows;
  });
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    grant usage on schema public to anon, authenticated, service_role;
  `);
  await db.exec(readFileSync(new URL("./migrations/0001_messaging.sql", import.meta.url), "utf8"));
  await db.exec(`insert into auth.users values ('${A_USER}'), ('${B_USER}')`);
  bizA = (await db.query<{ id: string }>(`insert into public.businesses (name) values ('Ember & Oak') returning id`)).rows[0]!.id;
  bizB = (await db.query<{ id: string }>(`insert into public.businesses (name) values ('Other Cafe') returning id`)).rows[0]!.id;
  await db.exec(`
    insert into public.members (business_id, user_id) values ('${bizA}', '${A_USER}'), ('${bizB}', '${B_USER}');
    insert into public.contacts (business_id, name, email) values ('${bizA}', 'Meera', 'meera@example.com'), ('${bizB}', 'Ravi', 'ravi@example.com');
  `);
});

describe("row-level security", () => {
  it("a member sees only their own business and its customers", async () => {
    const biz = await as<{ name: string }>("authenticated", A_USER, "select name from public.businesses");
    expect(biz.map((b) => b.name)).toEqual(["Ember & Oak"]);
    const contacts = await as<{ name: string }>("authenticated", A_USER, "select name from public.contacts");
    expect(contacts.map((c) => c.name)).toEqual(["Meera"]);
  });

  it("the other business can't see them either way", async () => {
    const contacts = await as<{ name: string }>("authenticated", B_USER, "select name from public.contacts");
    expect(contacts.map((c) => c.name)).toEqual(["Ravi"]);
    const team = await as<{ user_id: string }>("authenticated", B_USER, "select user_id from public.members");
    expect(team.map((m) => m.user_id)).toEqual([B_USER]);
  });

  it("signed-in users cannot write directly — even to their own business", async () => {
    await expect(as("authenticated", A_USER, `insert into public.contacts (business_id, email) values ('${bizA}', 'x@example.com')`)).rejects.toThrow(/permission denied/);
    await expect(as("authenticated", A_USER, `update public.businesses set name = 'Hacked'`)).rejects.toThrow(/permission denied/);
    await expect(as("authenticated", A_USER, `delete from public.contacts`)).rejects.toThrow(/permission denied/);
    await expect(as("authenticated", A_USER, `insert into public.members (business_id, user_id) values ('${bizB}', '${A_USER}')`)).rejects.toThrow(/permission denied/);
  });

  it("anonymous visitors get nothing", async () => {
    await expect(as("anon", null, "select * from public.contacts")).rejects.toThrow(/permission denied/);
    await expect(as("anon", null, "select * from public.businesses")).rejects.toThrow(/permission denied/);
  });

  it("users can't read or bump the rate-limit table or function", async () => {
    await expect(as("authenticated", A_USER, "select * from public.rate_limits")).rejects.toThrow(/permission denied/);
    await expect(as("authenticated", A_USER, "select public.hit_rate_limit('k', 1, 60)")).rejects.toThrow(/permission denied/);
  });

  it("rate limit allows up to the limit, then refuses", async () => {
    const hit = async () => (await db.query<{ ok: boolean }>("select public.hit_rate_limit('send:u1', 3, 60) as ok")).rows[0]!.ok;
    expect([await hit(), await hit(), await hit(), await hit()]).toEqual([true, true, true, false]);
  });

  it("rejects malformed data at the database level", async () => {
    await expect(db.exec(`insert into public.contacts (business_id, email) values ('${bizA}', 'not-an-email')`)).rejects.toThrow();
    await expect(db.exec(`insert into public.contacts (business_id, phone) values ('${bizA}', '+91 98765')`)).rejects.toThrow();
    await expect(db.exec(`insert into public.channels (business_id, kind, whatsapp_phone_number_id) values ('${bizA}', 'whatsapp', '12; drop table x')`)).rejects.toThrow();
  });

  it("the same provider message can't be stored twice (webhook retries)", async () => {
    const conv = (await db.query<{ id: string }>(`insert into public.conversations (business_id, contact_id, channel) select '${bizA}', id, 'whatsapp' from public.contacts where name = 'Meera' returning id`)).rows[0]!.id;
    const ins = `insert into public.messages (business_id, conversation_id, channel, direction, body, provider_id, status) values ('${bizA}', '${conv}', 'whatsapp', 'in', 'hi', 'wamid.1', 'received')`;
    await db.exec(ins);
    await expect(db.exec(ins)).rejects.toThrow(/duplicate/);
  });
});
