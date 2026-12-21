import { mailboxConnect } from "@/lib/server/mailboxes";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(mailboxConnect);
export const OPTIONS = preflight;
