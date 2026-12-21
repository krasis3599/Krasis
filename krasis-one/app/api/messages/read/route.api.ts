import { markRead } from "@/lib/server/handlers";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(markRead);
export const OPTIONS = preflight;
