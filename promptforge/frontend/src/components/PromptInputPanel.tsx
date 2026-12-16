import type { KeyboardEvent, RefObject } from "react";
import { WandSparkles, PencilLine, Lightbulb } from "lucide-react";
import {
  CATEGORY_OPTIONS,
  DETAIL_OPTIONS,
  FORMAT_OPTIONS,
  MODEL_OPTIONS,
  TONE_OPTIONS,
} from "../data/options";
import type {
  DetailLevel,
  EnhanceRequest,
  OutputFormat,
  PromptCategory,
  PromptTone,
  TargetModel,
} from "../types/prompt";

interface PromptInputPanelProps {
  form: EnhanceRequest;
  loading: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onChange: <K extends keyof EnhanceRequest>(
    field: K,
    value: EnhanceRequest[K],
  ) => void;
  onExample: () => void;
  onClear: () => void;
  onSubmit: () => void;
}

const MAX_PROMPT_CHARS = 4000;

export function PromptInputPanel({
  form,
  loading,
  textareaRef,
  onChange,
  onExample,
  onClear,
  onSubmit,
}: PromptInputPanelProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      if (!loading && form.raw_prompt.trim().length >= 3) {
        onSubmit();
      }
    }
  };

  const canSubmit = !loading && form.raw_prompt.trim().length >= 3;

  return (
    <aside className="col-input" aria-label="Prompt draft and settings">
      <div className="col-head">
        <h2 className="col-title"><PencilLine size={19} /> Your prompt</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button type="button" className="link-btn example" disabled={loading} onClick={onExample}>
            <Lightbulb size={15} /> Try example
          </button>
          {(form.raw_prompt || form.context_notes) && (
            <button
              type="button"
              className="link-btn"
              onClick={onClear}
              disabled={loading}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="input-section">
        <div className="snippet-block">
          <textarea
            ref={textareaRef}
            id="raw-prompt-input"
            className="prompt-textarea"
            aria-label="Rough prompt"
            value={form.raw_prompt}
            maxLength={MAX_PROMPT_CHARS}
            onChange={(e) => onChange("raw_prompt", e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe what you want the model to do..."
          />
          <div className="counter">{form.raw_prompt.length} / {MAX_PROMPT_CHARS}</div>
        </div>
      </div>

      <div className="input-section">
        <label className="field-label" htmlFor="context-notes-input">
          Context or constraints (optional)
        </label>
        <input
          id="context-notes-input"
          type="text"
          className="flat-input"
          value={form.context_notes}
          maxLength={1000}
          onChange={(e) => onChange("context_notes", e.target.value)}
          placeholder="e.g., Python 3.12, audience is backend engineers"
        />
      </div>

      <div className="input-section">
        <span className="field-label">Category</span>
        <div className="domain-tabs" role="group" aria-label="Prompt category">
          {CATEGORY_OPTIONS.map((cat) => (
            <button
              key={cat.value}
              type="button"
              className={`domain-tab ${form.category === cat.value ? "active" : ""}`}
              aria-pressed={form.category === cat.value}
              title={cat.hint}
              onClick={() => onChange("category", cat.value as PromptCategory)}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="input-section controls-pair">
        <div>
          <label className="field-label" htmlFor="target-model-select">
            Target model
          </label>
          <select
            id="target-model-select"
            className="flat-select"
            value={form.target_model}
            onChange={(e) =>
              onChange("target_model", e.target.value as TargetModel)
            }
          >
            {MODEL_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="field-label" htmlFor="tone-select">
            Tone
          </label>
          <select
            id="tone-select"
            className="flat-select"
            value={form.tone}
            onChange={(e) => onChange("tone", e.target.value as PromptTone)}
          >
            {TONE_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="field-label" htmlFor="detail-select">
            Detail
          </label>
          <select
            id="detail-select"
            className="flat-select"
            value={form.detail_level}
            onChange={(e) =>
              onChange("detail_level", e.target.value as DetailLevel)
            }
          >
            {DETAIL_OPTIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="field-label" htmlFor="format-select">
            Output format
          </label>
          <select
            id="format-select"
            className="flat-select"
            value={form.output_format}
            onChange={(e) =>
              onChange("output_format", e.target.value as OutputFormat)
            }
          >
            {FORMAT_OPTIONS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="input-section count-row">
        <label className="field-label" htmlFor="variation-count-select">
          Variations per run
        </label>
        <select
          id="variation-count-select"
          className="flat-select"
          value={form.variation_count}
          onChange={(e) =>
            onChange("variation_count", Number(e.target.value))
          }
        >
          <option value={1}>1 variation</option>
          <option value={2}>2 variations</option>
          <option value={3}>3 variations</option>
        </select>
      </div>

      <div className="submit-bar">

        <button
          type="button"
          className="btn-primary"
          disabled={!canSubmit}
          onClick={onSubmit}
        >
          <WandSparkles size={17} />
          <span>{loading ? "Enhancing..." : "Enhance prompt"}</span>
          <kbd>Ctrl + Enter</kbd>
        </button>
      </div>
      <p className="provider-disclosure">
        Generation sends your draft and settings to the configured AI provider.
      </p>
    </aside>
  );
}
