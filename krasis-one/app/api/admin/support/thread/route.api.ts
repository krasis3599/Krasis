import { adminSupportThread } from "@/lib/server/support";
import { handle, preflight } from "@/lib/server/http";

export const GET = handle(adminSupportThread);
export const OPTIONS = preflight;
