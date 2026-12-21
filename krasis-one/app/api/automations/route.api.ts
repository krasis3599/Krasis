import { saveAutomation } from "@/lib/server/automations";
import { handle, preflight } from "@/lib/server/http";

/** Create or change an automation (owner). Vercel only (not in the Pages export). */
export const POST = handle(saveAutomation);
export const OPTIONS = preflight;
