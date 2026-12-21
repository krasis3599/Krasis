import { config } from "@/lib/server/handlers";
import { handle, preflight } from "@/lib/server/http";

/** Public settings (Supabase URL + anon key, what's switched on). Vercel only (not in the Pages export). */
export const GET = handle(config);
export const OPTIONS = preflight;
