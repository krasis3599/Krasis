import { adminOverview } from "@/lib/server/admin";
import { handle, preflight } from "@/lib/server/http";

/** Accounts, brands, locks and the audit log. Vercel only (not in the Pages export). */
export const GET = handle(adminOverview);
export const OPTIONS = preflight;
