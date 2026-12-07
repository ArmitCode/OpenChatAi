"use client";

import { ChangeEvent, useRef, useState } from "react";
import { Download, Trash2, Upload } from "lucide-react";
import { Modal } from "./ui/Modal";
import { Button } from "./ui/Button";
import { useToast } from "./ui/Toast";
import type { UiPrefs } from "@/lib/storage";

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
  systemPrompt: string;
  onSystemPromptChange: (v: string) => void;
  uiPrefs: UiPrefs;
  onUiPrefsChange: (prefs: UiPrefs) => void;
  onExport: (includeAttachmentData: boolean) => void;
  onImport: (file: File) => void;
  onClearConversation: () => void;
  onResetApp: () => void;
}

export function SettingsPanel({
  open,
  onClose,
  systemPrompt,
  onSystemPromptChange,
  uiPrefs,
  onUiPrefsChange,
  onExport,
  onImport,
  onClearConversation,
  onResetApp,
}: SettingsPanelProps) {
  const [includeAttachmentData, setIncludeAttachmentData] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();

  function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.type !== "application/json" && !file.name.endsWith(".json")) {
      showToast("فایل انتخاب‌شده باید با فرمت JSON باشد.", "error");
      return;
    }
    onImport(file);
  }

  return (
    <Modal open={open} title="تنظیمات" onClose={onClose}>
      <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
        <section>
          <h3 className="mb-1.5 text-sm font-semibold text-neutral-800 dark:text-neutral-200">پیام سیستمی</h3>
          <textarea
            value={systemPrompt}
            onChange={(e) => onSystemPromptChange(e.target.value)}
            rows={3}
            placeholder="دستورالعمل‌هایی برای رفتار مدل (اختیاری)…"
            aria-label="پیام سیستمی"
            className="w-full resize-y rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
          />
        </section>

        <section>
          <h3 className="mb-1.5 text-sm font-semibold text-neutral-800 dark:text-neutral-200">ظاهر و رفتار</h3>
          <div className="space-y-2 text-sm">
            <label className="flex items-center justify-between">
              <span>تم</span>
              <select
                value={uiPrefs.theme}
                onChange={(e) => onUiPrefsChange({ ...uiPrefs, theme: e.target.value as UiPrefs["theme"] })}
                className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              >
                <option value="system">پیرو سیستم</option>
                <option value="light">روشن</option>
                <option value="dark">تیره</option>
              </select>
            </label>
            <label className="flex items-center justify-between">
              <span>اسکرول خودکار</span>
              <input
                type="checkbox"
                checked={uiPrefs.autoScroll}
                onChange={(e) => onUiPrefsChange({ ...uiPrefs, autoScroll: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between">
              <span>نمایش Markdown برای پاسخ‌ها</span>
              <input
                type="checkbox"
                checked={uiPrefs.renderMarkdown}
                onChange={(e) => onUiPrefsChange({ ...uiPrefs, renderMarkdown: e.target.checked })}
              />
            </label>
          </div>
        </section>

        <section>
          <h3 className="mb-1.5 text-sm font-semibold text-neutral-800 dark:text-neutral-200">ذخیره و بازیابی گفتگو</h3>
          <label className="mb-2 flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
            <input
              type="checkbox"
              checked={includeAttachmentData}
              onChange={(e) => setIncludeAttachmentData(e.target.checked)}
            />
            شامل‌کردن داده‌ی کامل پیوست‌ها در خروجی (حجم فایل بیشتر می‌شود)
          </label>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => onExport(includeAttachmentData)}>
              <Download size={14} /> ذخیره‌ی گفتگو
            </Button>
            <Button variant="secondary" size="sm" onClick={() => importInputRef.current?.click()}>
              <Upload size={14} /> بارگذاری گفتگو
            </Button>
            <input ref={importInputRef} type="file" accept="application/json" className="hidden" onChange={handleImportFile} />
          </div>
        </section>

        <section className="border-t border-neutral-200 pt-4 dark:border-neutral-800">
          <h3 className="mb-1.5 text-sm font-semibold text-red-600 dark:text-red-400">عملیات حساس</h3>
          <div className="flex flex-col gap-2">
            {!confirmClear ? (
              <Button variant="secondary" size="sm" onClick={() => setConfirmClear(true)}>
                <Trash2 size={14} /> پاک‌کردن گفتگوی فعلی
              </Button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span>مطمئنید؟ این عمل قابل بازگشت نیست.</span>
                <Button size="sm" variant="danger" onClick={() => { setConfirmClear(false); onClearConversation(); }}>
                  بله، پاک کن
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmClear(false)}>
                  انصراف
                </Button>
              </div>
            )}

            {!confirmReset ? (
              <Button variant="danger" size="sm" onClick={() => setConfirmReset(true)}>
                <Trash2 size={14} /> بازنشانی کامل برنامه (حذف کلید، گفتگو و تنظیمات)
              </Button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span>همه‌ی داده‌های محلی حذف می‌شوند. مطمئنید؟</span>
                <Button size="sm" variant="danger" onClick={() => { setConfirmReset(false); onResetApp(); }}>
                  بله، همه را حذف کن
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>
                  انصراف
                </Button>
              </div>
            )}
          </div>
        </section>
      </div>
    </Modal>
  );
}
