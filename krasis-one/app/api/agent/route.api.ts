import Anthropic from "@anthropic-ai/sdk";
import type { MessageStream } from "@anthropic-ai/sdk/lib/MessageStream";
import { getVercelOidcToken } from "@vercel/oidc";
import { systemBlocks, toolParams } from "@/lib/ai/spec";
import { GeminiError, geminiStream, pickGeminiModel } from "@/lib/ai/gemini";

/**
 * POST /api/agent — the Krasis One brain's model call.
 *
 * The browser runs the tools against the app's data and sends the conversation here;
 * this route adds the fixed system prompt and tool list, calls Claude, and relays the
 * stream back. It never takes a prompt, tools or model from the caller, so it can only
 * be used as Krasis One.
 *
 * Credentials, first match wins:
 *   ANTHROPIC_API_KEY   → the Claude API directly
 *   AI_GATEWAY_API_KEY  → Vercel AI Gateway
 *   Vercel OIDC token   → Vercel AI Gateway (automatic on Vercel deployments)
 *   GEMINI_API_KEY      → Google Gemini (free tier), used while Claude can't be reached
 * KRASIS_MODEL can pin a Claude model, GEMINI_MODEL a Gemini one; otherwise they're picked at runtime.
 *
 * Excluded from the static GitHub Pages export (see pageExtensions in next.config.ts).
 */

export const maxDuration = 120;

const GATEWAY = "https://ai-gateway.vercel.sh";
const MAX_MESSAGES = 80;
const MAX_BODY = 400_000;

/* ── CORS: the GitHub Pages copy of the app calls this from another origin ── */
const ALLOWED = [/^https:\/\/meraki3599\.github\.io$/, /^https:\/\/[a-z0-9-]+\.vercel\.app$/, /^http:\/\/localhost(:\d+)?$/];
function cors(req: Request): Record<string, string> {
  const o = req.headers.get("origin");
  if (!o || !ALLOWED.some((r) => r.test(o))) return {};
  return { "access-control-allow-origin": o, "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type", vary: "origin" };
}

/* ── Best-effort per-IP rate limit (per function instance) ── */
const hits = new Map<string, number[]>();
function limited(req: Request): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 60;
}

/* ── Credentials and model ── */
type Conn = { client: Anthropic; via: "anthropic" | "gateway" };

async function connect(): Promise<Conn | null> {
  if (process.env.ANTHROPIC_API_KEY) return { client: new Anthropic({ maxRetries: 2 }), via: "anthropic" };
  let token = process.env.AI_GATEWAY_API_KEY;
  if (!token) token = await getVercelOidcToken().catch(() => undefined);
  if (!token) return null;
  return { client: new Anthropic({ apiKey: null, authToken: token, baseURL: GATEWAY, maxRetries: 2 }), via: "gateway" };
}

let cachedModel: { via: Conn["via"]; id: string } | null = null;
async function pickModel(c: Conn): Promise<string> {
  if (process.env.KRASIS_MODEL) return process.env.KRASIS_MODEL;
  if (cachedModel?.via === c.via) return cachedModel.id;
  let id: string | undefined;
  if (c.via === "anthropic") {
    const page = await c.client.models.list({ limit: 50 });
    id = page.data.find((m) => m.id.includes("opus"))?.id ?? page.data[0]?.id;
  } else {
    const res = await fetch(`${GATEWAY}/v1/models`);
    const json = (await res.json()) as { data?: { id: string; created?: number; released?: number }[] };
    const claude = (json.data ?? []).filter((m) => m.id.startsWith("anthropic/claude"));
    const rank = (m: { created?: number; released?: number }) => m.released ?? m.created ?? 0;
    const opus = claude.filter((m) => m.id.includes("opus")).sort((a, b) => rank(b) - rank(a));
    id = (opus[0] ?? claude.sort((a, b) => rank(b) - rank(a))[0])?.id;
  }
  if (!id) throw new Error("No Claude model available");
  cachedModel = { via: c.via, id };
  return id;
}

/* ── Handlers ── */
export function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: cors(req) });
}

/**
 * Is live AI actually usable? Having credentials isn't enough (AI Gateway refuses calls
 * until the team has billing set up), so make one tiny call and remember the answer for
 * a few minutes. Only a credentials or billing refusal counts as "not ready".
 */
let probe: { ok: boolean; at: number } | null = null;
async function usable(c: Conn): Promise<boolean> {
  const ttl = probe?.ok ? 10 * 60_000 : 2 * 60_000;
  if (probe && Date.now() - probe.at < ttl) return probe.ok;
  let ok = true;
  try {
    await c.client.messages.create({ model: await pickModel(c), max_tokens: 16, messages: [{ role: "user", content: "Reply with: ok" }] });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || (e instanceof Anthropic.APIError && e.status === 402)) {
      console.error("agent: live AI not usable", e.status, e.message);
      ok = false;
    }
  }
  probe = { ok, at: Date.now() };
  return ok;
}

