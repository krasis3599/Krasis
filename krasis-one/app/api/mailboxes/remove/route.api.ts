import { mailboxRemove } from "@/lib/server/mailboxes";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(mailboxRemove);
export const OPTIONS = preflight;
