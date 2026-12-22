import { orderUpdate } from "@/lib/server/orders";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(orderUpdate);
export const OPTIONS = preflight;
