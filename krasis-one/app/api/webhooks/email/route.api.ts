import { emailEvent } from "@/lib/server/handlers";
import { handle } from "@/lib/server/http";

/** Resend calls this for received emails and delivery updates. */
export const maxDuration = 30;
export const POST = handle(emailEvent);
