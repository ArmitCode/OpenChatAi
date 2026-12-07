"use client";

import { useCallback, useEffect, useState } from "react";
import { validateApiKey } from "@/lib/openrouter";
import { clearApiKey, loadApiKey, saveApiKey } from "@/lib/storage";
import type { AppError, KeyStorageMode } from "@/lib/types";

interface UseApiKeyState {
  apiKey: string | null;
  storageMode: KeyStorageMode;
  creditInfo: { limitRemaining: number | null; usage: number | null } | null;
  status: "idle" | "checking" | "ready" | "needs-key";
  error: AppError | null;
}

export function useApiKey() {
  const [state, setState] = useState<UseApiKeyState>({
    apiKey: null,
    storageMode: "memory",
    creditInfo: null,
    status: "idle",
    error: null,
  });

  // On mount, try to restore a previously persisted key (session/persistent modes only —
  // "memory" mode never survives a reload by design).
  useEffect(() => {
    const restored = loadApiKey();
    if (!restored) {
      setState((s) => ({ ...s, status: "needs-key" }));
      return;
    }
    setState((s) => ({ ...s, status: "checking" }));
    validateApiKey(restored.key)
      .then((result) => {
        if (!result.valid) {
          clearApiKey();
          setState((s) => ({ ...s, status: "needs-key", apiKey: null }));
          return;
        }
        setState((s) => ({
          ...s,
          apiKey: restored.key,
          storageMode: restored.mode,
          creditInfo: { limitRemaining: result.limitRemaining, usage: result.usage },
          status: "ready",
        }));
      })
      .catch(() => {
        clearApiKey();
        setState((s) => ({ ...s, status: "needs-key", apiKey: null }));
      });
  }, []);

  const submitKey = useCallback(async (key: string, mode: KeyStorageMode) => {
    setState((s) => ({ ...s, status: "checking", error: null }));
    try {
      const result = await validateApiKey(key);
      if (!result.valid) {
        setState((s) => ({
          ...s,
          status: "needs-key",
          error: { kind: "unauthorized", message: "کلید API نامعتبر است. لطفاً دوباره بررسی کنید.", retryable: false },
        }));
        return;
      }
      saveApiKey(key, mode);
      setState({
        apiKey: key,
        storageMode: mode,
        creditInfo: { limitRemaining: result.limitRemaining, usage: result.usage },
        status: "ready",
        error: null,
      });
    } catch (err) {
      setState((s) => ({ ...s, status: "needs-key", error: err as AppError }));
    }
  }, []);

  const clearKey = useCallback(() => {
    clearApiKey();
    setState({ apiKey: null, storageMode: "memory", creditInfo: null, status: "needs-key", error: null });
  }, []);

  const refreshCredit = useCallback(async () => {
    if (!state.apiKey) return;
    try {
      const result = await validateApiKey(state.apiKey);
      if (result.valid) {
        setState((s) => ({ ...s, creditInfo: { limitRemaining: result.limitRemaining, usage: result.usage } }));
      }
    } catch {
      // silent — credit display is best-effort and not critical to chat function
    }
  }, [state.apiKey]);

  return { ...state, submitKey, clearKey, refreshCredit };
}
