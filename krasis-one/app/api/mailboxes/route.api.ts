import { mailboxList } from "@/lib/server/mailboxes";
import { handle, preflight } from "@/lib/server/http";

export const GET = handle(mailboxList);
export const OPTIONS = preflight;
