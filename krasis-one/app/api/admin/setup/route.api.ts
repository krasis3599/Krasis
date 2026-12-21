import { adminSetup } from "@/lib/server/admin";
import { handle, preflight } from "@/lib/server/http";

/** Create the first admin (once). Vercel only (not in the Pages export). */
export const POST = handle(adminSetup);
export const OPTIONS = preflight;
