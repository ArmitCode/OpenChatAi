"use client";

import { KeyboardEvent, useEffect, useRef, useState } from "react";
import { Send, Square } from "lucide-react";
import { FileAttachmentPicker } from "./FileAttachmentPicker";
import { Button } from "./ui/Button";
import { modelSupportsAttachment } from "@/lib/files";
import type { Attachment } from "@/lib/types";
import { useToast } from "./ui/Toast";

interface ComposerProps {
  onSend: (text: string, attachments: Attachment[]) => void;
  isStreaming: boolean;
  onStop: () => void;
  modelModalities: string[];
  disabled?: boolean;
}

export function Composer({ onSend, isStreaming, onStop, modelModalities, disabled }: ComposerProps) {
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { showToast } = useToast();

  // "Esc to stop generation" should work regardless of which element has focus,
  // not only while the textarea itself is focused.
  useEffect(() => {
    if (!isStreaming) return;
    function onKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") onStop();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isStreaming, onStop]);

  function resetHeight() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }

  function handleSend() {
    const trimmed = text.trim();
    if (trimmed.length === 0 && attachments.length === 0) return;

    const unsupported = attachments.filter((a) => !modelSupportsAttachment(modelModalities, a.kind));
    if (unsupported.length > 0) {
      showToast(
        `مدل انتخاب‌شده از این نوع پیوست (${unsupported.map((a) => a.name).join("، ")}) پشتیبانی نمی‌کند. لطفاً پیوست را حذف کنید یا مدل دیگری انتخاب کنید.`,
        "error"
      );
      return;
    }

    onSend(trimmed, attachments);
    setText("");
    setAttachments([]);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.focus();
      }
    });
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Escape is handled globally (see the effect above) so it stops generation
    // no matter where focus is; this handler only needs to cover Enter-to-send.
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="border-t border-neutral-200 bg-white px-3 py-3 dark:border-neutral-800 dark:bg-neutral-900 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <FileAttachmentPicker attachments={attachments} onChange={setAttachments} disabled={disabled} />
        <div className="mt-1 flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              resetHeight();
            }}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder="پیام خود را بنویسید… (Enter برای ارسال، Shift+Enter برای خط جدید)"
            aria-label="متن پیام"
            rows={1}
            className="max-h-[200px] flex-1 resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
          />
          {isStreaming ? (
            <Button type="button" variant="danger" onClick={onStop} aria-label="توقف تولید پاسخ (Esc)">
              <Square size={16} />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={handleSend}
              disabled={disabled || (text.trim().length === 0 && attachments.length === 0)}
              aria-label="ارسال پیام (Enter)"
            >
              <Send size={16} />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
