import type { AppError, Attachment, ChatMessage, KeyValidationResult, OpenRouterModel, Usage } from "./types";

const BASE_URL = "https://openrouter.ai/api/v1";

function appOrigin(): string {
  return typeof window !== "undefined" ? window.location.origin : "https://openrouter-chat.local";
}

function authHeaders(apiKey: string): HeadersInit {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    // Required by OpenRouter for attribution on openrouter.ai/rankings; harmless if ignored.
    "HTTP-Referer": appOrigin(),
    "X-Title": "OpenRouter Chat (BYOK)",
  };
}

/** Narrows an unknown thrown value / response body into our shared AppError shape. */
export function toAppError(input: { status?: number; bodyText?: string; raw?: unknown }): AppError {
  const { status, bodyText } = input;

  let parsedMessage: string | undefined;
  let code: string | undefined;
  if (bodyText) {
    try {
      const parsed = JSON.parse(bodyText) as { error?: { message?: string; code?: string | number } };
      parsedMessage = parsed.error?.message;
      code = typeof parsed.error?.code === "string" ? parsed.error.code : undefined;
    } catch {
      // body wasn't JSON; ignore
    }
  }

  if (status === 401) {
    return { kind: "unauthorized", message: "کلید API شما توسط OpenRouter رد شد. لطفاً دوباره وارد کنید.", retryable: false };
  }
  if (status === 402 || code === "insufficient_credits") {
    return {
      kind: "insufficient_credits",
      message: "اعتبار حساب OpenRouter شما کافی نیست. از openrouter.ai/account شارژ کنید.",
      retryable: false,
    };
  }
  if (status === 403) {
    return { kind: "forbidden", message: "کلید شما مجوز استفاده از این مدل را ندارد. مدل دیگری را امتحان کنید.", retryable: false };
  }
  if (status === 429) {
    return { kind: "rate_limited", message: "محدودیت نرخ درخواست از سمت OpenRouter. کمی صبر کنید و دوباره تلاش کنید.", retryable: true };
  }
  if (status !== undefined && status >= 500) {
    return { kind: "server_error", message: "در حال حاضر OpenRouter با مشکل مواجه است. کمی بعد دوباره تلاش کنید.", retryable: true };
  }
  if (!navigator.onLine) {
    return { kind: "network", message: "اتصال اینترنت برقرار نیست — اتصال خود را بررسی کنید.", retryable: true };
  }
  return { kind: "unknown", message: parsedMessage ?? "خطای غیرمنتظره‌ای رخ داد.", retryable: true };
}

export async function validateApiKey(apiKey: string): Promise<KeyValidationResult> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/key`, { headers: authHeaders(apiKey) });
  } catch {
    throw toAppError({});
  }

  if (response.status === 401) {
    return { valid: false, limitRemaining: null, usage: null };
  }
  if (!response.ok) {
    throw toAppError({ status: response.status, bodyText: await response.text() });
  }

  const json = (await response.json()) as {
    data?: { limit_remaining?: number | null; usage?: number | null };
  };
  return {
    valid: true,
    limitRemaining: json.data?.limit_remaining ?? null,
    usage: json.data?.usage ?? null,
  };
}

interface RawModel {
  id: string;
  name?: string;
  description?: string;
  context_length?: number;
  pricing?: { prompt?: string; completion?: string };
  architecture?: { input_modalities?: string[] };
}

export async function listModels(apiKey: string): Promise<OpenRouterModel[]> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/models`, { headers: authHeaders(apiKey) });
  } catch {
    throw toAppError({});
  }
  if (!response.ok) {
    throw toAppError({ status: response.status, bodyText: await response.text() });
  }
  const json = (await response.json()) as { data?: RawModel[] };
  const rawModels = json.data ?? [];

  return rawModels.map((m) => ({
    id: m.id,
    name: m.name ?? m.id,
    description: m.description,
    contextLength: m.context_length ?? 0,
    pricing: {
      prompt: Number(m.pricing?.prompt ?? 0),
      completion: Number(m.pricing?.completion ?? 0),
    },
    inputModalities: m.architecture?.input_modalities ?? ["text"],
    provider: m.id.includes("/") ? (m.id.split("/")[0] as string) : "other",
  }));
}

// ---- Chat completion payload construction ----------------------------------

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }
  | { type: "file"; file: { filename: string; file_data: string } };

