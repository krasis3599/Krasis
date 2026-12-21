import { whatsappEvent, whatsappVerify } from "@/lib/server/handlers";
import { handle } from "@/lib/server/http";

/** Meta calls this: GET once to verify the subscription, POST for every message and status. */
export const GET = handle(whatsappVerify);
export const POST = handle(whatsappEvent);
