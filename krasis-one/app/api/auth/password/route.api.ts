import { changePassword } from "@/lib/server/accounts";
import { handle, preflight } from "@/lib/server/http";

/** Set or change your password. Vercel only (not in the Pages export). */
export const POST = handle(changePassword);
export const OPTIONS = preflight;
