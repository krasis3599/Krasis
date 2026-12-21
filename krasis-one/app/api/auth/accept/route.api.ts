import { acceptLegal } from "@/lib/server/accounts";
import { handle, preflight } from "@/lib/server/http";

/** Accept the terms and privacy policy. Vercel only (not in the Pages export). */
export const POST = handle(acceptLegal);
export const OPTIONS = preflight;
