"use client";

import { ChangeEvent, useRef } from "react";
import { Camera, FileText, Image as ImageIcon, Paperclip, X } from "lucide-react";
import { MAX_ATTACHMENTS, fileToAttachment, validateFileBasics, FileValidationError } from "@/lib/files";
import type { Attachment } from "@/lib/types";
import { useToast } from "./ui/Toast";

interface FileAttachmentPickerProps {
  attachments: Attachment[];
  onChange: (attachments: Attachment[]) => void;
  disabled?: boolean;
}

export function FileAttachmentPicker({ attachments, onChange, disabled }: FileAttachmentPickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();

  async function handleFiles(fileList: FileList | null) {
    if (!fileList) return;
    const next = [...attachments];
    for (const file of Array.from(fileList)) {
      try {
        validateFileBasics(file, next.length);
        const attachment = await fileToAttachment(file);
        next.push(attachment);
      } catch (err) {
        const message = err instanceof FileValidationError ? err.message : "بارگذاری فایل ناموفق بود.";
        showToast(message, "error");
      }
    }
    onChange(next);
  }

  function removeAt(index: number) {
    onChange(attachments.filter((_, i) => i !== index));
  }

  return (
    <div>
      {attachments.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {attachments.map((a, i) => (
            <li
              key={`${a.name}-${i}`}
              className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-800"
            >
              {a.kind === "image" ? <ImageIcon size={13} /> : <FileText size={13} />}
              <span className="max-w-[9rem] truncate">{a.name}</span>
              <button
                type="button"
                aria-label={`حذف پیوست ${a.name}`}
                onClick={() => removeAt(i)}
                className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              >
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={disabled || attachments.length >= MAX_ATTACHMENTS}
          onClick={() => fileInputRef.current?.click()}
          aria-label="افزودن فایل"
          className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 disabled:opacity-40 dark:text-neutral-400 dark:hover:bg-neutral-800"
        >
          <Paperclip size={18} />
        </button>
        <button
          type="button"
          disabled={disabled || attachments.length >= MAX_ATTACHMENTS}
          onClick={() => cameraInputRef.current?.click()}
          aria-label="گرفتن عکس با دوربین"
          className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 disabled:opacity-40 dark:text-neutral-400 dark:hover:bg-neutral-800 sm:hidden"
        >
          <Camera size={18} />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain,.md,.txt,.csv,application/json"
          className="hidden"
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            void handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            void handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
