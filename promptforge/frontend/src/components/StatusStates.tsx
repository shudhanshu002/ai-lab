import { useEffect, useRef } from "react";
import { AlertCircle, RotateCw, Sparkles } from "lucide-react";

export function LoadingWorkbench() {
  return (
    <div aria-live="polite" aria-busy="true">
      <div className="col-head">
        <h2 className="col-title">Structured Output</h2>
        <span className="col-meta">Synthesizing variations...</span>
      </div>
      <div className="skeleton-stack">
        <div className="skeleton-bar" style={{ height: 28, width: "55%" }} />
        <div className="skeleton-bar" style={{ height: 240, width: "100%" }} />
        <div className="skeleton-bar" style={{ height: 96, width: "100%" }} />
      </div>
    </div>
  );
}

export function EmptyWorkbench() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;

    const ink = ctx.createLinearGradient(0, 0, 1000, 0);
    ink.addColorStop(0, "#609dff00");
    ink.addColorStop(0.18, "#609dff");
    ink.addColorStop(0.44, "#5233e9");
    ink.addColorStop(0.65, "#c34be9");
    ink.addColorStop(0.85, "#ff978c");
    ink.addColorStop(1, "#ff978c00");
    ctx.clearRect(0, 0, 1000, 500);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.35;
    ctx.globalAlpha = 0.68;
    for (let line = 0; line < 88; line++) {
      const t = line / 87;
      ctx.beginPath();
      ctx.moveTo(0, 290 - 115 * t);
      ctx.bezierCurveTo(240, 310 + 380 * t, 245, -170 + 510 * t, 535, 205 + 100 * t);
      ctx.bezierCurveTo(760, 525 - 385 * t, 810, 15 + 210 * t, 1000, 260);
      ctx.stroke();
    }
  }, []);

  return (
    <div className="empty-workbench">
      <div className="col-head">
        <h2 className="col-title"><Sparkles size={19} /> Enhanced prompt</h2>
      </div>
      <div className="empty-body">
        <canvas ref={canvas} width={1000} height={500} aria-hidden="true" />
        <h3>Your variations will appear here</h3>
        <p>Enter a prompt or try an example to compare, edit, and save your results.</p>
      </div>
    </div>
  );
}

interface ErrorBannerProps {
  message: string;
  onRetry?: () => void;
  onDismiss: () => void;
}

export function ErrorBanner({ message, onRetry, onDismiss }: ErrorBannerProps) {
  return (
    <div className="error-line" role="alert">
      <div style={{ display: "flex", gap: 9, alignItems: "center" }}>
        <AlertCircle size={16} style={{ flexShrink: 0 }} />
        <span>{message}</span>
      </div>
      <div style={{ display: "flex", gap: 10, flexShrink: 0 }}>
        {onRetry && (
          <button type="button" className="link-btn" onClick={onRetry}>
            <RotateCw size={13} />
            <span>Retry</span>
          </button>
        )}
        <button type="button" className="link-btn" onClick={onDismiss}>
          Dismiss
        </button>
      </div>
    </div>
  );
}
