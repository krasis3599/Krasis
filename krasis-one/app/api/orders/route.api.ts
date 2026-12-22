import { orderList } from "@/lib/server/orders";
import { handle, preflight } from "@/lib/server/http";

export const GET = handle(orderList);
export const OPTIONS = preflight;
