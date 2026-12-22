import { supportReply } from "@/lib/server/support";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(supportReply);
export const OPTIONS = preflight;
