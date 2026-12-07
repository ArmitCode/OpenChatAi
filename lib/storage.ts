import type { KeyStorageMode } from "./types";

/**
 * All persistence lives behind this module so the rest of the app never
 * touches window.localStorage / sessionStorage directly. Every read/write
 * is wrapped because storage can throw (private browsing, quota, disabled
 * storage) and a thrown error here must never crash the chat.
 */

const KEYS = {
  apiKey: "or-chat:api-key",
  apiKeyMode: "or-chat:api-key-mode",
  selectedModel: "or-chat:selected-model",
  conversation: "or-chat:conversation",
  uiPrefs: "or-chat:ui-prefs",
} as const;

function safeGet(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage: Storage, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemove(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // ignore
  }
}

export function getStoredApiKeyMode(): KeyStorageMode | null {
  const mode = safeGet(window.localStorage, KEYS.apiKeyMode);
  if (mode === "memory" || mode === "session" || mode === "persistent") return mode;
  return null;
}

export function loadApiKey(): { key: string; mode: KeyStorageMode } | null {
  const mode = getStoredApiKeyMode();
  if (mode === "persistent") {
    const key = safeGet(window.localStorage, KEYS.apiKey);
    return key ? { key, mode } : null;
  }
  if (mode === "session") {
    const key = safeGet(window.sessionStorage, KEYS.apiKey);
    return key ? { key, mode } : null;
  }
  return null;
}

export function saveApiKey(key: string, mode: KeyStorageMode): void {
  // Always clear both backing stores first so switching modes never leaves
  // a stale copy of the key behind in the previous storage.
  safeRemove(window.localStorage, KEYS.apiKey);
  safeRemove(window.sessionStorage, KEYS.apiKey);
  safeSet(window.localStorage, KEYS.apiKeyMode, mode);

  if (mode === "persistent") {
    safeSet(window.localStorage, KEYS.apiKey, key);
  } else if (mode === "session") {
    safeSet(window.sessionStorage, KEYS.apiKey, key);
  }
  // "memory" mode: nothing is written to disk; caller keeps it in React state.
}

export function clearApiKey(): void {
  safeRemove(window.localStorage, KEYS.apiKey);
  safeRemove(window.sessionStorage, KEYS.apiKey);
  safeRemove(window.localStorage, KEYS.apiKeyMode);
}

export function loadSelectedModel(): string | null {
  return safeGet(window.localStorage, KEYS.selectedModel);
}

export function saveSelectedModel(modelId: string): void {
  safeSet(window.localStorage, KEYS.selectedModel, modelId);
}

export interface PersistedConversation {
  modelId: string | null;
  systemPrompt: string;
  messages: unknown[];
  totals: { promptTokens: number; completionTokens: number; totalCost: number };
}

export function loadConversation(): PersistedConversation | null {
  const raw = safeGet(window.localStorage, KEYS.conversation);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PersistedConversation;
  } catch {
    return null;
  }
}

export function saveConversation(data: PersistedConversation): void {
  safeSet(window.localStorage, KEYS.conversation, JSON.stringify(data));
}

export function clearConversation(): void {
  safeRemove(window.localStorage, KEYS.conversation);
}

export interface UiPrefs {
  theme: "light" | "dark" | "system";
  autoScroll: boolean;
  renderMarkdown: boolean;
}

const DEFAULT_UI_PREFS: UiPrefs = {
  theme: "system",
  autoScroll: true,
  renderMarkdown: true,
};

export function loadUiPrefs(): UiPrefs {
  const raw = safeGet(window.localStorage, KEYS.uiPrefs);
  if (!raw) return DEFAULT_UI_PREFS;
  try {
    return { ...DEFAULT_UI_PREFS, ...(JSON.parse(raw) as Partial<UiPrefs>) };
  } catch {
    return DEFAULT_UI_PREFS;
  }
}

export function saveUiPrefs(prefs: UiPrefs): void {
  safeSet(window.localStorage, KEYS.uiPrefs, JSON.stringify(prefs));
}

export function resetAllAppData(): void {
  clearApiKey();
  clearConversation();
  safeRemove(window.localStorage, KEYS.selectedModel);
  safeRemove(window.localStorage, KEYS.uiPrefs);
}
