import { adminRegister } from "@/lib/server/admin";
import { handle, preflight } from "@/lib/server/http";

/** Register a client account. Vercel only (not in the Pages export). */
export const POST = handle(adminRegister);
export const OPTIONS = preflight;
