"use client";

import { useEffect, useMemo, useState } from "react";
import { listModels } from "@/lib/openrouter";
import type { AppError, OpenRouterModel } from "@/lib/types";

export type ModelSortKey = "default" | "context-desc" | "price-asc";

export function useModelCatalog(apiKey: string | null) {
  const [models, setModels] = useState<OpenRouterModel[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [error, setError] = useState<AppError | null>(null);
  const [search, setSearch] = useState("");
  const [providerFilter, setProviderFilter] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<ModelSortKey>("default");

  useEffect(() => {
    if (!apiKey) return;
    let cancelled = false;
    setStatus("loading");
    listModels(apiKey)
      .then((result) => {
        if (cancelled) return;
        setModels(result);
        setStatus("ready");
      })
      .catch((err: AppError) => {
        if (cancelled) return;
        setError(err);
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [apiKey]);

  const providers = useMemo(
    () => Array.from(new Set(models.map((m) => m.provider))).sort(),
    [models]
  );

  const filteredModels = useMemo(() => {
    let result = models;
    if (providerFilter) {
      result = result.filter((m) => m.provider === providerFilter);
    }
    if (search.trim().length > 0) {
      const needle = search.trim().toLowerCase();
      result = result.filter(
        (m) => m.id.toLowerCase().includes(needle) || m.name.toLowerCase().includes(needle)
      );
    }
    const sorted = [...result];
    if (sortKey === "context-desc") {
      sorted.sort((a, b) => b.contextLength - a.contextLength);
    } else if (sortKey === "price-asc") {
      sorted.sort((a, b) => a.pricing.prompt - b.pricing.prompt);
    }
    return sorted;
  }, [models, providerFilter, search, sortKey]);

  return {
    models,
    filteredModels,
    providers,
    status,
    error,
    search,
    setSearch,
    providerFilter,
    setProviderFilter,
    sortKey,
    setSortKey,
  };
}
