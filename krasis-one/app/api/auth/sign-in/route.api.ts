import { signIn } from "@/lib/server/accounts";
import { handle, preflight } from "@/lib/server/http";

/** Username + password sign-in. Vercel only (not in the Pages export). */
export const POST = handle(signIn);
export const OPTIONS = preflight;
