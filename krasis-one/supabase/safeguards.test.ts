import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

/**
 * Runs migrations 0001–0006 in an in-process Postgres with Supabase's auth pieces stubbed,
 * and checks the safeguards added in 0006.
 */
const OWNER = "00000000-0000-0000-0000-0000000000a1";
const STAFF = "00000000-0000-0000-0000-0000000000a2";
let db: PGlite;
let biz: string;
let auto: string;
let contact: string;

const mig = (f: string) => readFileSync(new URL(`./migrations/${f}`, import.meta.url), "utf8");

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create table auth.sessions (id uuid primary key, user_id uuid, created_at timestamptz default now(), updated_at timestamptz, refreshed_at timestamp, not_after timestamptz, user_agent text);
    create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid, status text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
    grant usage on schema public to anon, authenticated, service_role;
  `);
  for (const f of ["0001_messaging.sql", "0002_accounts.sql", "0003_automations.sql", "0004_team.sql", "0005_mailboxes.sql", "0006_safeguards.sql"]) await db.exec(mig(f));
  await db.exec(`insert into auth.users values ('${OWNER}'), ('${STAFF}')`);
  biz = (await db.query<{ id: string }>(`insert into public.businesses (name) values ('Brand') returning id`)).rows[0]!.id;
  await db.exec(`
    insert into public.accounts (user_id, username, business_id, status, must_change_password, note) values ('${OWNER}', 'owner1', '${biz}', 'active', false, 'private note'), ('${STAFF}', 'staff1', '${biz}', 'active', false, null);
    insert into public.members (business_id, user_id, role) values ('${biz}', '${OWNER}', 'owner'), ('${biz}', '${STAFF}', 'staff');
    insert into public.legal_acceptances (user_id, doc, version) select u, d, '2026-12-21' from (values ('${OWNER}'::uuid), ('${STAFF}'::uuid)) x(u), (values ('terms'), ('privacy')) y(d);
  `);
  contact = (await db.query<{ id: string }>(`insert into public.contacts (business_id, email) values ('${biz}', 'c@example.com') returning id`)).rows[0]!.id;
  auto = (await db.query<{ id: string }>(`insert into public.automations (business_id, name, trigger, channel, body, active, cooldown_days) values ('${biz}', 'Hi', 'new_contact', 'email', 'Hello', true, 30) returning id`)).rows[0]!.id;
});

describe("automation runs", () => {
  it("records once per cool-down, however many times it's asked", async () => {
    const first = await db.query<{ id: string | null }>(`select public.claim_automation_run('${auto}', '${biz}', '${contact}', 'sent', 30) as id`);
    const second = await db.query<{ id: string | null }>(`select public.claim_automation_run('${auto}', '${biz}', '${contact}', 'sent', 30) as id`);
    expect(first.rows[0]!.id).toBeTruthy();
    expect(second.rows[0]!.id).toBeNull();
    const n = await db.query<{ n: number }>(`select count(*)::int as n from public.automation_runs where automation_id = '${auto}'`);
    expect(n.rows[0]!.n).toBe(1);
  });

  it("browsers can't call it", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query(`select public.claim_automation_run('${auto}', '${biz}', '${contact}', 'sent', 30)`);
      }),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("owner device limit", () => {
  it("only an owner's 9 newest sessions are allowed; staff have no limit", async () => {
    for (let i = 0; i < 10; i++) {
      await db.query(`insert into auth.sessions (id, user_id, created_at) values (gen_random_uuid(), $1, now() - make_interval(mins => $2))`, [OWNER, 100 - i]);
      await db.query(`insert into auth.sessions (id, user_id, created_at) values (gen_random_uuid(), $1, now() - make_interval(mins => $2))`, [STAFF, 100 - i]);
    }
    const owner = await db.query<{ ok: boolean }>(`select public.session_allowed(user_id, id) as ok from auth.sessions where user_id = '${OWNER}' order by created_at`);
    expect(owner.rows.map((r) => r.ok)).toEqual([false, true, true, true, true, true, true, true, true, true]);
    const staff = await db.query<{ ok: boolean }>(`select public.session_allowed(user_id, id) as ok from auth.sessions where user_id = '${STAFF}'`);
    expect(staff.rows.every((r) => r.ok)).toBe(true);
  });

  it("an owner's oldest (tenth) session reads nothing", async () => {
    const rows = await db.query<{ id: string; created_at: string }>(`select id from auth.sessions where user_id = '${OWNER}' order by created_at`);
    const read = async (sid: string) =>
      db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [OWNER, JSON.stringify({ sub: OWNER, session_id: sid, aal: "aal1" })]);
        return (await tx.query<{ name: string }>("select name from public.businesses")).rows;
      });
    expect(await read(rows.rows[0]!.id)).toEqual([]);
    expect((await read(rows.rows[9]!.id)).map((b) => b.name)).toEqual(["Brand"]);
  });
});

describe("accounts", () => {
  it("an account holder can't read Krasis's private note", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER]);
        await tx.query("select note from public.accounts");
      }),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("sign-in backstop", () => {
  it("locks a username only after 50 wrong tries in a day", async () => {
    let last: string | null = null;
    for (let i = 1; i <= 50; i++) {
      last = (await db.query<{ l: string | null }>(`select public.note_sign_in_failure_backstop('someone') as l`)).rows[0]!.l;
      if (i < 50) expect(last).toBeNull();
    }
    expect(last).not.toBeNull();
  });
});
