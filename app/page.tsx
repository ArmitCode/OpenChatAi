"use client";

import { useEffect, useMemo, useState } from "react";
import { ApiKeyForm } from "@/components/ApiKeyForm";
import { ChatHeader } from "@/components/ChatHeader";
import { ChatWindow } from "@/components/ChatWindow";
import { Composer } from "@/components/Composer";
import { ModelSelector } from "@/components/ModelSelector";
import { SettingsPanel } from "@/components/SettingsPanel";
import { StatusBar } from "@/components/StatusBar";
import { useToast } from "@/components/ui/Toast";
import { useApiKey } from "@/hooks/useApiKey";
import { useChat } from "@/hooks/useChat";
import { useModelCatalog } from "@/hooks/useModelCatalog";
import { buildExport, downloadExport, parseImportedConversation, SchemaMismatchError } from "@/lib/export";
import { loadSelectedModel, loadUiPrefs, saveSelectedModel, saveUiPrefs, resetAllAppData, type UiPrefs } from "@/lib/storage";
import type { ChatMessage } from "@/lib/types";

export default function Home() {
  const apiKeyState = useApiKey();
  const catalog = useModelCatalog(apiKeyState.apiKey);
  const [modelId, setModelId] = useState<string | null>(null);
  const chat = useChat(apiKeyState.apiKey, modelId);
  const { showToast } = useToast();

  const [modelSelectorOpen, setModelSelectorOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [uiPrefs, setUiPrefs] = useState<UiPrefs>({ theme: "system", autoScroll: true, renderMarkdown: true });

  // Restore the last-used model and UI preferences once, on first mount.
  useEffect(() => {
    setModelId(loadSelectedModel());
    setUiPrefs(loadUiPrefs());
  }, []);

  // Open the model picker automatically the first time a key is validated
  // and no model has been chosen yet.
  useEffect(() => {
    if (apiKeyState.status === "ready" && !modelId && catalog.status === "ready") {
      setModelSelectorOpen(true);
    }
  }, [apiKeyState.status, modelId, catalog.status]);

  useEffect(() => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = uiPrefs.theme === "dark" || (uiPrefs.theme === "system" && prefersDark);
    root.classList.toggle("dark", isDark);
  }, [uiPrefs.theme]);

  useEffect(() => {
    if (chat.lastError) {
      showToast(chat.lastError.message, "error");
      if (chat.lastError.kind === "unauthorized") {
        apiKeyState.clearKey();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat.lastError]);

  // Keep the header's remaining-credit figure current after every completed
  // response, since each one has just spent some of that balance.
  useEffect(() => {
    void apiKeyState.refreshCredit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat.totals]);

  const currentModel = useMemo(() => catalog.models.find((m) => m.id === modelId) ?? null, [catalog.models, modelId]);

  function handleSelectModel(id: string) {
    setModelId(id);
    saveSelectedModel(id);
  }

  function handleUiPrefsChange(next: UiPrefs) {
    setUiPrefs(next);
    saveUiPrefs(next);
  }

  function handleExport(includeAttachmentData: boolean) {
    const attachmentsByMessageId = new Map(chat.attachmentsRef.current);
    const data = buildExport({
      modelId,
      systemPrompt: chat.systemPrompt,
      messages: chat.messages,
      attachmentsByMessageId,
      totals: chat.totals,
      includeAttachmentData,
    });
    downloadExport(data);
    showToast("فایل گفتگو دانلود شد.", "success");
  }

  async function handleImport(file: File) {
    try {
      const text = await file.text();
      const parsed = parseImportedConversation(text);
      const restoredMessages: ChatMessage[] = parsed.messages.map((m, i) => ({
        id: `imported-${i}-${Date.now()}`,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        usage: m.usage,
        attachments: m.attachments?.map(({ name, mime, sizeBytes }) => ({ name, mime, sizeBytes })),
        status: "done",
      }));
      chat.loadFromExport({ systemPrompt: parsed.systemPrompt, messages: restoredMessages, totals: parsed.totals });
      if (parsed.modelId) {
        handleSelectModel(parsed.modelId);
      }
      showToast("گفتگو با موفقیت بارگذاری شد.", "success");
    } catch (err) {
      const message = err instanceof SchemaMismatchError ? err.message : "بارگذاری فایل ناموفق بود.";
      showToast(message, "error");
    }
  }

  function handleResetApp() {
    chat.clearConversation();
    resetAllAppData();
    apiKeyState.clearKey();
    setModelId(null);
    showToast("همه‌ی داده‌های محلی حذف شدند.", "success");
  }

  if (apiKeyState.status === "idle" || apiKeyState.status === "checking") {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-neutral-500 dark:text-neutral-400">
        در حال بررسی کلید API…
      </div>
    );
  }

  if (apiKeyState.status === "needs-key") {
    return <ApiKeyForm onSubmit={apiKeyState.submitKey} isChecking={false} error={apiKeyState.error} />;
  }

  return (
    <div className="flex h-dvh flex-col">
      <ChatHeader
        modelId={modelId}
        onChangeModel={() => setModelSelectorOpen(true)}
        onClearKey={apiKeyState.clearKey}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <ChatWindow
        messages={chat.messages}
        renderMarkdown={uiPrefs.renderMarkdown}
        onRetry={chat.retryMessage}
        onContinue={chat.continueStopped}
        onSuggestedPrompt={(prompt) => chat.sendMessage(prompt, [])}
      />

      <StatusBar totals={chat.totals} creditRemaining={apiKeyState.creditInfo?.limitRemaining ?? null} />

      <Composer
        onSend={chat.sendMessage}
        isStreaming={chat.isStreaming}
        onStop={chat.stop}
        modelModalities={currentModel?.inputModalities ?? ["text"]}
        disabled={!modelId}
      />

      <footer className="border-t border-neutral-100 px-3 py-1.5 text-center text-[11px] text-neutral-400 dark:border-neutral-900 dark:text-neutral-600">
        <a href="https://openrouter.ai" target="_blank" rel="noreferrer" className="hover:underline">
          قدرت‌گرفته از OpenRouter
        </a>
      </footer>

      <ModelSelector
        open={modelSelectorOpen}
        onClose={() => setModelSelectorOpen(false)}
        onSelect={handleSelectModel}
        filteredModels={catalog.filteredModels}
        providers={catalog.providers}
        status={catalog.status}
        search={catalog.search}
        onSearchChange={catalog.setSearch}
        providerFilter={catalog.providerFilter}
        onProviderFilterChange={catalog.setProviderFilter}
        sortKey={catalog.sortKey}
        onSortKeyChange={catalog.setSortKey}
      />

      <SettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        systemPrompt={chat.systemPrompt}
        onSystemPromptChange={chat.setSystemPrompt}
        uiPrefs={uiPrefs}
        onUiPrefsChange={handleUiPrefsChange}
        onExport={handleExport}
        onImport={handleImport}
        onClearConversation={chat.clearConversation}
        onResetApp={handleResetApp}
      />
    </div>
  );
}
