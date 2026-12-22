import { adminSupportList } from "@/lib/server/support";
import { handle, preflight } from "@/lib/server/http";

export const GET = handle(adminSupportList);
export const OPTIONS = preflight;
