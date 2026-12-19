import type Anthropic from "@anthropic-ai/sdk";

/**
 * Google Gemini as a stand-in brain, for owners without a card for Claude (Gemini's API
 * has a free tier that needs only a Google account).
 *
 * The app speaks the Claude Messages format everywhere, so this adapter takes a Claude
 * request (system, tools, messages), calls Gemini, and returns a stream of Claude stream
 * events as JSON lines: exactly what `MessageStream.toReadableStream()` produces and
 * `MessageStream.fromReadableStream()` reads. Nothing else in the app changes.
 *
 * Runs on the server (route.api.ts) and in the browser (owner's own key).
 */

const API = "https://generativelanguage.googleapis.com/v1beta";

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
  get auth() {
    return this.status === 401 || this.status === 403 || (this.status === 400 && /api key/i.test(this.message));
  }
}

/** Shape check for a Google AI Studio key. */
/** Google AI Studio keys: the older "AIza…" form and the newer "AQ.…" form. */
export const looksLikeGeminiKey = (k: string) => /^(AIza[A-Za-z0-9_-]{30,}|AQ\.[A-Za-z0-9_-]{30,})$/.test(k.trim());

async function call(url: string, key: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json", "x-goog-api-key": key, ...(init?.headers ?? {}) } });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new GeminiError(j.error?.message ?? `Gemini returned ${res.status}`, res.status);
  }
  return res;
}

/**
 * The model is picked at runtime: the newest stable "flash" model the key can use
 * (fast, and on the free tier). An override can be passed in (e.g. from an env var).
 */
