import { mailboxImap } from "@/lib/server/mailboxes";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(mailboxImap);
export const OPTIONS = preflight;
