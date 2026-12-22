import { supportList, supportNew } from "@/lib/server/support";
import { handle, preflight } from "@/lib/server/http";

export const GET = handle(supportList);
export const POST = handle(supportNew);
export const OPTIONS = preflight;
