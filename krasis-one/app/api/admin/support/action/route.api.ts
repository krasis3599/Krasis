import { adminSupportAction } from "@/lib/server/support";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(adminSupportAction);
export const OPTIONS = preflight;
