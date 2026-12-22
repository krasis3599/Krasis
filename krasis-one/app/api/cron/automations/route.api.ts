import { cronAutomations } from "@/lib/server/automations";
import { handle } from "@/lib/server/http";

/** The scheduler (Vercel sends Authorization: Bearer $CRON_SECRET). Vercel only. */
export const maxDuration = 300;
export const GET = handle(cronAutomations);
