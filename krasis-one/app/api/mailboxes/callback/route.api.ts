import { mailboxCallback } from "@/lib/server/mailboxes";
import { handle, preflight } from "@/lib/server/http";

export const GET = handle(mailboxCallback);
export const OPTIONS = preflight;
