import type { Attachment, ChatMessage, ConversationExport, Usage } from "./types";

export class SchemaMismatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SchemaMismatchError";
  }
}

interface ExportSource {
  modelId: string | null;
  systemPrompt: string;
  messages: ChatMessage[];
  attachmentsByMessageId: Map<string, Attachment[]>;
  totals: Usage;
  includeAttachmentData: boolean;
}

export function buildExport(source: ExportSource): ConversationExport {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    modelId: source.modelId,
    systemPrompt: source.systemPrompt,
    messages: source.messages
      .filter((m) => m.role !== "system")
      .map((m) => {
        const attachments = source.attachmentsByMessageId.get(m.id);
        return {
          role: m.role,
          content: m.content,
          timestamp: m.timestamp,
          usage: m.usage,
          attachments: attachments?.map((a) => ({
            name: a.name,
            mime: a.mime,
            sizeBytes: a.sizeBytes,
            ...(source.includeAttachmentData && a.dataUrl ? { dataUrl: a.dataUrl } : {}),
          })),
        };
      }),
    totals: source.totals,
  };
}

export function downloadExport(data: ConversationExport): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const stamp = data.exportedAt.replace(/[:.]/g, "-");
  anchor.href = url;
  anchor.download = `openrouter-chat-${stamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function parseImportedConversation(raw: string): ConversationExport {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new SchemaMismatchError("فایل انتخاب‌شده یک JSON معتبر نیست.");
  }

  if (typeof parsed !== "object" || parsed === null) {
    throw new SchemaMismatchError("ساختار فایل نامعتبر است.");
  }
  const candidate = parsed as Partial<ConversationExport>;
  if (candidate.version !== 1) {
    throw new SchemaMismatchError(
      `نسخه‌ی فایل (${String(candidate.version)}) با نسخه‌ی پشتیبانی‌شده (۱) مطابقت ندارد.`
    );
  }
  if (!Array.isArray(candidate.messages)) {
    throw new SchemaMismatchError("فایل فاقد فهرست پیام‌هاست.");
  }
  return candidate as ConversationExport;
}
