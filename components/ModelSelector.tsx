"use client";

import { useEffect, useRef } from "react";
import { FileText, Image as ImageIcon, Search, Type } from "lucide-react";
import { Modal } from "./ui/Modal";
import { Input } from "./ui/Input";
import type { ModelSortKey } from "@/hooks/useModelCatalog";
import type { OpenRouterModel } from "@/lib/types";

interface ModelSelectorProps {
  open: boolean;
  onClose: () => void;
  onSelect: (modelId: string) => void;
  filteredModels: OpenRouterModel[];
  providers: string[];
  status: "idle" | "loading" | "ready" | "error";
  search: string;
  onSearchChange: (v: string) => void;
  providerFilter: string | null;
  onProviderFilterChange: (v: string | null) => void;
  sortKey: ModelSortKey;
  onSortKeyChange: (v: ModelSortKey) => void;
}

function formatPrice(perTokenUsd: number): string {
  const per1M = perTokenUsd * 1_000_000;
  if (per1M === 0) return "رایگان";
  return `$${per1M.toFixed(2)} / ۱M توکن`;
}

function ModalityBadges({ modalities }: { modalities: string[] }) {
  return (
    <div className="flex gap-1">
      {modalities.includes("text") && (
        <span title="متن" className="rounded bg-neutral-100 p-1 text-neutral-500 dark:bg-neutral-800">
          <Type size={12} />
        </span>
      )}
      {modalities.includes("image") && (
        <span title="تصویر" className="rounded bg-neutral-100 p-1 text-neutral-500 dark:bg-neutral-800">
          <ImageIcon size={12} />
        </span>
      )}
      {modalities.includes("file") && (
        <span title="فایل" className="rounded bg-neutral-100 p-1 text-neutral-500 dark:bg-neutral-800">
          <FileText size={12} />
        </span>
      )}
    </div>
  );
}

export function ModelSelector({
  open,
  onClose,
  onSelect,
  filteredModels,
  providers,
  status,
  search,
  onSearchChange,
  providerFilter,
  onProviderFilterChange,
  sortKey,
  onSortKeyChange,
}: ModelSelectorProps) {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) searchRef.current?.focus();
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} title="انتخاب مدل">
      <div className="mb-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <Input
            ref={searchRef}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="جستجوی نام یا شناسه‌ی مدل…"
            aria-label="جستجوی مدل"
            className="pr-9"
          />
        </div>
        <select
          aria-label="ترتیب نمایش"
          value={sortKey}
          onChange={(e) => onSortKeyChange(e.target.value as ModelSortKey)}
          className="rounded-lg border border-neutral-300 bg-white px-2 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
        >
          <option value="default">پیش‌فرض</option>
          <option value="context-desc">بیشترین طول کانتکست</option>
          <option value="price-asc">ارزان‌ترین قیمت</option>
        </select>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="فیلتر بر اساس ارائه‌دهنده">
        <button
          type="button"
          onClick={() => onProviderFilterChange(null)}
          className={`rounded-full px-2.5 py-1 text-xs ${
            providerFilter === null
              ? "bg-blue-600 text-white"
              : "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
          }`}
        >
          همه
        </button>
        {providers.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onProviderFilterChange(p)}
            className={`rounded-full px-2.5 py-1 text-xs ${
              providerFilter === p
                ? "bg-blue-600 text-white"
                : "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="max-h-96 overflow-y-auto rounded-lg border border-neutral-200 dark:border-neutral-800">
        {status === "loading" &&
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse border-b border-neutral-100 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-800/50" />
          ))}

        {status === "error" && (
          <p className="p-4 text-sm text-red-600 dark:text-red-400">فهرست مدل‌ها دریافت نشد. دوباره تلاش کنید.</p>
        )}

        {status === "ready" && filteredModels.length === 0 && (
          <p className="p-4 text-sm text-neutral-500 dark:text-neutral-400">هیچ مدلی با این فیلتر پیدا نشد.</p>
        )}

        {status === "ready" &&
          filteredModels.map((model) => (
            <button
              key={model.id}
              type="button"
              onClick={() => {
                onSelect(model.id);
                onClose();
              }}
              className="flex w-full items-center justify-between gap-3 border-b border-neutral-100 p-3 text-right last:border-b-0 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/60"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">{model.name}</span>
                  <ModalityBadges modalities={model.inputModalities} />
                </div>
                <div className="mt-0.5 truncate text-xs text-neutral-500 dark:text-neutral-400">{model.id}</div>
              </div>
              <div className="shrink-0 text-left text-xs text-neutral-500 dark:text-neutral-400">
                <div>{model.contextLength.toLocaleString("fa-IR")} توکن</div>
                <div>{formatPrice(model.pricing.prompt)}</div>
              </div>
            </button>
          ))}
      </div>
    </Modal>
  );
}
