import { myDevices } from "@/lib/server/accounts";
import { handle, preflight } from "@/lib/server/http";

/** Your signed-in devices. Vercel only (not in the Pages export). */
export const GET = handle(myDevices);
export const OPTIONS = preflight;
