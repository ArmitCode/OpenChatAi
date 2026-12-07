"use client";

import { useState } from "react";
import { ChevronDown, KeyRound, Settings, ShieldCheck, X } from "lucide-react";
import { Button } from "./ui/Button";
import { Modal } from "./ui/Modal";

interface ChatHeaderProps {
  modelId: string | null;
  onChangeModel: () => void;
  onClearKey: () => void;
  onOpenSettings: () => void;
}

export function ChatHeader({ modelId, onChangeModel, onClearKey, onOpenSettings }: ChatHeaderProps) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [confirmClearKey, setConfirmClearKey] = useState(false);

  return (
    <div>
      <header className="flex items-center justify-between gap-2 border-b border-neutral-200 bg-white px-3 py-2.5 dark:border-neutral-800 dark:bg-neutral-900 sm:px-6">
        <button
          type="button"
          onClick={onChangeModel}
          className="flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-neutral-800 hover:bg-neutral-100 dark:text-neutral-100 dark:hover:bg-neutral-800"
          aria-haspopup="dialog"
        >
          <span className="truncate">{modelId ?? "انتخاب مدل"}</span>
          <ChevronDown size={14} className="shrink-0" />
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="تنظیمات"
            className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
          >
            <Settings size={17} />
          </button>
          <button
            type="button"
            onClick={() => setConfirmClearKey(true)}
            aria-label="تغییر یا حذف کلید API"
            className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
          >
            <KeyRound size={17} />
          </button>
        </div>
      </header>

      {!bannerDismissed && (
        <div className="flex items-center gap-2 bg-blue-50 px-3 py-2 text-xs text-blue-800 dark:bg-blue-950/40 dark:text-blue-200 sm:px-6">
          <ShieldCheck size={14} className="shrink-0" />
          <span className="flex-1">کلید شما فقط در همین مرورگر ذخیره می‌شود و درخواست‌ها مستقیماً به OpenRouter ارسال می‌شوند.</span>
          <button type="button" onClick={() => setBannerDismissed(true)} aria-label="بستن این پیام">
            <X size={14} />
          </button>
        </div>
      )}

      <Modal open={confirmClearKey} title="حذف کلید API" onClose={() => setConfirmClearKey(false)}>
        <p className="mb-4 text-sm text-neutral-600 dark:text-neutral-400">
          کلید API از این مرورگر پاک خواهد شد و به صفحه‌ی ورود کلید بازمی‌گردید. گفتگوی فعلی حفظ می‌شود. ادامه می‌دهید؟
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmClearKey(false)}>
            انصراف
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setConfirmClearKey(false);
              onClearKey();
            }}
          >
            حذف کلید
          </Button>
        </div>
      </Modal>
    </div>
  );
}
