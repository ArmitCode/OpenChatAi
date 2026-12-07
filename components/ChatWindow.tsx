"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, Sparkles } from "lucide-react";
import { MessageBubble } from "./MessageBubble";
import type { ChatMessage } from "@/lib/types";

const SUGGESTED_PROMPTS = [
  "یک خلاصه‌ی سه‌خطی از نظریه‌ی نسبیت بنویس.",
  "یک تابع پایتون برای مرتب‌سازی سریع بنویس.",
  "ایده‌هایی برای یک پست وبلاگ درباره‌ی بهره‌وری بده.",
];

interface ChatWindowProps {
  messages: ChatMessage[];
  renderMarkdown: boolean;
  onRetry: (id: string) => void;
  onContinue: (id: string) => void;
  onSuggestedPrompt: (text: string) => void;
}

export function ChatWindow({ messages, renderMarkdown, onRetry, onContinue, onSuggestedPrompt }: ChatWindowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [showJump, setShowJump] = useState(false);

  useEffect(() => {
    if (autoScroll) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, autoScroll]);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 80;
    setAutoScroll(nearBottom);
    setShowJump(!nearBottom);
  }

  const streamingText = messages.find((m) => m.status === "streaming")?.content ?? "";

  return (
    <div className="relative flex-1 overflow-hidden">
      <div ref={scrollRef} onScroll={handleScroll} className="h-full overflow-y-auto px-3 py-4 sm:px-6">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <Sparkles className="text-blue-500" size={32} />
            <div>
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">گفتگو را شروع کنید</p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">یکی از پیشنهادها را امتحان کنید یا پیام خود را بنویسید.</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSuggestedPrompt(prompt)}
                  className="rounded-full border border-neutral-200 px-3 py-1.5 text-xs text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            {messages
              .filter((m) => m.role !== "system")
              .map((m) => (
                <MessageBubble key={m.id} message={m} renderMarkdown={renderMarkdown} onRetry={onRetry} onContinue={onContinue} />
              ))}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Screen readers get a single polite live region updated as tokens stream in,
          instead of one announcement per MessageBubble re-render. */}
      <div aria-live="polite" className="sr-only">
        {streamingText}
      </div>

      {showJump && (
        <button
          type="button"
          onClick={() => {
            setAutoScroll(true);
            setShowJump(false);
            bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
          }}
          className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-neutral-900 px-3 py-1.5 text-xs text-white shadow-lg dark:bg-neutral-100 dark:text-neutral-900"
        >
          <ArrowDown size={13} /> رفتن به آخرین پیام
        </button>
      )}
    </div>
  );
}
