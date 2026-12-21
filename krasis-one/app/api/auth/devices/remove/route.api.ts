import { removeMyDevice } from "@/lib/server/accounts";
import { handle, preflight } from "@/lib/server/http";

/** Sign out one of your devices. Vercel only (not in the Pages export). */
export const POST = handle(removeMyDevice);
export const OPTIONS = preflight;
