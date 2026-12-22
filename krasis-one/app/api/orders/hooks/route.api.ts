import { orderHooks } from "@/lib/server/orders";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(orderHooks);
export const OPTIONS = preflight;
