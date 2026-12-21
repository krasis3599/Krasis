import { decide } from "@/lib/server/automations";
import { handle, preflight } from "@/lib/server/http";

/** Answer an ask-first approval. Vercel only (not in the Pages export). */
export const POST = handle(decide);
export const OPTIONS = preflight;
