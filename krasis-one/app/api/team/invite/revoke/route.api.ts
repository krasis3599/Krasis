import { teamRevoke } from "@/lib/server/team";
import { handle, preflight } from "@/lib/server/http";

/** Cancel an unused invite (owner). Vercel only (not in the Pages export). */
export const POST = handle(teamRevoke);
export const OPTIONS = preflight;
