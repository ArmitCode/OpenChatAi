"use client";

import { FormEvent, useId, useState } from "react";
import { Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import type { AppError, KeyStorageMode } from "@/lib/types";

interface StorageModeOption {
  mode: KeyStorageMode;
  title: string;
  description: string;
}

const STORAGE_OPTIONS: StorageModeOption[] = [
  { mode: "memory", title: "فقط در حافظه", description: "امن‌ترین حالت. با رفرش صفحه پاک می‌شود و هرگز روی دیسک نوشته نمی‌شود." },
  { mode: "session", title: "نشست (Session)", description: "تا بسته‌شدن این تب باقی می‌ماند؛ با رفرش صفحه از بین نمی‌رود." },
  { mode: "persistent", title: "دائمی", description: "پس از بستن مرورگر هم باقی می‌ماند. روی دستگاه‌های مشترک توصیه نمی‌شود." },
];

interface ApiKeyFormProps {
  onSubmit: (key: string, mode: KeyStorageMode) => void;
  isChecking: boolean;
  error: AppError | null;
}

export function ApiKeyForm({ onSubmit, isChecking, error }: ApiKeyFormProps) {
  const [key, setKey] = useState("");
  const [mode, setMode] = useState<KeyStorageMode>("memory");
  const [showKey, setShowKey] = useState(false);
  const inputId = useId();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (key.trim().length === 0) return;
    onSubmit(key.trim(), mode);
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-neutral-50 px-4 py-10 dark:bg-neutral-950">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mb-5 flex items-center gap-2">
          <KeyRound className="text-blue-600" size={24} />
          <h1 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">اتصال با کلید OpenRouter شما</h1>
        </div>

        <p className="mb-5 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
          این برنامه کلید API شما را فقط در مرورگرتان نگه می‌دارد. همه‌ی درخواست‌ها مستقیماً از مرورگر شما به
          OpenRouter ارسال می‌شود و هیچ سروری کلید شما را نمی‌بیند.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-neutral-800 dark:text-neutral-200">
            کلید API
          </label>
          <div className="relative mb-4">
            <Input
              id={inputId}
              type={showKey ? "text" : "password"}
              autoComplete="off"
              spellCheck={false}
              placeholder="sk-or-v1-..."
              value={key}
              onChange={(e) => setKey(e.target.value)}
              className="pl-10"
              aria-describedby={error ? `${inputId}-error` : undefined}
              aria-invalid={Boolean(error)}
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? "پنهان‌کردن کلید" : "نمایش کلید"}
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {error && (
            <p id={`${inputId}-error`} role="alert" className="mb-4 text-sm text-red-600 dark:text-red-400">
              {error.message}
            </p>
          )}

          <fieldset className="mb-5">
            <legend className="mb-2 text-sm font-medium text-neutral-800 dark:text-neutral-200">
              نحوه‌ی ذخیره‌سازی کلید
            </legend>
            <div className="space-y-2">
              {STORAGE_OPTIONS.map((opt) => (
                <label
                  key={opt.mode}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-sm transition-colors ${
                    mode === opt.mode
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30"
                      : "border-neutral-200 dark:border-neutral-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="storage-mode"
                    className="mt-0.5"
                    checked={mode === opt.mode}
                    onChange={() => setMode(opt.mode)}
                  />
                  <span>
                    <span className="block font-medium text-neutral-900 dark:text-neutral-100">{opt.title}</span>
                    <span className="block text-neutral-500 dark:text-neutral-400">{opt.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <Button type="submit" className="w-full" disabled={isChecking || key.trim().length === 0}>
            {isChecking ? "در حال بررسی…" : "اتصال"}
          </Button>
        </form>

        <div className="mt-5 flex items-start gap-2 rounded-lg bg-neutral-50 p-3 text-xs text-neutral-500 dark:bg-neutral-800/60 dark:text-neutral-400">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-green-600" />
          <span>کلید شما هرگز به سرور این برنامه ارسال نمی‌شود؛ فقط در مرورگر شما ذخیره و مستقیماً به OpenRouter فرستاده می‌شود.</span>
        </div>
      </div>
    </div>
  );
}
