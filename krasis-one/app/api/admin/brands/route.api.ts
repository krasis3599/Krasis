import { adminBrand } from "@/lib/server/admin";
import { handle, preflight } from "@/lib/server/http";

/** Add or edit a brand. Vercel only (not in the Pages export). */
export const POST = handle(adminBrand);
export const OPTIONS = preflight;
