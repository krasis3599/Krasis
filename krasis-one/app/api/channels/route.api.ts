import { setChannel } from "@/lib/server/handlers";
import { handle, preflight } from "@/lib/server/http";

/** Owner connects a WhatsApp number or sets up email for their business. */
export const POST = handle(setChannel);
export const OPTIONS = preflight;
