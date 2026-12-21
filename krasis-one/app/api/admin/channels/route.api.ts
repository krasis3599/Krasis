import { adminChannel } from "@/lib/server/admin";
import { handle, preflight } from "@/lib/server/http";

/** Krasis connects a brand's WhatsApp number or email. Vercel only. */
export const POST = handle(adminChannel);
export const OPTIONS = preflight;
