import "server-only";
import { z } from "zod";

/**
 * Server configuration, read once and validated. Secrets live only in the server's
 * environment (Vercel → Settings → Environment Variables); they are never sent to the
 * browser, logged, or stored in the database.
 */
const schema = z.object({
  SUPABASE_URL: z.url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  /** The project's public (anon / publishable) key. Safe for browsers: RLS lets it read only a member's own rows. */
  SUPABASE_ANON_KEY: z.string().min(20).optional(),
  /** Exact origins allowed to call the API from a browser, comma separated. */
  ALLOWED_ORIGINS: z.string().default("https://meraki3599.github.io,http://localhost:3000,http://localhost:3311"),

  RESEND_API_KEY: z.string().startsWith("re_").optional(),
  RESEND_WEBHOOK_SECRET: z.string().startsWith("whsec_").optional(),
  /** The sending address, e.g. "hello@mail.krasis.in" on a domain verified in Resend. */
  EMAIL_FROM: z.email().optional(),
  /** Domain that receives email in Resend; each business gets its own address on it. */
  EMAIL_INBOUND_DOMAIN: z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i).optional(),

  WHATSAPP_TOKEN: z.string().min(20).optional(),
  WHATSAPP_APP_SECRET: z.string().min(16).optional(),
  WHATSAPP_VERIFY_TOKEN: z.string().min(16).optional(),
  GRAPH_API_VERSION: z.string().regex(/^v\d+\.\d+$/).default("v23.0"),
});

export type Env = z.infer<typeof schema>;
let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== "")));
  if (!parsed.success) {
    // Name the bad settings, never their values.
    throw new Error(`Bad server configuration: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`);
  }
  cached = parsed.data;
  return cached;
}

/** For tests. */
export function resetEnv() {
  cached = null;
}

export const ready = {
  db: () => Boolean(env().SUPABASE_URL && env().SUPABASE_SERVICE_ROLE_KEY),
  email: () => Boolean(env().RESEND_API_KEY && env().EMAIL_FROM),
  emailInbound: () => Boolean(env().RESEND_API_KEY && env().RESEND_WEBHOOK_SECRET && env().EMAIL_INBOUND_DOMAIN),
  whatsapp: () => Boolean(env().WHATSAPP_TOKEN && env().WHATSAPP_APP_SECRET && env().WHATSAPP_VERIFY_TOKEN),
};
