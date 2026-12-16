import { useCallback, useEffect, useState } from "react";
import type { EnhanceRequest, EnhanceResponse, HistoryEntry } from "../types/prompt";

const STORAGE_KEY = "promptforge.history.v1";
const MAX_HISTORY_ITEMS = 40;

function readStorage(): HistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStorage(items: HistoryEntry[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private-mode errors gracefully.
  }
}

export function usePromptHistory() {
  const [entries, setEntries] = useState<HistoryEntry[]>(() => readStorage());

  useEffect(() => {
    writeStorage(entries);
  }, [entries]);

  const addEntry = useCallback(
    (request: EnhanceRequest, response: EnhanceResponse): HistoryEntry => {
      const entry: HistoryEntry = {
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        createdAt: new Date().toISOString(),
        favorite: false,
        request,
        response,
      };
      setEntries((prev) => [entry, ...prev].slice(0, MAX_HISTORY_ITEMS));
      return entry;
    },
    [],
  );

  const toggleFavorite = useCallback((id: string) => {
    setEntries((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, favorite: !item.favorite } : item,
      ),
    );
  }, []);

  const updateEntryResponse = useCallback(
    (id: string, response: EnhanceResponse) => {
      setEntries((prev) =>
        prev.map((item) => (item.id === id ? { ...item, response } : item)),
      );
    },
    [],
  );

  const removeEntry = useCallback((id: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearHistory = useCallback(() => {
    setEntries((prev) => prev.filter((item) => item.favorite));
  }, []);

  return {
    entries,
    addEntry,
    toggleFavorite,
    updateEntryResponse,
    removeEntry,
    clearHistory,
  };
}
