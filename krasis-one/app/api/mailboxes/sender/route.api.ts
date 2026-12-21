import { mailboxSender } from "@/lib/server/mailboxes";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(mailboxSender);
export const OPTIONS = preflight;
