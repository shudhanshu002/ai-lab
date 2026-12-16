import { useEffect, useMemo, useState } from "react";
import { Bookmark, Trash2, X } from "lucide-react";
import type { HistoryEntry, PromptCategory } from "../types/prompt";

interface HistoryDrawerProps {
  open: boolean;
  entries: HistoryEntry[];
  onClose: () => void;
  onLoad: (entry: HistoryEntry) => void;
  onToggleFavorite: (id: string) => void;
  onRemove: (id: string) => void;
  onClearNonFavorites: () => void;
}

export function HistoryDrawer({
  open,
  entries,
  onClose,
  onLoad,
  onToggleFavorite,
  onRemove,
  onClearNonFavorites,
}: HistoryDrawerProps) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | PromptCategory>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((item) => {
      if (favoritesOnly && !item.favorite) return false;
      if (categoryFilter !== "all" && item.request.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.request.raw_prompt.toLowerCase().includes(q) ||
        item.response.variations.some((v) =>
          v.title.toLowerCase().includes(q),
        )
      );
    });
  }, [entries, query, categoryFilter, favoritesOnly]);

  if (!open) return null;

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Prompt history"
      onClick={onClose}
    >
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <span className="col-title">History ({entries.length})</span>
          <div style={{ display: "flex", gap: 10 }}>
            {entries.some((e) => !e.favorite) && (
              <button
                type="button"
                className="link-btn"
                onClick={onClearNonFavorites}
              >
                Clear unsaved
              </button>
            )}
            <button
              type="button"
              className="link-btn"
              onClick={onClose}
              aria-label="Close history"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="drawer-filters">
          <input
            type="search"
            className="flat-input"
            placeholder="Search prompts..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="flat-select"
            style={{ width: 135 }}
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as "all" | PromptCategory)
            }
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            <option value="coding">Coding</option>
            <option value="writing">Writing</option>
            <option value="research">Research</option>
            <option value="image_generation">Image Gen</option>
            <option value="business">Business</option>
          </select>
        </div>

        <div style={{ marginBottom: 10 }}>
          <button
            type="button"
            className="link-btn"
            style={{ color: favoritesOnly ? "var(--accent-sky)" : undefined }}
            onClick={() => setFavoritesOnly((prev) => !prev)}
          >
            <Bookmark size={13} fill={favoritesOnly ? "currentColor" : "none"} />
            <span>Saved only</span>
          </button>
        </div>

        <div className="drawer-list">
          {filtered.length === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: "0.86rem" }}>
              No saved or recent prompts yet.
            </p>
          ) : (
            filtered.map((entry) => (
              <article key={entry.id} className="history-row">
                <div className="history-meta">
                  <span>
                    {entry.request.category} · {entry.request.target_model}
                  </span>
                  <span>{new Date(entry.createdAt).toLocaleDateString()}</span>
                </div>

                <p className="history-text">{entry.request.raw_prompt}</p>

                <div className="history-actions">
                  <button
                    type="button"
                    className="btn-subtle"
                    onClick={() => {
                      onLoad(entry);
                      onClose();
                    }}
                  >
                    Open in editor
                  </button>
                  <div style={{ display: "flex", gap: 10 }}>
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => onToggleFavorite(entry.id)}
                      aria-label={entry.favorite ? "Unsave prompt" : "Save prompt"}
                      style={{
                        color: entry.favorite ? "var(--accent-sky)" : undefined,
                      }}
                    >
                      <Bookmark
                        size={14}
                        fill={entry.favorite ? "currentColor" : "none"}
                      />
                    </button>
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => onRemove(entry.id)}
                      aria-label="Delete history item"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
