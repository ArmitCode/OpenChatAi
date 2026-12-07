"use client";

import { memo, useState, type ComponentPropsWithoutRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { Check, Copy, Paperclip, RotateCcw, PlayCircle } from "lucide-react";
import type { ChatMessage } from "@/lib/types";

const sanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [...(defaultSchema.attributes?.code ?? []), ["className"]],
    span: [...(defaultSchema.attributes?.span ?? []), ["className"]],
  },
};

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      }}
      aria-label={label}
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-700 dark:hover:text-neutral-200"
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
      {copied ? "کپی شد" : "کپی"}
    </button>
  );
}

interface CodeRendererProps extends ComponentPropsWithoutRef<"code"> {
  // react-markdown/unist pass the source AST node through to custom renderers;
  // it must never be spread onto the real DOM <code> element below.
  node?: unknown;
}

function CodeBlock({ children, className, node: _node, ...rest }: CodeRendererProps) {
  const isBlock = /language-/.test(className ?? "");
  if (!isBlock) {
    return (
      <code className={className} {...rest}>
        {children}
      </code>
    );
  }
  const codeText = String(children).replace(/\n$/, "");
  return (
    <div className="group relative my-2">
      <pre className="overflow-x-auto rounded-lg bg-neutral-900 p-3 text-xs leading-6 dark:bg-black">
        <code className={className}>{children}</code>
      </pre>
      <div className="absolute left-2 top-2 opacity-0 transition-opacity group-hover:opacity-100">
        <CopyButton text={codeText} label="کپی کد" />
      </div>
    </div>
  );
}

function formatCost(usd: number): string {
  if (usd < 0.01 && usd > 0) return `کمتر از ۰.۰۱ سنت`;
  return `$${usd.toFixed(4)}`;
}

interface MessageBubbleProps {
  message: ChatMessage;
  renderMarkdown: boolean;
  onRetry: (id: string) => void;
  onContinue: (id: string) => void;
}

function MessageBubbleImpl({ message, renderMarkdown, onRetry, onContinue }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const time = new Date(message.timestamp).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className={`flex w-full ${isUser ? "justify-start" : "justify-end"}`}>
      <div
        className={`group max-w-[88%] rounded-2xl px-4 py-2.5 sm:max-w-[75%] ${
          isUser
            ? "bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100"
            : "bg-blue-600 text-white"
        }`}
      >
        {message.attachments && message.attachments.length > 0 && (
          <ul className="mb-2 flex flex-wrap gap-1.5">
            {message.attachments.map((a, i) => (
              <li
                key={i}
                className="flex items-center gap-1 rounded-full bg-black/10 px-2 py-0.5 text-xs"
                title={`${a.mime} · ${(a.sizeBytes / 1024).toFixed(0)} کیلوبایت`}
              >
                <Paperclip size={11} />
                {a.name}
              </li>
            ))}
          </ul>
        )}

        {isUser || !renderMarkdown ? (
          <p className="whitespace-pre-wrap break-words text-sm leading-7">{message.content}</p>
        ) : (
          <div className="prose prose-sm prose-invert max-w-none break-words leading-7">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[[rehypeSanitize, sanitizeSchema], rehypeHighlight]}
              components={{ code: CodeBlock }}
            >
              {message.content || (message.status === "pending" ? "…" : "")}
            </ReactMarkdown>
          </div>
        )}

        {message.status === "streaming" && (
          <span className="ms-0.5 inline-block h-4 w-1.5 animate-pulse bg-current align-middle" aria-hidden />
        )}

        {message.status === "error" && (
          <div className="mt-2 flex items-center gap-2 text-xs">
            <span className="text-red-100">{message.errorMessage ?? "خطا در دریافت پاسخ."}</span>
            <button
              type="button"
              onClick={() => onRetry(message.id)}
              className="inline-flex items-center gap-1 rounded-md bg-white/20 px-2 py-1 hover:bg-white/30"
            >
              <RotateCcw size={12} /> تلاش دوباره
            </button>
          </div>
        )}

        {message.status === "stopped" && (
          <div className="mt-2 flex items-center gap-2 text-xs">
            <span className="text-white/80">تولید پاسخ توسط شما متوقف شد.</span>
            <button
              type="button"
              onClick={() => onContinue(message.id)}
              className="inline-flex items-center gap-1 rounded-md bg-white/20 px-2 py-1 hover:bg-white/30"
            >
              <PlayCircle size={12} /> ادامه
            </button>
          </div>
        )}

        <div
          className={`mt-1.5 flex items-center gap-2 text-[11px] ${
            isUser ? "text-neutral-500 dark:text-neutral-400" : "text-blue-100"
          }`}
        >
          <span>{time}</span>
          {message.usage && (
            <span>
              · {message.usage.promptTokens}+{message.usage.completionTokens} توکن · {formatCost(message.usage.totalCost)}
            </span>
          )}
          {!isUser && message.content && (
            <span className="opacity-0 transition-opacity group-hover:opacity-100">
              <CopyButton text={message.content} label="کپی پاسخ" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export const MessageBubble = memo(MessageBubbleImpl);
