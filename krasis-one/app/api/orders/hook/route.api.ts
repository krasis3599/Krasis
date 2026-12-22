import { orderHook } from "@/lib/server/orders";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(orderHook);
export const OPTIONS = preflight;
