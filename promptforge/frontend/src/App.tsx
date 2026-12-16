import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, promptApi } from "./api/client";
import { ComparisonView } from "./components/ComparisonView";
import { Header } from "./components/Header";
import { HistoryDrawer } from "./components/HistoryDrawer";
import { PromptInputPanel } from "./components/PromptInputPanel";
import {
  EmptyWorkbench,
  ErrorBanner,
  LoadingWorkbench,
} from "./components/StatusStates";
import { FALLBACK_PRESETS } from "./data/options";
import { usePromptHistory } from "./hooks/usePromptHistory";
import type {
  EnhanceRequest,
  EnhanceResponse,
  HealthResponse,
  HistoryEntry,
  PresetPrompt,
  PromptVariation,
} from "./types/prompt";

const DEFAULT_FORM: EnhanceRequest = {
  raw_prompt: "",
  category: "coding",
  target_model: "claude",
  tone: "technical",
  detail_level: "balanced",
  output_format: "markdown",
  context_notes: "",
  variation_count: 2,
};

export function App() {
  const [form, setForm] = useState<EnhanceRequest>(DEFAULT_FORM);
  const [presets, setPresets] = useState<PresetPrompt[]>(FALLBACK_PRESETS);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthOffline, setHealthOffline] = useState(false);

  const [response, setResponse] = useState<EnhanceResponse | null>(null);
  const [submittedForm, setSubmittedForm] = useState<EnhanceRequest | null>(null);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [activeVariationIdx, setActiveVariationIdx] = useState(0);

  const [loading, setLoading] = useState(false);
  const [regeneratingIdx, setRegeneratingIdx] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const {
    entries,
    addEntry,
    toggleFavorite,
    updateEntryResponse,
    removeEntry,
    clearHistory,
  } = usePromptHistory();

  useEffect(() => {
    let active = true;
    promptApi
      .getHealth()
      .then((res) => {
        if (active) {
          setHealth(res);
          setHealthOffline(false);
        }
      })
      .catch(() => {
        if (active) setHealthOffline(true);
      });

    promptApi
      .getPresets()
      .then((list) => {
        if (active && list.length > 0) setPresets(list);
      })
      .catch(() => {
        // Keep FALLBACK_PRESETS if backend is offline.
      });

    return () => {
      active = false;
    };
  }, []);

  const handleFieldChange = useCallback(
    <K extends keyof EnhanceRequest>(field: K, value: EnhanceRequest[K]) => {
      setForm((prev) => ({ ...prev, [field]: value }));
    },
    [],
  );

  const handleApplyPreset = (preset: PresetPrompt) => {
    setForm((prev) => ({
      ...prev,
      raw_prompt: preset.raw_prompt,
      context_notes: preset.context_notes,
      category: preset.category,
      target_model: preset.target_model,
      tone: preset.tone,
      detail_level: preset.detail_level,
      output_format: preset.output_format,
    }));
    setErrorMessage(null);
    textareaRef.current?.focus();
  };

  const handleEnhance = async () => {
    if (loading || regeneratingIdx !== null || form.raw_prompt.trim().length < 3) return;
    setLoading(true);
    setErrorMessage(null);

    try {
      const result = await promptApi.enhance(form);
      setResponse(result);
      setSubmittedForm(form);
      setActiveVariationIdx(0);
      const saved = addEntry(form, result);
      setActiveHistoryId(saved.id);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unexpected error while enhancing prompt.";
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateVariation = async (
    index: number,
    variation: PromptVariation,
  ) => {
    if (!response || !submittedForm || loading || regeneratingIdx !== null) return;
    setRegeneratingIdx(index);
    setErrorMessage(null);

    try {
      const result = await promptApi.regenerate({
        ...submittedForm,
        variation_index: index,
        strategy_hint: variation.strategy,
        previous_prompt: variation.enhanced_prompt,
      });

      const replacement = result.variations[0];
      if (!replacement) return;

      const updatedVariations = response.variations.map((v, idx) =>
        idx === index ? replacement : v,
      );
      const updatedResponse: EnhanceResponse = {
        ...response,
        variations: updatedVariations,
        stats: result.stats,
      };
      setResponse(updatedResponse);

      if (activeHistoryId) {
        updateEntryResponse(activeHistoryId, updatedResponse);
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Failed to regenerate variation.";
      setErrorMessage(msg);
    } finally {
      setRegeneratingIdx(null);
    }
  };

  const handleLoadHistory = (entry: HistoryEntry) => {
    if (loading || regeneratingIdx !== null) return;
    setForm(entry.request);
    setSubmittedForm(entry.request);
    setResponse(entry.response);
    setActiveHistoryId(entry.id);
    setActiveVariationIdx(0);
    setErrorMessage(null);
  };

  const activeEntry = entries.find((e) => e.id === activeHistoryId);
  const busy = loading || regeneratingIdx !== null;

  const handleSaveVariation = (text: string) => {
    if (!response || !submittedForm) return;
    const selected = response.variations[activeVariationIdx];
    if (!selected || !text.trim()) return;
    const edited = text !== selected.enhanced_prompt;
    const updated = edited ? {
      ...response,
      variations: response.variations.map((variation, index) =>
        index === activeVariationIdx ? { ...variation, enhanced_prompt: text } : variation,
      ),
    } : response;

    if (edited) setResponse(updated);
    if (!activeEntry) {
      const entry = addEntry(submittedForm, updated);
      setActiveHistoryId(entry.id);
      toggleFavorite(entry.id);
    } else if (edited) {
      updateEntryResponse(activeEntry.id, updated);
      if (!activeEntry.favorite) toggleFavorite(activeEntry.id);
    } else {
      toggleFavorite(activeEntry.id);
    }
  };

  return (
    <div className="app-shell">
      <Header
        health={health}
        healthOffline={healthOffline}
        historyCount={entries.length}
        onOpenHistory={() => setHistoryOpen(true)}
      />

      <section className="hero">
        <div className="container">
          <h1 className="hero-title">Prompt <em>enhancer</em></h1>
          <p className="hero-subtitle">Turn a rough idea into a clear, structured prompt for any AI model.</p>
        </div>
      </section>

      <main className="workbench">
        <div className="container workbench-columns">
          <PromptInputPanel
            form={form}
            onExample={() => {
              const preset = presets.find((item) => item.category === form.category);
              if (preset) handleApplyPreset(preset);
            }}
            loading={busy}
            textareaRef={textareaRef}
            onChange={handleFieldChange}
            onClear={() => {
              setForm((prev) => ({
                ...prev,
                raw_prompt: "",
                context_notes: "",
              }));
              setErrorMessage(null);
            }}
            onSubmit={handleEnhance}
          />

          <div className="col-output">
            {errorMessage && (
              <ErrorBanner
                message={errorMessage}
                onRetry={
                  form.raw_prompt.trim().length >= 3 ? handleEnhance : undefined
                }
                onDismiss={() => setErrorMessage(null)}
              />
            )}

            {loading && !response ? (
              <LoadingWorkbench />
            ) : response ? (
              <ComparisonView
                key={`${response.stats.latency_ms}-${response.original_prompt.slice(0, 24)}`}
                response={response}
                activeIndex={activeVariationIdx}
                isFavorite={Boolean(activeEntry?.favorite)}
                regeneratingIndex={regeneratingIdx}
                onSelectVariation={setActiveVariationIdx}
                onRegenerateVariation={handleRegenerateVariation}
                enhancing={loading}
                onSaveVariation={handleSaveVariation}
              />
            ) : (
              <EmptyWorkbench />
            )}
          </div>
        </div>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>PromptForge · Built by Shudhanshu Singh</span>
          <span>FastAPI · React · TypeScript</span>
        </div>
      </footer>

      <HistoryDrawer
        open={historyOpen}
        entries={entries}
        onClose={() => setHistoryOpen(false)}
        onLoad={handleLoadHistory}
        onToggleFavorite={toggleFavorite}
        onRemove={removeEntry}
        onClearNonFavorites={clearHistory}
      />
    </div>
  );
}

export default App;
