import { deleteAutomation } from "@/lib/server/automations";
import { handle, preflight } from "@/lib/server/http";

/** Delete an automation (owner). Vercel only (not in the Pages export). */
export const POST = handle(deleteAutomation);
export const OPTIONS = preflight;
