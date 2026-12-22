import "server-only";
import postgres from "postgres";
import { env } from "./env";
import { MIGRATIONS } from "./schema";

/**
 * Creates the tables, security rules and functions on a fresh Supabase database, so the
 * owner never has to paste SQL. Runs at most once per server instance, takes no input,
 * only ever runs the fixed migrations in this repo, and skips each one whose table already exists.
 * A Postgres advisory lock stops two instances doing it at the same time.
 */
let done: Promise<boolean> | null = null;

export function ensureSchema(): Promise<boolean> {
  done ??= run().catch((e) => {
    console.error("schema setup failed:", e instanceof Error ? e.name : "unknown", (e as { code?: string })?.code ?? "");
    done = null; // try again on a later request
    return false;
  });
  return done;
}

async function run(): Promise<boolean> {
  const url = env().POSTGRES_URL_NON_POOLING ?? env().POSTGRES_URL;
  if (!url) return false; // set up by hand (docs/SERVER.md); nothing to do
  // Integration URLs carry extra query flags (sslmode, supa=…) that Postgres would reject as
  // settings, so drop them and set TLS here. TLS is always on unless the URL says sslmode=disable.
  const u = new URL(url);
  const noTls = u.searchParams.get("sslmode") === "disable";
  u.search = "";
  const sql = postgres(u.toString(), { max: 1, prepare: false, idle_timeout: 5, connect_timeout: 10, ssl: noTls ? false : "require", onnotice: () => {} });
  try {
    // A marker is a table, or a function when it has brackets: it shows its migration has run.
    const has = async (q: typeof sql, marker: string) =>
      Boolean((marker.includes("(") ? await q`select to_regprocedure(${marker}) is not null as ok` : await q`select to_regclass(${marker}) is not null as ok`)[0]?.ok);
    if (await has(sql, MIGRATIONS.at(-1)!.marker)) return true;
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(7412093)`;
      for (const m of MIGRATIONS) if (!(await has(tx as unknown as typeof sql, m.marker))) await tx.unsafe(m.sql);
    });
    console.log("schema: up to date");
    return true;
  } finally {
    await sql.end({ timeout: 2 });
  }
}
