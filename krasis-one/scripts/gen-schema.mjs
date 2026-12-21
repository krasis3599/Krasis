// Copies the database migration into lib/server/schema.ts so the server can create the
// tables itself on first start. Run after changing supabase/migrations/0001_messaging.sql.
import { readFileSync, writeFileSync } from "node:fs";
const sql = readFileSync("supabase/migrations/0001_messaging.sql", "utf8");
writeFileSync("lib/server/schema.ts", `// Generated from supabase/migrations/0001_messaging.sql by scripts/gen-schema.mjs. Do not edit.\nexport const SCHEMA_SQL = ${JSON.stringify(sql)};\n`);
console.log("wrote lib/server/schema.ts");
