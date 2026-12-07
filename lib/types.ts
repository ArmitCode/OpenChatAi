export type KeyStorageMode = "memory" | "session" | "persistent";

export interface KeyValidationResult {
  valid: boolean;
  limitRemaining: number | null;
  usage: number | null;
}

export interface OpenRouterModel {
  id: string;
  name: string;
  description?: string;
  contextLength: number;
  pricing: {
    prompt: number; // USD per token
    completion: number; // USD per token
  };
  inputModalities: string[]; // e.g. ["text", "image", "file"]
  provider: string; // parsed from id prefix, e.g. "openai"
}

export type MessageRole = "system" | "user" | "assistant";

export interface AttachmentMeta {
  name: string;
  mime: string;
  sizeBytes: number;
}

export interface Attachment extends AttachmentMeta {
  kind: "image" | "pdf" | "text";
  dataUrl?: string; // base64 data URL, present while in-session
  textContent?: string; // for plain-text files
}

export interface Usage {
  promptTokens: number;
  completionTokens: number;
  totalCost: number;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  attachments?: AttachmentMeta[];
  timestamp: string; // ISO-8601
  usage?: Usage;
  status?: "pending" | "streaming" | "done" | "error" | "stopped";
  errorMessage?: string;
}

export interface ConversationExport {
  version: 1;
  exportedAt: string;
  modelId: string | null;
  systemPrompt: string;
  messages: Array<{
    role: MessageRole;
    content: string;
    attachments?: Array<AttachmentMeta & { dataUrl?: string }>;
    timestamp: string;
    usage?: Usage;
  }>;
  totals: Usage;
}

export type AppErrorKind =
  | "unauthorized"
  | "insufficient_credits"
  | "forbidden"
  | "rate_limited"
  | "server_error"
  | "network"
  | "aborted"
  | "invalid_file"
  | "schema_mismatch"
  | "unknown";

export interface AppError {
  kind: AppErrorKind;
  message: string;
  retryable: boolean;
}
