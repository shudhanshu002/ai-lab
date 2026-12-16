import { useMemo, useState } from "react";
import { Bookmark, Check, Copy, Download, RefreshCw } from "lucide-react";
import { useClipboard } from "../hooks/useClipboard";
import type { EnhanceResponse, PromptVariation } from "../types/prompt";
import {
  applyVariables,
  computeWordDiff,
  exportVariationMarkdown,
  triggerDownload,
} from "../utils/diff";

type CompareMode = "split" | "diff" | "enhanced" | "edit";

interface ComparisonViewProps {
  response: EnhanceResponse;
  activeIndex: number;
  isFavorite: boolean;
  regeneratingIndex: number | null;
  enhancing: boolean;
  onSelectVariation: (index: number) => void;
  onRegenerateVariation: (index: number, variation: PromptVariation) => void;
  onSaveVariation: (text: string) => void;
}

export function ComparisonView({
  response,
  activeIndex,
  isFavorite,
  regeneratingIndex,
  enhancing,
  onSelectVariation,
  onRegenerateVariation,
  onSaveVariation,
}: ComparisonViewProps) {
  const [viewMode, setViewMode] = useState<CompareMode>("split");
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [edits, setEdits] = useState<Record<string, string>>({});
  const { copiedId, copyText } = useClipboard();

  const variation = response.variations[activeIndex] ?? response.variations[0];

  const resolvedPrompt = useMemo(
    () =>
      variation
        ? applyVariables(edits[variation.id] ?? variation.enhanced_prompt, variableValues)
        : "",
    [variation, variableValues, edits],
  );

  const diffSegments = useMemo(
    () =>
      viewMode === "diff"
        ? computeWordDiff(response.original_prompt, resolvedPrompt)
        : [],
    [viewMode, response.original_prompt, resolvedPrompt],
  );

  if (!variation) return null;

  const isRegeneratingThis = regeneratingIndex === activeIndex;
  const busy = enhancing || regeneratingIndex !== null;
  const hasChanges = resolvedPrompt !== variation.enhanced_prompt;

  const handleExportMd = () => {
    const content = exportVariationMarkdown(response, variation, resolvedPrompt);
    triggerDownload(`promptforge-${variation.id}.md`, content, "text/markdown");
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        original_prompt: response.original_prompt,
        configuration: {
          category: response.category,
          target_model: response.target_model,
          tone: response.tone,
          detail_level: response.detail_level,
          output_format: response.output_format,
        },
        variation: { ...variation, resolved_prompt: resolvedPrompt },
      },
      null,
      2,
    );
    triggerDownload(
      `promptforge-${variation.id}.json`,
      payload,
      "application/json",
    );
  };

  return (
    <section aria-label="Enhanced prompt output" aria-busy={busy}>
      <div className="col-head">
        <h2 className="col-title">{variation.title}</h2>
        <span className="col-meta">
          {response.stats.latency_ms}ms · {response.stats.model}
        </span>
      </div>

      {/* Variation tabs */}
      <div className="var-tabs" role="group" aria-label="Prompt variations">
        {response.variations.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={idx === activeIndex}
            className={`var-tab ${idx === activeIndex ? "active" : ""}`}
            onClick={() => onSelectVariation(idx)}
          >
            <span>{item.strategy}</span>
          </button>
        ))}
      </div>

      {/* View mode & actions */}
      <div className="output-toolbar">
        <div className="mode-tabs" role="group" aria-label="Comparison mode">
          <button
            type="button"
            className={`mode-tab ${viewMode === "split" ? "active" : ""}`}
            onClick={() => setViewMode("split")}
          >
            Side-by-Side
          </button>
          <button
            type="button"
            className={`mode-tab ${viewMode === "diff" ? "active" : ""}`}
            onClick={() => setViewMode("diff")}
          >
            Diff
          </button>
          <button
            type="button"
            className={`mode-tab ${viewMode === "enhanced" ? "active" : ""}`}
            onClick={() => setViewMode("enhanced")}
          >
            Enhanced
          </button>
          <button
            type="button"
            className={`mode-tab ${viewMode === "edit" ? "active" : ""}`}
            aria-pressed={viewMode === "edit"}
            onClick={() => setViewMode("edit")}
          >
            Edit
          </button>
        </div>

        <div className="action-links">
          <button
            type="button"
            className="btn-subtle"
            onClick={() => copyText(resolvedPrompt, "raw")}
          >
            {copiedId === "raw" ? <Check size={13} /> : <Copy size={13} />}
            <span>{copiedId === "raw" ? "Copied" : "Copy"}</span>
          </button>

          <button
            type="button"
            className="link-btn"
            disabled={busy}
            onClick={() => onRegenerateVariation(activeIndex, variation)}
          >
            <RefreshCw
              size={13}
              style={{
                animation: isRegeneratingThis
                  ? "spin 0.9s linear infinite"
                  : undefined,
              }}
            />
            <span>{isRegeneratingThis ? "Regenerating..." : "Regenerate"}</span>
          </button>

          <button
            type="button"
            className="link-btn"
            onClick={() => onSaveVariation(resolvedPrompt)}
            disabled={busy || !resolvedPrompt.trim()}
            aria-pressed={isFavorite && !hasChanges}
            style={{ color: isFavorite ? "var(--accent-sky)" : undefined }}
          >
            <Bookmark size={13} fill={isFavorite ? "currentColor" : "none"} />
            <span>{hasChanges ? "Save edits" : isFavorite ? "Saved" : "Save"}</span>
          </button>

          <button
            type="button"
            className="link-btn"
            onClick={handleExportMd}
            title="Download Markdown"
          >
            <Download size={13} />
            <span>.md</span>
          </button>

          <button
            type="button"
            className="link-btn"
            onClick={handleExportJson}
            title="Download JSON"
          >
            <Download size={13} />
            <span>.json</span>
          </button>
        </div>
      </div>

      {/* Dashed code snippet views */}
      {viewMode === "split" && (
        <div className="split-stream">
          <div className="snippet-block">
            <div className="snippet-head">
              <span>Original</span>
              <span>{response.stats.original_words}w</span>
            </div>
            <pre className="snippet-pre muted">{response.original_prompt}</pre>
          </div>

          <div className="snippet-block">
            <div className="snippet-head">
              <span>Enhanced</span>
              <span>
                {resolvedPrompt.split(/\s+/).filter(Boolean).length}w
              </span>
            </div>
            <pre className="snippet-pre">{resolvedPrompt}</pre>
          </div>
        </div>
      )}

      {viewMode === "diff" && (
        <div className="snippet-block">
          <div className="snippet-head">
            <span>Word Diff</span>
            <span>Added / Removed</span>
          </div>
          <pre className="snippet-pre">
            {diffSegments.map((seg, i) => {
              if (seg.type === "added") {
                return (
                  <span key={i} className="diff-added">
                    {seg.text}
                  </span>
                );
              }
              if (seg.type === "removed") {
                return (
                  <span key={i} className="diff-removed">
                    {seg.text}
                  </span>
                );
              }
              return <span key={i}>{seg.text}</span>;
            })}
          </pre>
        </div>
      )}

      {viewMode === "enhanced" && (
        <div className="snippet-block">
          <div className="snippet-head">
            <span>{response.output_format}</span>
            <span>{resolvedPrompt.length} chars</span>
          </div>
          <pre className="snippet-pre">{resolvedPrompt}</pre>
        </div>
      )}

      {viewMode === "edit" && (
        <textarea
          className="prompt-textarea output-editor"
          aria-label="Edit enhanced prompt"
          value={edits[variation.id] ?? variation.enhanced_prompt}
          maxLength={8000}
          disabled={busy}
          onChange={(event) => setEdits({ ...edits, [variation.id]: event.target.value })}
        />
      )}

      {/* Template Variables */}
      {variation.detected_variables.length > 0 && (
        <div className="detail-band">
          <h3 className="band-label">
            Template variables ({variation.detected_variables.length})
          </h3>
          <div className="var-inline-grid">
            {variation.detected_variables.map((varName) => (
              <div key={varName} className="var-inline-item">
                <label htmlFor={`var-${varName}`}>{`{{${varName}}}`}</label>
                <input
                  id={`var-${varName}`}
                  type="text"
                  className="flat-input"
                  placeholder={`Fill ${varName}...`}
                  value={variableValues[varName] ?? ""}
                  onChange={(e) =>
                    setVariableValues((prev) => ({
                      ...prev,
                      [varName]: e.target.value,
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Rationale & Score */}
      <div className="detail-band">
        <h3 className="band-label">What changed</h3>
        <p className="rationale-copy">{variation.rationale}</p>

        {variation.techniques_applied.length > 0 && (
          <div className="technique-line">
            {variation.techniques_applied.map((tech) => (
              <span key={tech}>#{tech.toLowerCase().replace(/\s+/g, "-")}</span>
            ))}
          </div>
        )}

      </div>
    </section>
  );
}
