import { adminUpdate } from "@/lib/server/admin";
import { handle, preflight } from "@/lib/server/http";

/** Activate, disable, unlock, reset, edit or delete an account. Vercel only (not in the Pages export). */
export const POST = handle(adminUpdate);
export const OPTIONS = preflight;
