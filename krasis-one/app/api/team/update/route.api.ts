import { teamUpdate } from "@/lib/server/team";
import { handle, preflight } from "@/lib/server/http";

/** Change a staff member's access, pause or remove them (owner). Vercel only (not in the Pages export). */
export const POST = handle(teamUpdate);
export const OPTIONS = preflight;
