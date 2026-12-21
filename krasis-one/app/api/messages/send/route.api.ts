import { send } from "@/lib/server/handlers";
import { handle, preflight } from "@/lib/server/http";

/** Send one email or WhatsApp message to one customer. */
export const maxDuration = 30;
export const POST = handle(send);
export const OPTIONS = preflight;
