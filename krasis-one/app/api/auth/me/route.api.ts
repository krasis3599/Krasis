import { whoAmI } from "@/lib/server/accounts";
import { handle, preflight } from "@/lib/server/http";

/** The signed-in account and its brand. Vercel only (not in the Pages export). */
export const GET = handle(whoAmI);
export const OPTIONS = preflight;
