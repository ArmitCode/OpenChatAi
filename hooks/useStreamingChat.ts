"use client";

import { useCallback, useRef, useState } from "react";
import { streamChatCompletion } from "@/lib/openrouter";
import type { AppError, Usage } from "@/lib/types";

type ApiMessage = Parameters<typeof streamChatCompletion>[2][number];

interface RunArgs {
  apiKey: string;
  modelId: string;
  apiMessages: ApiMessage[];
  onToken: (deltaText: string) => void;
  onUsage: (usage: Usage) => void;
  onDone: () => void;
  onError: (error: AppError) => void;
}

/**
 * Owns the AbortController lifecycle for a single in-flight streaming request
 * so callers never have to manage raw fetch/stream plumbing themselves.
 */
export function useStreamingChat() {
  const [isStreaming, setIsStreaming] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const start = useCallback(async (args: RunArgs) => {
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsStreaming(true);
    try {
      await streamChatCompletion(args.apiKey, args.modelId, args.apiMessages, controller.signal, {
        onToken: args.onToken,
        onUsage: args.onUsage,
        onDone: () => {
          setIsStreaming(false);
          args.onDone();
        },
        onError: (error) => {
          setIsStreaming(false);
          args.onError(error);
        },
      });
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setIsStreaming(false);
      }
    }
  }, []);

  const stop = useCallback(() => {
    controllerRef.current?.abort();
  }, []);

  return { isStreaming, start, stop };
}
