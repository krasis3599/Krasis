import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

/**
 * Runs every migration (0001–0008) in an in-process Postgres with Supabase's auth pieces stubbed,
 * and checks 0008: the permission helpers left the API's schema, the read policies still work
 * exactly as before for owner, staff and outsiders, and every foreign key has an index.
 */
const OWNER = "00000000-0000-0000-0000-0000000000c1";
const STAFF = "00000000-0000-0000-0000-0000000000c2";
const OUTSIDER = "00000000-0000-0000-0000-0000000000c3";
const OWNER_SESSION = "00000000-0000-0000-0000-00000000c1c1";
const STAFF_SESSION = "00000000-0000-0000-0000-00000000c2c2";
const OUTSIDER_SESSION = "00000000-0000-0000-0000-00000000c3c3";
let db: PGlite;
let biz: string;

const dir = new URL("./migrations/", import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

async function as<T>(role: "anon" | "authenticated", sub: string | null, session: string | null, sql: string): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    if (sub) {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [
        sub,
        JSON.stringify({ sub, session_id: session, aal: "aal1" }),
      ]);
    }
    return (await tx.query<T>(sql)).rows;
  });
}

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
  for (const f of files) await db.exec(readFileSync(new URL(f, dir), "utf8"));
  await db.exec(`insert into auth.users values ('${OWNER}'), ('${STAFF}'), ('${OUTSIDER}')`);
  biz = (await db.query<{ id: string }>(`insert into public.businesses (name) values ('Brand') returning id`)).rows[0]!.id;
  const other = (await db.query<{ id: string }>(`insert into public.businesses (name) values ('Other') returning id`)).rows[0]!.id;
  await db.exec(`
    insert into public.accounts (user_id, username, business_id, status, must_change_password) values
      ('${OWNER}', 'owner1', '${biz}', 'active', false), ('${STAFF}', 'staff1', '${biz}', 'active', false), ('${OUTSIDER}', 'other1', '${other}', 'active', false);
    insert into public.members (business_id, user_id, role, access) values
      ('${biz}', '${OWNER}', 'owner', '{}'), ('${biz}', '${STAFF}', 'staff', '{"inbox": "view"}'), ('${other}', '${OUTSIDER}', 'owner', '{}');
    insert into public.legal_acceptances (user_id, doc, version)
      select u, v.doc, v.version from (values ('${OWNER}'::uuid), ('${STAFF}'::uuid), ('${OUTSIDER}'::uuid)) x(u), public.legal_versions v;
    insert into auth.sessions (id, user_id) values ('${OWNER_SESSION}', '${OWNER}'), ('${STAFF_SESSION}', '${STAFF}'), ('${OUTSIDER_SESSION}', '${OUTSIDER}');
    insert into public.contacts (business_id, email) values ('${biz}', 'c@example.com');
    insert into public.orders (business_id, source, channel, external_id, amount_paise) values ('${biz}', 'manual', 'Counter', 'A1', 50000);
    insert into public.audit_log (business_id, user_id, action) values ('${biz}', '${OWNER}', 'test');
  `);
});

describe("permission helpers", () => {
  it("are no longer in the public schema the API serves", async () => {
    const r = await db.query<{ pub: number; priv: number }>(`
      select count(*) filter (where n.nspname = 'public')::int as pub, count(*) filter (where n.nspname = 'private')::int as priv
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where p.proname in ('is_member', 'is_owner', 'can_see')`);
    expect(r.rows[0]).toEqual({ pub: 0, priv: 3 });
  });

  it("can't be reached by anonymous visitors at all", async () => {
    await expect(as("anon", null, null, `select private.is_member('${biz}')`)).rejects.toThrow(/permission denied/);
  });

  it("still let the owner read the brand, the team, customers, orders and the audit log", async () => {
    const n = await as<Record<string, number>>("authenticated", OWNER, OWNER_SESSION, `
      select (select count(*) from public.businesses)::int as biz, (select count(*) from public.members)::int as team,
             (select count(*) from public.contacts)::int as contacts, (select count(*) from public.orders)::int as orders,
             (select count(*) from public.audit_log)::int as audit`);
    expect(n[0]).toEqual({ biz: 1, team: 2, contacts: 1, orders: 1, audit: 1 });
  });

  it("still give staff only their own row and the areas they were given", async () => {
    const n = await as<Record<string, number>>("authenticated", STAFF, STAFF_SESSION, `
      select (select count(*) from public.businesses)::int as biz, (select count(*) from public.members)::int as team,
             (select count(*) from public.contacts)::int as contacts, (select count(*) from public.orders)::int as orders,
             (select count(*) from public.audit_log)::int as audit`);
    expect(n[0]).toEqual({ biz: 1, team: 1, contacts: 1, orders: 0, audit: 0 });
  });

  it("still show another brand's owner nothing of this brand", async () => {
    const n = await as<Record<string, number>>("authenticated", OUTSIDER, OUTSIDER_SESSION, `
      select (select count(*) from public.businesses where id = '${biz}')::int as biz, (select count(*) from public.contacts)::int as contacts,
             (select count(*) from public.orders)::int as orders`);
    expect(n[0]).toEqual({ biz: 0, contacts: 0, orders: 0 });
  });

  it("still shut out a session that no longer exists", async () => {
    const n = await as<{ biz: number }>("authenticated", OWNER, "00000000-0000-0000-0000-00000000dead", `select count(*)::int as biz from public.businesses`);
    expect(n[0]!.biz).toBe(0);
  });
});

describe("indexes", () => {
  it("every foreign key in public has an index that starts with its columns", async () => {
    const r = await db.query<{ conname: string }>(`
      select c.conname
        from pg_constraint c
       where c.contype = 'f' and c.connamespace = 'public'::regnamespace
         and not exists (
           select 1 from pg_index i
            where i.indrelid = c.conrelid
              and (select array_agg(k order by o) from unnest(i.indkey::int2[]) with ordinality u(k, o) where o <= array_length(c.conkey, 1)) = c.conkey
         )`);
    expect(r.rows.map((x) => x.conname)).toEqual([]);
  });
});
