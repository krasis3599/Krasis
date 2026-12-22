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
  ALLOWED_ORIGINS: z.string().default("http://localhost:3000,http://localhost:3311"),

  RESEND_API_KEY: z.string().startsWith("re_").optional(),
  RESEND_WEBHOOK_SECRET: z.string().startsWith("whsec_").optional(),
  /** The sending address, e.g. "hello@mail.krasis.in" on a domain verified in Resend. */
  EMAIL_FROM: z.email().optional(),
  /** Domain that receives email in Resend; each business gets its own address on it. */
  EMAIL_INBOUND_DOMAIN: z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i).optional(),

  WHATSAPP_TOKEN: z.string().min(20).optional(),
  WHATSAPP_APP_SECRET: z.string().min(16).optional(),
  WHATSAPP_VERIFY_TOKEN: z.string().min(16).optional(),
  /** Web push (notifications when Krasis replies to a ticket): a VAPID key pair, base64url. */
  VAPID_PUBLIC_KEY: z.string().regex(/^[A-Za-z0-9_-]{80,100}$/).optional(),
  VAPID_PRIVATE_KEY: z.string().regex(/^[A-Za-z0-9_-]{40,50}$/).optional(),
  GRAPH_API_VERSION: z.string().regex(/^v\d+\.\d+$/).default("v23.0"),
  /** Only for tests against a local stand-in; never set in production. */
  GRAPH_API_BASE: z.url().default("https://graph.facebook.com"),

  /** Server-only key that turns usernames into hidden sign-in addresses. Never change it once accounts exist. */
  AUTH_PEPPER: z.string().min(32).optional(),
  /** One-time code that lets the first Krasis admin be created from the admin panel. Useless once an admin exists. */
  ADMIN_SETUP_CODE: z.string().min(24).optional(),
  /** Secret the scheduler sends when it runs the automations. */
  CRON_SECRET: z.string().min(24).optional(),

  /** 32 random bytes, base64. Encrypts linked-mailbox logins (AES-256-GCM). Never change it while mailboxes are linked. */
  MAILBOX_KEY: z.string().regex(/^[A-Za-z0-9+/]{43}=$/).optional(),
  /** Google OAuth client (Gmail). Gmail's send/read scopes need Google's verification before the public can use them. */
  GOOGLE_CLIENT_ID: z.string().min(10).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(10).optional(),
  /** Microsoft Entra app (Outlook / Microsoft 365). */
  MS_CLIENT_ID: z.string().min(10).optional(),
  MS_CLIENT_SECRET: z.string().min(10).optional(),
  /** Where people land after linking a mailbox (defaults to this server's own address). */
  APP_URL: z.url().optional(),
  /** Only for tests against local stand-ins; ignored in production. */
  MAILBOX_TEST_BASE: z.url().optional(),

  /** Direct Postgres connection (set by the Vercel Supabase integration); used only to create the tables on first start. */
  POSTGRES_URL_NON_POOLING: z.string().startsWith("postgres").optional(),
  POSTGRES_URL: z.string().startsWith("postgres").optional(),
});

/**
 * The Vercel Marketplace integrations name things their own way (and Supabase's newer
 * keys have new names), so accept those too: connecting Supabase or Resend to the project
 * in Vercel is then all it takes.
 */
const ALIASES: Record<string, string[]> = {
  SUPABASE_URL: ["NEXT_PUBLIC_SUPABASE_URL"],
  SUPABASE_SERVICE_ROLE_KEY: ["SUPABASE_SECRET_KEY"],
  SUPABASE_ANON_KEY: ["NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
};

/** Resend's shared test sender: works before you verify a domain, but only delivers to the Resend account's own address. */
export const TEST_SENDER = "onboarding@resend.dev";

export type Env = z.infer<typeof schema>;
let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  const raw: Record<string, string | undefined> = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
  for (const [name, alts] of Object.entries(ALIASES)) raw[name] ??= alts.map((a) => raw[a]).find(Boolean);
  if (raw.RESEND_API_KEY && !raw.EMAIL_FROM) raw.EMAIL_FROM = TEST_SENDER;
  // Accept "Name <hello@x.in>" too: the sender name is added per brand when sending.
  if (raw.EMAIL_FROM) raw.EMAIL_FROM = raw.EMAIL_FROM.replace(/^.*<\s*([^<>\s]+)\s*>\s*$/, "$1").trim();
  const parsed = schema.safeParse(raw);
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
  /** Sending from Resend's test address: only the Resend account owner receives mail. */
  emailTestMode: () => env().EMAIL_FROM === TEST_SENDER,
  emailInbound: () => Boolean(env().RESEND_API_KEY && env().RESEND_WEBHOOK_SECRET && env().EMAIL_INBOUND_DOMAIN),
  whatsapp: () => Boolean(env().WHATSAPP_TOKEN && env().WHATSAPP_APP_SECRET && env().WHATSAPP_VERIFY_TOKEN),
  mailboxes: () => Boolean(env().MAILBOX_KEY),
  gmail: () => Boolean(env().MAILBOX_KEY && env().GOOGLE_CLIENT_ID && env().GOOGLE_CLIENT_SECRET),
  outlook: () => Boolean(env().MAILBOX_KEY && env().MS_CLIENT_ID && env().MS_CLIENT_SECRET),
  push: () => Boolean(env().VAPID_PUBLIC_KEY && env().VAPID_PRIVATE_KEY),
};
