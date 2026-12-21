import { addContact } from "@/lib/server/automations";
import { handle, preflight } from "@/lib/server/http";

/** Add a customer by hand. Vercel only (not in the Pages export). */
export const POST = handle(addContact);
export const OPTIONS = preflight;
