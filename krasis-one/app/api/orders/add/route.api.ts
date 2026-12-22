import { orderAdd } from "@/lib/server/orders";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(orderAdd);
export const OPTIONS = preflight;