interface ApiMessage {
  role: "system" | "user" | "assistant";
  content: string | ContentPart[];
}

function buildUserContent(message: ChatMessage, attachments: Attachment[]): string | ContentPart[] {
  const parts: ContentPart[] = [];
  let textContent = message.content;

  for (const attachment of attachments) {
    if (attachment.kind === "text" && attachment.textContent) {
      textContent += `\n\n--- فایل پیوست: ${attachment.name} ---\n${attachment.textContent}`;
    }
  }
  if (textContent.trim().length > 0) {
    parts.push({ type: "text", text: textContent });
  }
  for (const attachment of attachments) {
    if (attachment.kind === "image" && attachment.dataUrl) {
      parts.push({ type: "image_url", image_url: { url: attachment.dataUrl } });
    } else if (attachment.kind === "pdf" && attachment.dataUrl) {
      parts.push({ type: "file", file: { filename: attachment.name, file_data: attachment.dataUrl } });
    }
  }
  return parts.length === 1 && parts[0]!.type === "text" ? parts[0]!.text : parts;
}

export function buildApiMessages(
  systemPrompt: string,
  history: Array<{ message: ChatMessage; attachments: Attachment[] }>
): ApiMessage[] {
  const messages: ApiMessage[] = [];
  if (systemPrompt.trim().length > 0) {
    messages.push({ role: "system", content: systemPrompt });
  }
  for (const { message, attachments } of history) {
    if (message.role === "user") {
      messages.push({ role: "user", content: buildUserContent(message, attachments) });
    } else if (message.role === "assistant" && message.status !== "error") {
      messages.push({ role: "assistant", content: message.content });
    }
  }
  return messages;
}

export interface StreamCallbacks {
  onToken: (deltaText: string) => void;
  onUsage: (usage: Usage) => void;
  onDone: () => void;
  onError: (error: AppError) => void;
}

interface SseChoiceDelta {
  choices?: Array<{ delta?: { content?: string } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
  error?: { message?: string };
}

/**
 * Streams a chat completion and parses OpenRouter's SSE frames.
 * Each frame is a line starting with "data: "; the stream ends with "data: [DONE]".
 * A frame can also carry a mid-stream `{"error": {...}}` body on an otherwise-200 response,
 * which OpenRouter uses to report model-side failures without dropping the connection.
 */
export async function streamChatCompletion(
  apiKey: string,
  modelId: string,
  apiMessages: ApiMessage[],
  signal: AbortSignal,
  callbacks: StreamCallbacks
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: authHeaders(apiKey),
      body: JSON.stringify({ model: modelId, messages: apiMessages, stream: true }),
      signal,
    });
  } catch (err) {
    if (signal.aborted) {
      callbacks.onError({ kind: "aborted", message: "تولید پاسخ توسط شما متوقف شد.", retryable: false });
      return;
    }
    callbacks.onError(toAppError({}));
    return;
  }

  if (!response.ok || !response.body) {
    callbacks.onError(toAppError({ status: response.status, bodyText: await response.text().catch(() => undefined) }));
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let usageSeen: Usage | null = null;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() ?? ""; // keep the last, possibly incomplete, line in the buffer

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") continue;
        if (payload.length === 0) continue;

        let parsed: SseChoiceDelta;
        try {
          parsed = JSON.parse(payload) as SseChoiceDelta;
        } catch {
          continue; // ignore malformed/partial frame; next read may complete it
        }

        if (parsed.error) {
          callbacks.onError({ kind: "unknown", message: parsed.error.message ?? "مدل خطایی بازگرداند.", retryable: true });
          return;
        }

        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) callbacks.onToken(delta);

        if (parsed.usage) {
          usageSeen = {
            promptTokens: parsed.usage.prompt_tokens ?? 0,
            completionTokens: parsed.usage.completion_tokens ?? 0,
            totalCost: parsed.usage.cost ?? 0,
          };
        }
      }
    }
  } catch (err) {
    if (signal.aborted) {
      callbacks.onError({ kind: "aborted", message: "تولید پاسخ توسط شما متوقف شد.", retryable: false });
      return;
    }
    callbacks.onError(toAppError({}));
    return;
  }

  if (usageSeen) callbacks.onUsage(usageSeen);
  callbacks.onDone();
}
