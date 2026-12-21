import { teamJoin } from "@/lib/server/team";
import { handle, preflight } from "@/lib/server/http";

/** A staff member joins with an invite code. Vercel only (not in the Pages export). */
export const POST = handle(teamJoin);
export const OPTIONS = preflight;
