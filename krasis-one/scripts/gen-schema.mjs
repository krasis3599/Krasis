// Copies the database migrations into lib/server/schema.ts so the server can set the database
// up itself when it has a Postgres URL. Run after changing anything in supabase/migrations/.
// Each migration names the table (or, with brackets, the function) that shows it has already run.
import { readFileSync, writeFileSync } from "node:fs";
const list = [
  ["0001_messaging.sql", "public.businesses"],
  ["0002_accounts.sql", "public.accounts"],
  ["0003_automations.sql", "public.automations"],
  ["0004_team.sql", "public.staff_invites"],
  ["0005_mailboxes.sql", "public.mailboxes"],
  ["0006_safeguards.sql", "public.claim_automation_run(uuid,uuid,uuid,text,integer)"],
  ["0007_orders.sql", "public.orders"],
  ["0008_private_helpers.sql", "private.is_member(uuid)"],
  ["0009_support.sql", "public.support_tickets"],
  ["0010_support_notifications.sql", "public.push_subscriptions"],
];
const out = list.map(([file, marker]) => ({ name: file, marker, sql: readFileSync(`supabase/migrations/${file}`, "utf8") }));
writeFileSync("lib/server/schema.ts", `// Generated from supabase/migrations/*.sql by scripts/gen-schema.mjs. Do not edit.\nexport const MIGRATIONS: { name: string; marker: string; sql: string }[] = ${JSON.stringify(out, null, 1)};\n`);
console.log("wrote lib/server/schema.ts");
