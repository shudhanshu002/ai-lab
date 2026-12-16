import { History, Layers } from "lucide-react";
import type { HealthResponse } from "../types/prompt";

interface HeaderProps {
  health: HealthResponse | null;
  healthOffline: boolean;
  historyCount: number;
  onOpenHistory: () => void;
}

export function Header({
  health,
  healthOffline,
  historyCount,
  onOpenHistory,
}: HeaderProps) {
  let dotClass = "engine-dot";
  let statusText = "Connecting...";

  if (healthOffline) {
    dotClass = "engine-dot offline";
    statusText = "Backend offline";
  } else if (health) {
    dotClass = health.provider_configured
      ? "engine-dot ok"
      : "engine-dot degraded";
    statusText = health.provider_configured
      ? health.model === "gemini-3.1-flash-lite" ? "Gemini 3.1 Flash-Lite" : health.model
      : `${health.provider} key missing`;
  }

  return (
    <header className="topbar">
      <div className="container topbar-inner">
        <span className="brand-link"><Layers aria-hidden="true" size={28} strokeWidth={2.6} />PromptForge</span>

        <div className="topbar-right">
          <span className="engine-status" title="Active inference backend">
            <span className={dotClass} aria-hidden="true" />
            <span>{statusText}</span>
          </span>

          <button
            type="button"
            className="btn-subtle"
            onClick={onOpenHistory}
            aria-label="Open saved prompt history"
          >
            <History size={14} />
            <span>History{historyCount > 0 && ` (${historyCount})`}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
