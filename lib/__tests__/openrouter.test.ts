import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { validateApiKey, streamChatCompletion, buildApiMessages } from "../openrouter";
import type { ChatMessage } from "../types";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function sseResponse(lines: string[], status = 200): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const line of lines) {
        controller.enqueue(encoder.encode(line));
      }
      controller.close();
    },
  });
  return new Response(stream, { status });
}

describe("validateApiKey", () => {
  beforeEach(() => {
    vi.stubGlobal("navigator", { onLine: true });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns valid=true with credit info on a 200 response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ data: { limit_remaining: 12.5, usage: 3.2 } }))
    );
    const result = await validateApiKey("sk-or-test");
    expect(result).toEqual({ valid: true, limitRemaining: 12.5, usage: 3.2 });
  });

  it("returns valid=false on a 401 response, without throwing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ error: { message: "bad key" } }, 401)));
    const result = await validateApiKey("sk-or-bad");
    expect(result.valid).toBe(false);
  });

  it("treats a 200 from /models-shaped data as valid (never used for validation, but defensive)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ data: { limit_remaining: null, usage: null } })));
    const result = await validateApiKey("sk-or-unlimited");
    expect(result.valid).toBe(true);
    expect(result.limitRemaining).toBeNull();
  });

  it("throws a server_error AppError on a 500 response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 503)));
    await expect(validateApiKey("sk-or-test")).rejects.toMatchObject({ kind: "server_error" });
  });
});

describe("streamChatCompletion", () => {
  beforeEach(() => {
    vi.stubGlobal("navigator", { onLine: true });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("accumulates delta tokens and reports usage from the final chunk", async () => {
    const frames = [
      `data: ${JSON.stringify({ choices: [{ delta: { content: "Hel" } }] })}\n\n`,
      `data: ${JSON.stringify({ choices: [{ delta: { content: "lo" } }] })}\n\n`,
      `data: ${JSON.stringify({ usage: { prompt_tokens: 5, completion_tokens: 2, cost: 0.0001 } })}\n\n`,
      `data: [DONE]\n\n`,
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sseResponse(frames)));

    const tokens: string[] = [];
    let usage: unknown = null;
    let done = false;

    await streamChatCompletion("key", "model/x", [], new AbortController().signal, {
      onToken: (t) => tokens.push(t),
      onUsage: (u) => (usage = u),
      onDone: () => (done = true),
      onError: () => {
        throw new Error("should not error");
      },
    });

    expect(tokens.join("")).toBe("Hello");
    expect(usage).toEqual({ promptTokens: 5, completionTokens: 2, totalCost: 0.0001 });
    expect(done).toBe(true);
  });

  it("surfaces a mid-stream error frame via onError and stops", async () => {
    const frames = [`data: ${JSON.stringify({ error: { message: "model overloaded" } })}\n\n`];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sseResponse(frames)));

    let errorMessage = "";
    await streamChatCompletion("key", "model/x", [], new AbortController().signal, {
      onToken: () => {},
      onUsage: () => {},
      onDone: () => {
        throw new Error("should not complete normally");
      },
      onError: (e) => (errorMessage = e.message),
    });

    expect(errorMessage).toBe("model overloaded");
  });

  it("handles a chunk boundary splitting one SSE line across two reads", async () => {
    const full = `data: ${JSON.stringify({ choices: [{ delta: { content: "split" } }] })}\n\n`;
    const half = Math.floor(full.length / 2);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sseResponse([full.slice(0, half), full.slice(half), "data: [DONE]\n\n"])));

    const tokens: string[] = [];
    await streamChatCompletion("key", "model/x", [], new AbortController().signal, {
      onToken: (t) => tokens.push(t),
      onUsage: () => {},
      onDone: () => {},
      onError: () => {
        throw new Error("should not error");
      },
    });

    expect(tokens.join("")).toBe("split");
  });

  it("reports an aborted error when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => Promise.reject(new DOMException("Aborted", "AbortError")))
    );

    let kind = "";
    await streamChatCompletion("key", "model/x", [], controller.signal, {
      onToken: () => {},
      onUsage: () => {},
      onDone: () => {},
      onError: (e) => (kind = e.kind),
    });

    expect(kind).toBe("aborted");
  });
});

describe("buildApiMessages", () => {
  it("includes the system prompt only when non-empty, and skips failed assistant turns", () => {
    const userMsg: ChatMessage = { id: "1", role: "user", content: "hi", timestamp: "t", status: "done" };
    const failedAssistant: ChatMessage = { id: "2", role: "assistant", content: "", timestamp: "t", status: "error" };

    const withPrompt = buildApiMessages("be concise", [
      { message: userMsg, attachments: [] },
      { message: failedAssistant, attachments: [] },
    ]);
    expect(withPrompt[0]).toEqual({ role: "system", content: "be concise" });
    expect(withPrompt).toHaveLength(2); // system + user; failed assistant turn is dropped

    const withoutPrompt = buildApiMessages("", [{ message: userMsg, attachments: [] }]);
    expect(withoutPrompt[0]?.role).toBe("user");
  });
});
