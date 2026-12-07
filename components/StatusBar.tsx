"use client";

import type { Usage } from "@/lib/types";

interface StatusBarProps {
  totals: Usage;
  creditRemaining: number | null;
}

function formatUsd(value: number): string {
  return `$${value.toFixed(4)}`;
}

export function StatusBar({ totals, creditRemaining }: StatusBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[11px] text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900/60 dark:text-neutral-400 sm:px-6">
      <span>توکن‌های این نشست: {totals.promptTokens + totals.completionTokens}</span>
      <span>هزینه‌ی این نشست: {formatUsd(totals.totalCost)}</span>
      {creditRemaining !== null && <span>اعتبار باقی‌مانده: {formatUsd(creditRemaining)}</span>}
    </div>
  );
}
