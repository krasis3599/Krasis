import { teamList } from "@/lib/server/team";
import { handle, preflight } from "@/lib/server/http";

/** The brand's staff and invites (owner). Vercel only (not in the Pages export). */
export const GET = handle(teamList);
export const OPTIONS = preflight;
