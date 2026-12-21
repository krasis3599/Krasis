import { contactPrefs } from "@/lib/server/automations";
import { handle, preflight } from "@/lib/server/http";

/** A customer's messaging preferences. Vercel only (not in the Pages export). */
export const POST = handle(contactPrefs);
export const OPTIONS = preflight;
