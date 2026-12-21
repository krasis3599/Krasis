import { teamInvite } from "@/lib/server/team";
import { handle, preflight } from "@/lib/server/http";

/** Make a staff invite code (owner). Vercel only (not in the Pages export). */
export const POST = handle(teamInvite);
export const OPTIONS = preflight;
