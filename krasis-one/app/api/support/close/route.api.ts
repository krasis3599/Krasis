import { supportClose } from "@/lib/server/support";
import { handle, preflight } from "@/lib/server/http";

export const POST = handle(supportClose);
export const OPTIONS = preflight;
