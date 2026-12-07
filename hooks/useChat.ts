"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { buildApiMessages } from "@/lib/openrouter";
import { loadConversation, saveConversation, clearConversation as clearStoredConversation } from "@/lib/storage";
import type { AppError, Attachment, AttachmentMeta, ChatMessage, Usage } from "@/lib/types";
import { useStreamingChat } from "./useStreamingChat";

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const ZERO_USAGE: Usage = { promptTokens: 0, completionTokens: 0, totalCost: 0 };

export function useChat(apiKey: string | null, modelId: string | null) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [totals, setTotals] = useState<Usage>(ZERO_USAGE);
  const [lastError, setLastError] = useState<AppError | null>(null);
  const attachmentsRef = useRef<Map<string, Attachment[]>>(new Map());
  // Mirrors `messages` synchronously so send/retry/continue can read the latest
  // history without putting side effects (starting a stream) inside a setState
  // updater, which React's Strict Mode invokes twice and would double-fire requests.
  const messagesRef = useRef<ChatMessage[]>([]);
  const { isStreaming, start, stop } = useStreamingChat();

  // Restore any previously saved conversation (messages/system prompt/totals) on mount.
  // Attachment binary data is intentionally not persisted across reloads — only
  // metadata survives, matching the export format's privacy-conscious default.
  useEffect(() => {
    const restored = loadConversation();
    if (!restored) return;
    setSystemPrompt(restored.systemPrompt);
    setMessages(restored.messages as ChatMessage[]);
    setTotals(restored.totals);
  }, []);

  useEffect(() => {
    messagesRef.current = messages;
    saveConversation({ modelId, systemPrompt, messages, totals });
  }, [modelId, systemPrompt, messages, totals]);

  const runCompletion = useCallback(
    (historyForApi: ChatMessage[], assistantMessageId: string) => {
      if (!apiKey || !modelId) return;
      const apiMessages = buildApiMessages(
        systemPrompt,
        historyForApi.map((m) => ({ message: m, attachments: attachmentsRef.current.get(m.id) ?? [] }))
      );

      let accumulated = "";
      start({
        apiKey,
        modelId,
        apiMessages,
        onToken: (delta) => {
          accumulated += delta;
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMessageId ? { ...m, content: accumulated, status: "streaming" } : m))
          );
        },
        onUsage: (usage) => {
          setMessages((prev) => (prev.map((m) => (m.id === assistantMessageId ? { ...m, usage } : m))));
          setTotals((prev) => ({
            promptTokens: prev.promptTokens + usage.promptTokens,
            completionTokens: prev.completionTokens + usage.completionTokens,
            totalCost: prev.totalCost + usage.totalCost,
          }));
        },
        onDone: () => {
          setMessages((prev) => (prev.map((m) => (m.id === assistantMessageId ? { ...m, status: "done" } : m))));
        },
        onError: (error) => {
          setLastError(error);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMessageId
                ? {
                    ...m,
                    status: error.kind === "aborted" ? "stopped" : "error",
                    errorMessage: error.message,
                  }
                : m
            )
          );
        },
      });
    },
    [apiKey, modelId, systemPrompt, start]
  );

  const sendMessage = useCallback(
    (text: string, attachments: Attachment[]) => {
      setLastError(null);
      const userMessage: ChatMessage = {
        id: newId(),
        role: "user",
        content: text,
        attachments: attachments.map<AttachmentMeta>((a) => ({ name: a.name, mime: a.mime, sizeBytes: a.sizeBytes })),
        timestamp: new Date().toISOString(),
        status: "done",
      };
      attachmentsRef.current.set(userMessage.id, attachments);

      const assistantMessage: ChatMessage = {
        id: newId(),
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
        status: "pending",
      };

      const historyForApi = [...messagesRef.current, userMessage];
      setMessages([...historyForApi, assistantMessage]);
      runCompletion(historyForApi, assistantMessage.id);
    },
    [runCompletion]
  );

  const retryMessage = useCallback(
    (assistantMessageId: string) => {
      setLastError(null);
      const prev = messagesRef.current;
      const idx = prev.findIndex((m) => m.id === assistantMessageId);
      if (idx === -1) return;
      const reset = prev.map((m) =>
        m.id === assistantMessageId ? { ...m, content: "", status: "pending" as const, errorMessage: undefined } : m
      );
      setMessages(reset);
      runCompletion(reset.slice(0, idx), assistantMessageId);
    },
    [runCompletion]
  );

  const continueStopped = useCallback(
    (assistantMessageId: string) => {
      setLastError(null);
      const prev = messagesRef.current;
      const idx = prev.findIndex((m) => m.id === assistantMessageId);
      if (idx === -1) return;
      // The partial content stays in the message; the model receives it as
      // an assistant turn and is asked, via a synthetic follow-up user turn, to continue.
      const continuePrompt: ChatMessage = {
        id: newId(),
        role: "user",
        content: "ادامه بده.",
        timestamp: new Date().toISOString(),
        status: "done",
      };
      const newAssistant: ChatMessage = {
        id: newId(),
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
        status: "pending",
      };
      const historyForApi = [...prev.slice(0, idx + 1), continuePrompt];
      setMessages([...historyForApi, newAssistant]);
      runCompletion(historyForApi, newAssistant.id);
    },
    [runCompletion]
  );

  const clearConversation = useCallback(() => {
    stop();
    setMessages([]);
    setSystemPrompt("");
    setTotals(ZERO_USAGE);
    setLastError(null);
    attachmentsRef.current.clear();
    clearStoredConversation();
  }, [stop]);

  const loadFromExport = useCallback(
    (data: { systemPrompt: string; messages: ChatMessage[]; totals: Usage }) => {
      setSystemPrompt(data.systemPrompt);
      setMessages(data.messages);
      setTotals(data.totals);
      attachmentsRef.current.clear();
    },
    []
  );

  return {
    messages,
    systemPrompt,
    setSystemPrompt,
    totals,
    isStreaming,
    lastError,
    sendMessage,
    stop,
    retryMessage,
    continueStopped,
    clearConversation,
    loadFromExport,
    attachmentsRef,
  };
}
