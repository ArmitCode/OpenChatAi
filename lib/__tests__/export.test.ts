import { describe, expect, it } from "vitest";
import { buildExport, parseImportedConversation, SchemaMismatchError } from "../export";
import type { Attachment, ChatMessage } from "../types";

describe("buildExport / parseImportedConversation round-trip", () => {
  const messages: ChatMessage[] = [
    { id: "1", role: "user", content: "hello", timestamp: "2026-01-01T00:00:00.000Z", status: "done" },
    {
      id: "2",
      role: "assistant",
      content: "hi there",
      timestamp: "2026-01-01T00:00:01.000Z",
      status: "done",
      usage: { promptTokens: 3, completionTokens: 2, totalCost: 0.0001 },
    },
  ];
  const attachment: Attachment = { name: "a.png", mime: "image/png", sizeBytes: 10, kind: "image", dataUrl: "data:image/png;base64,AAAA" };
  const attachmentsByMessageId = new Map([["1", [attachment]]]);
  const totals = { promptTokens: 3, completionTokens: 2, totalCost: 0.0001 };

  it("omits attachment data by default, keeping only metadata", () => {
    const exported = buildExport({ modelId: "openai/gpt-4o-mini", systemPrompt: "", messages, attachmentsByMessageId, totals, includeAttachmentData: false });
    expect(exported.messages[0]?.attachments?.[0]).toEqual({ name: "a.png", mime: "image/png", sizeBytes: 10 });

    const reparsed = parseImportedConversation(JSON.stringify(exported));
    expect(reparsed.messages).toHaveLength(2);
    expect(reparsed.totals).toEqual(totals);
  });

  it("includes attachment data when explicitly requested", () => {
    const exported = buildExport({ modelId: "openai/gpt-4o-mini", systemPrompt: "", messages, attachmentsByMessageId, totals, includeAttachmentData: true });
    expect(exported.messages[0]?.attachments?.[0]).toMatchObject({ dataUrl: attachment.dataUrl });
  });

  it("rejects a file with the wrong schema version", () => {
    const badVersion = { version: 2, exportedAt: "x", modelId: null, systemPrompt: "", messages: [], totals };
    expect(() => parseImportedConversation(JSON.stringify(badVersion))).toThrow(SchemaMismatchError);
  });

  it("rejects malformed JSON", () => {
    expect(() => parseImportedConversation("{not json")).toThrow(SchemaMismatchError);
  });

  it("rejects a file missing the messages array", () => {
    const missing = { version: 1, exportedAt: "x", modelId: null, systemPrompt: "" };
    expect(() => parseImportedConversation(JSON.stringify(missing))).toThrow(SchemaMismatchError);
  });
});
