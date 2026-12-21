import { mailboxSync } from "@/lib/server/mailboxes";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(mailboxSync);
export const OPTIONS = preflight;
