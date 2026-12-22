import { pushSubscribe } from "@/lib/server/push";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(pushSubscribe);
export const OPTIONS = preflight;
