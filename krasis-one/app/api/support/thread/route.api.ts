import { supportThread } from "@/lib/server/support";
import { handle, preflight } from "@/lib/server/http";

export const GET = handle(supportThread);
export const OPTIONS = preflight;
