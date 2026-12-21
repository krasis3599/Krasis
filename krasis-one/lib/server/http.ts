import "server-only";
import { ZodError } from "zod";
import { env } from "./env";

/** An error that is safe to show the caller: a status, a stable code and a plain message. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function origins(): string[] {
  return env()
    .ALLOWED_ORIGINS.split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

export function cors(req: Request): Record<string, string> {
  const o = req.headers.get("origin");
  if (!o || !origins().includes(o)) return {};
  return {
    "access-control-allow-origin": o,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-max-age": "600",
    vary: "origin",
  };
}

const SECURE_HEADERS = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
};

export function json(req: Request, data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { ...SECURE_HEADERS, ...cors(req) } });
}

export function preflight(req: Request): Response {
  return new Response(null, { status: 204, headers: { ...SECURE_HEADERS, ...cors(req) } });
}

/** Read the raw body with a hard size cap (also needed as-is for webhook signatures). */
export async function readBody(req: Request, max = 64 * 1024): Promise<string> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > max) throw new HttpError(413, "too_large", "Request is too large.");
  const reader = req.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new HttpError(413, "too_large", "Request is too large.");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, "bad_json", "Request body isn't valid JSON.");
  }
}

/**
 * Wraps a handler: known errors become their status and message; anything else is a
 * plain 500 with no detail, and only the error's name is logged (no bodies, no secrets).
 */
export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof HttpError) return json(req, { error: e.code, message: e.message }, e.status);
      if (e instanceof ZodError) return json(req, { error: "invalid", message: "Some of the details aren't valid.", fields: [...new Set(e.issues.map((i) => i.path.join(".")))].slice(0, 10) }, 422);
      console.error("api error:", e instanceof Error ? `${e.name}: ${e.message.slice(0, 200)}` : "unknown");
      return json(req, { error: "server_error", message: "Something went wrong on our side." }, 500);
    }
  };
}
