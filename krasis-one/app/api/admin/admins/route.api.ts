import { adminAddAdmin } from "@/lib/server/admin";
import { handle, preflight } from "@/lib/server/http";

/** The main admin adds another Krasis admin. Vercel only (not in the Pages export). */
export const POST = handle(adminAddAdmin);
export const OPTIONS = preflight;