const picked = new Map<string, string>();
export async function pickGeminiModel(key: string, override?: string): Promise<string> {
  if (override) return override;
  const hit = picked.get(key);
  if (hit) return hit;
  const res = await call(`${API}/models?pageSize=200`, key);
  const j = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  const usable = (j.models ?? []).filter((m) => m.supportedGenerationMethods?.includes("generateContent")).map((m) => m.name.replace(/^models\//, ""));
  const version = (id: string) => Number(id.match(/^gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0);
  const stable = usable.filter((id) => /^gemini-\d+(\.\d+)?-flash$/.test(id)).sort((a, b) => version(b) - version(a));
  const loose = usable.filter((id) => /^gemini-.*flash/.test(id) && !/(lite|image|tts|audio|live|thinking|exp)/.test(id)).sort((a, b) => version(b) - version(a));
  const id = stable[0] ?? loose[0];
  if (!id) throw new GeminiError("No Gemini model is available on this key.", 404);
  picked.set(key, id);
  return id;
}

/* ── Claude request → Gemini request ── */

type GPart = { text?: string; thought?: boolean; thoughtSignature?: string; functionCall?: { name: string; args?: Record<string, unknown> }; functionResponse?: { name: string; response: Record<string, unknown> } };
type GContent = { role: "user" | "model"; parts: GPart[] };

// Gemini needs a function call's "thought signature" back on the next request. The
// browser only keeps Claude-shaped history, so the signature rides inside the tool_use id.
const SIG = "__sig_";
const makeId = (sig?: string) => `toolu_g${Math.random().toString(36).slice(2, 12)}${sig ? SIG + sig : ""}`;
const sigOf = (id: string) => (id.includes(SIG) ? id.slice(id.indexOf(SIG) + SIG.length) : undefined);

const resultText = (c: Anthropic.ToolResultBlockParam["content"]) =>
  typeof c === "string" ? c : (c ?? []).map((b) => (b.type === "text" ? b.text : "")).join("\n");

function toContents(messages: Anthropic.MessageParam[]): GContent[] {
  const names = new Map<string, string>();
  const out: GContent[] = [];
  for (const m of messages) {
    const role = m.role === "assistant" ? "model" : "user";
    const parts: GPart[] = [];
    const blocks = typeof m.content === "string" ? [{ type: "text" as const, text: m.content }] : m.content;
    for (const b of blocks) {
      if (b.type === "text" && b.text) parts.push({ text: b.text });
      else if (b.type === "tool_use") {
        names.set(b.id, b.name);
        const sig = sigOf(b.id);
        parts.push({ functionCall: { name: b.name, args: (b.input ?? {}) as Record<string, unknown> }, ...(sig ? { thoughtSignature: sig } : {}) });
      } else if (b.type === "tool_result") {
        const text = resultText(b.content);
        let value: unknown = text;
        try {
          value = JSON.parse(text);
        } catch {}
        parts.push({ functionResponse: { name: names.get(b.tool_use_id) ?? "tool", response: b.is_error ? { error: text } : { result: value } } });
      }
    }
    if (!parts.length) continue;
    const last = out[out.length - 1];
    if (last && last.role === role) last.parts.push(...parts);
    else out.push({ role, parts });
  }
  return out;
}

const systemText = (s: Anthropic.MessageCreateParams["system"]) => (typeof s === "string" ? s : (s ?? []).map((b) => b.text).join("\n\n"));

/* ── Gemini stream → Claude stream events ── */

type GChunk = {
  candidates?: { content?: { parts?: GPart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
};

const REFUSED = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION", "IMAGE_SAFETY"]);

export type GeminiRequest = {
  key: string;
  model?: string;
  system: Anthropic.MessageCreateParams["system"];
  tools: Anthropic.Tool[];
  messages: Anthropic.MessageParam[];
  maxTokens?: number;
};

/**
 * Starts a Gemini call and resolves once Gemini has accepted it (so errors such as a bad
 * key surface before any bytes are sent). The stream carries Claude stream events.
 */
export async function geminiStream(req: GeminiRequest): Promise<ReadableStream<Uint8Array>> {
  const model = await pickGeminiModel(req.key, req.model);
  const body = {
    systemInstruction: { parts: [{ text: systemText(req.system) }] },
    contents: toContents(req.messages),
    tools: [{ functionDeclarations: req.tools.map((t) => ({ name: t.name, description: t.description ?? "", parametersJsonSchema: t.input_schema })) }],
    generationConfig: { maxOutputTokens: req.maxTokens ?? 6000 },
  };
  const res = await call(`${API}/models/${model}:streamGenerateContent?alt=sse`, req.key, { method: "POST", body: JSON.stringify(body) });
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  const enc = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(ctrl) {
      const emit = (e: unknown) => ctrl.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      let index = -1;
      let textOpen = false;
      let tools = 0;
      let finish = "";
      let usage = { input: 0, output: 0 };
      const closeText = () => {
        if (textOpen) emit({ type: "content_block_stop", index });
        textOpen = false;
      };
      emit({
        type: "message_start",
        message: { id: `msg_g${Date.now().toString(36)}`, type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } },
      });

      const handle = (chunk: GChunk) => {
        if (chunk.promptFeedback?.blockReason) finish = "SAFETY";
        if (chunk.usageMetadata) usage = { input: chunk.usageMetadata.promptTokenCount ?? usage.input, output: chunk.usageMetadata.candidatesTokenCount ?? usage.output };
        const cand = chunk.candidates?.[0];
        if (cand?.finishReason) finish = cand.finishReason;
        for (const p of cand?.content?.parts ?? []) {
          if (p.thought) continue;
          if (p.functionCall) {
            closeText();
            index++;
            tools++;
            emit({ type: "content_block_start", index, content_block: { type: "tool_use", id: makeId(p.thoughtSignature), name: p.functionCall.name, input: {} } });
            emit({ type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: JSON.stringify(p.functionCall.args ?? {}) } });
            emit({ type: "content_block_stop", index });
          } else if (p.text) {
            if (!textOpen) {
              index++;
              textOpen = true;
              emit({ type: "content_block_start", index, content_block: { type: "text", text: "" } });
            }
            emit({ type: "content_block_delta", index, delta: { type: "text_delta", text: p.text } });
          }
        }
      };

      try {
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += value;
          let nl: number;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!line.startsWith("data:")) continue;
            try {
              handle(JSON.parse(line.slice(5)) as GChunk);
            } catch {}
          }
        }
        closeText();
        const stop = tools ? "tool_use" : finish === "MAX_TOKENS" ? "max_tokens" : REFUSED.has(finish) ? "refusal" : "end_turn";
        emit({ type: "message_delta", delta: { stop_reason: stop, stop_sequence: null }, usage: { input_tokens: usage.input, output_tokens: usage.output } });
        emit({ type: "message_stop" });
        ctrl.close();
      } catch (e) {
        ctrl.error(e);
      }
    },
  });
}
