import { createMyBusiness, me } from "@/lib/server/handlers";
import { handle, preflight } from "@/lib/server/http";

/** The signed-in user, their businesses and what the server has switched on. Vercel only (not in the Pages export). */
export const GET = handle(me);
export const POST = handle(createMyBusiness);
export const OPTIONS = preflight;
