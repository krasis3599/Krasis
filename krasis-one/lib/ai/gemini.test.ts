import { afterEach, describe, expect, it, vi } from "vitest";
import { MessageStream } from "@anthropic-ai/sdk/lib/MessageStream";
import { geminiStream } from "./gemini";

const sse = (chunks: unknown[]) => new Response(chunks.map((c) => `data: ${JSON.stringify(c)}\r\n\r\n`).join(""), { status: 200 });

function mockGemini(chunks: unknown[]) {
  const calls: { url: string; body?: Record<string, unknown> }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      if (url.includes("/models?")) return Response.json({ models: [{ name: "models/gemini-9-flash", supportedGenerationMethods: ["generateContent"] }, { name: "models/gemini-9-flash-lite", supportedGenerationMethods: ["generateContent"] }] });
      return sse(chunks);
    }),
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

const tool = { name: "get_bookings", description: "Today's bookings", input_schema: { type: "object" as const, properties: {} } };

describe("Gemini adapter", () => {
  it("turns streamed text into a Claude message", async () => {
    mockGemini([{ candidates: [{ content: { parts: [{ text: "Hey Arrth! " }] } }] }, { candidates: [{ content: { parts: [{ text: "12 bookings today." }] }, finishReason: "STOP" }] }]);
    const s = MessageStream.fromReadableStream(await geminiStream({ key: "AIzaTEST1", system: "sys", tools: [tool], messages: [{ role: "user", content: "Hey" }] }));
    const texts: string[] = [];
    s.on("text", (t) => texts.push(t));
    const msg = await s.finalMessage();
    expect(texts.join("")).toBe("Hey Arrth! 12 bookings today.");
    expect(msg.stop_reason).toBe("end_turn");
    expect(msg.content).toHaveLength(1);
    expect(msg.content[0]).toMatchObject({ type: "text", text: "Hey Arrth! 12 bookings today." });
  });

  it("turns a function call into a tool_use block and sends it back with its signature", async () => {
    const calls = mockGemini([{ candidates: [{ content: { parts: [{ functionCall: { name: "get_bookings", args: {} }, thoughtSignature: "c2ln" }] }, finishReason: "STOP" }] }]);
    const msg = await MessageStream.fromReadableStream(await geminiStream({ key: "AIzaTEST2", system: "sys", tools: [tool], messages: [{ role: "user", content: "Bookings?" }] })).finalMessage();
    expect(msg.stop_reason).toBe("tool_use");
    const use = msg.content[0]!;
    expect(use.type).toBe("tool_use");
    if (use.type !== "tool_use") return;
    expect(use.name).toBe("get_bookings");

    // Next turn: the tool result goes back as a functionResponse, the call keeps its signature.
    await geminiStream({
      key: "AIzaTEST2",
      system: "sys",
      tools: [tool],
      messages: [
        { role: "user", content: "Bookings?" },
        { role: "assistant", content: [use] },
        { role: "user", content: [{ type: "tool_result", tool_use_id: use.id, content: '{"count":12}' }] },
      ],
    });
    const body = calls[calls.length - 1]!.body as { contents: { role: string; parts: Record<string, unknown>[] }[] };
    expect(body.contents.map((c) => c.role)).toEqual(["user", "model", "user"]);
    expect(body.contents[1]!.parts[0]).toEqual({ functionCall: { name: "get_bookings", args: {} }, thoughtSignature: "c2ln" });
    expect(body.contents[2]!.parts[0]).toEqual({ functionResponse: { name: "get_bookings", response: { result: { count: 12 } } } });
  });

  it("picks the newest stable flash model at runtime", async () => {
    const calls = mockGemini([{ candidates: [{ content: { parts: [{ text: "ok" }] }, finishReason: "STOP" }] }]);
    await geminiStream({ key: "AIzaTEST3", system: "s", tools: [], messages: [{ role: "user", content: "hi" }] });
    expect(calls[1]!.url).toContain("/models/gemini-9-flash:streamGenerateContent");
  });
});

describe("Gemini key formats", () => {
  it("accepts both AI Studio key forms and rejects other text", async () => {
    const { looksLikeGeminiKey } = await import("./gemini");
    const { isGeminiKey, looksLikeKey } = await import("./key");
    for (const k of ["AQ." + "x".repeat(46), "AIza" + "y".repeat(35)]) {
      expect(looksLikeGeminiKey(k)).toBe(true);
      expect(isGeminiKey(k)).toBe(true);
      expect(looksLikeKey(k)).toBe(true);
    }
    for (const k of ["AQ.short", "hello world", "sk-ant-"]) expect(isGeminiKey(k)).toBe(false);
  });
});
