import { adminState } from "@/lib/server/admin";
import { handle, preflight } from "@/lib/server/http";

/** Whether the first admin still needs creating. Vercel only (not in the Pages export). */
export const GET = handle(adminState);
export const OPTIONS = preflight;
