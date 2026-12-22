import { pushUnsubscribe } from "@/lib/server/push";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(pushUnsubscribe);
export const OPTIONS = preflight;