/** Gemini is ready if its key can list models (free, no quota used). */
let geminiProbe: { ok: boolean; at: number } | null = null;
async function geminiUsable(): Promise<boolean> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return false;
  if (geminiProbe && Date.now() - geminiProbe.at < (geminiProbe.ok ? 10 : 2) * 60_000) return geminiProbe.ok;
  let ok = true;
  try {
    await pickGeminiModel(key, process.env.GEMINI_MODEL);
  } catch (e) {
    console.error("agent: gemini not usable", e instanceof GeminiError ? e.status : "", e instanceof Error ? e.message : e);
    ok = false;
  }
  geminiProbe = { ok, at: Date.now() };
  return ok;
}

/** Which brain answers: Claude when it works, else Gemini when it has a key. */
async function choose(): Promise<{ claude: Conn } | { gemini: true } | null> {
  const c = await connect();
  if (c && (c.via === "anthropic" || !process.env.GEMINI_API_KEY || (await usable(c)))) return { claude: c };
  if (await geminiUsable()) return { gemini: true };
  return c ? { claude: c } : null;
}

/** Health check: tells the app whether live AI is available right now. */
export async function GET(req: Request) {
  const c = await connect();
  const claude = c ? await usable(c) : false;
  const gemini = claude ? false : await geminiUsable();
  return Response.json({ ready: claude || gemini, via: claude ? c!.via : gemini ? "gemini" : (c?.via ?? null) }, { headers: { ...cors(req), "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  const headers = cors(req);
  const fail = (status: number, error: string) => Response.json({ error }, { status, headers });

  if (limited(req)) return fail(429, "You're sending a lot of messages — give it a minute.");
  const raw = await req.text();
  if (raw.length > MAX_BODY) return fail(413, "This chat is very long — start a new chat.");
  let messages: Anthropic.MessageParam[];
  try {
    const body = JSON.parse(raw) as { messages?: unknown };
    if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > MAX_MESSAGES) throw new Error();
    messages = body.messages as Anthropic.MessageParam[];
    if (!messages.every((m) => m && (m.role === "user" || m.role === "assistant"))) throw new Error();
  } catch {
    return fail(400, "Bad request.");
  }

  const brain = await choose();
  if (!brain) return fail(503, "Live AI isn't set up on this server yet.");
  if ("gemini" in brain) return viaGemini(messages, headers, fail);
  const c = brain.claude;

  try {
    const model = await pickModel(c);
    const params: Anthropic.MessageStreamParams = { model, max_tokens: 6000, system: systemBlocks(), tools: toolParams(c.via === "anthropic"), messages };
    const stream = (
      c.via === "anthropic"
        ? // Direct API: lower effort for chat latency, plus the server-side refusal fallback.
          c.client.beta.messages.stream({ ...(params as Anthropic.Beta.MessageCreateParamsStreaming), betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", output_config: { effort: "low" } })
        : c.client.messages.stream(params)
    ) as MessageStream; // both stream types share the events and relay methods used here
    // Surface failures before any bytes are sent, so the app gets a clean error.
    await new Promise<void>((resolve, reject) => {
      stream.on("connect", () => resolve());
      stream.on("error", reject);
    });
    return new Response(stream.toReadableStream(), { headers: { ...headers, "content-type": "text/event-stream", "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error("agent: credentials rejected", e.status, e.message);
      probe = { ok: false, at: Date.now() };
      if (await geminiUsable()) return viaGemini(messages, headers, fail);
      return fail(502, "The server's AI credentials were rejected.");
    }
    if (e instanceof Anthropic.RateLimitError) return fail(429, "Claude is busy right now — try again in a moment.");
    if (e instanceof Anthropic.APIError) {
      console.error("agent: upstream error", e.status, e.message);
      if (e.status === 402) return fail(402, "The server is out of AI credits.");
      return fail(502, `Claude returned an error (${e.status ?? "unknown"}).`);
    }
    console.error("agent: failed", e);
    return fail(500, "Something went wrong on the server.");
  }
}

async function viaGemini(messages: Anthropic.MessageParam[], headers: Record<string, string>, fail: (status: number, error: string) => Response) {
  try {
    const body = await geminiStream({ key: process.env.GEMINI_API_KEY!, model: process.env.GEMINI_MODEL, system: systemBlocks(), tools: toolParams(false), messages });
    return new Response(body, { headers: { ...headers, "content-type": "text/event-stream", "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof GeminiError) {
      console.error("agent: gemini error", e.status, e.message);
      if (e.auth) {
        geminiProbe = { ok: false, at: Date.now() };
        return fail(502, "The server's Gemini key was rejected.");
      }
      if (e.status === 429) return fail(429, "The free AI is busy right now — try again in a moment.");
      return fail(502, `Gemini returned an error (${e.status}).`);
    }
    console.error("agent: gemini failed", e);
    return fail(500, "Something went wrong on the server.");
  }
}
