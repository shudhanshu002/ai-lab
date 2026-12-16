export type PromptCategory =
  | "coding"
  | "writing"
  | "research"
  | "image_generation"
  | "business";

export type TargetModel =
  | "general"
  | "claude"
  | "gpt"
  | "gemini"
  | "image_diffusion";

export type PromptTone =
  | "technical"
  | "concise"
  | "persuasive"
  | "academic"
  | "creative";

export type DetailLevel = "quick" | "balanced" | "comprehensive";

export type OutputFormat =
  | "plain"
  | "markdown"
  | "json_schema"
  | "xml_tags"
  | "few_shot";

export interface QualityScore {
  clarity: number;
  specificity: number;
  structure: number;
  overall: number;
}

export interface PromptVariation {
  id: string;
  title: string;
  strategy: string;
  enhanced_prompt: string;
  rationale: string;
  techniques_applied: string[];
  detected_variables: string[];
  quality_score: QualityScore;
}

export interface PromptStats {
  original_chars: number;
  original_words: number;
  provider: string;
  model: string;
  latency_ms: number;
}

export interface EnhanceRequest {
  raw_prompt: string;
  category: PromptCategory;
  target_model: TargetModel;
  tone: PromptTone;
  detail_level: DetailLevel;
  output_format: OutputFormat;
  context_notes: string;
  variation_count: number;
}

export interface RegenerateRequest extends EnhanceRequest {
  variation_index: number;
  strategy_hint: string;
  previous_prompt: string;
}

export interface EnhanceResponse {
  original_prompt: string;
  category: PromptCategory;
  target_model: TargetModel;
  tone: PromptTone;
  detail_level: DetailLevel;
  output_format: OutputFormat;
  variations: PromptVariation[];
  stats: PromptStats;
}

export interface PresetPrompt {
  id: string;
  title: string;
  category: PromptCategory;
  target_model: TargetModel;
  tone: PromptTone;
  detail_level: DetailLevel;
  output_format: OutputFormat;
  raw_prompt: string;
  context_notes: string;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  app: string;
  version: string;
  provider: string;
  model: string;
  provider_configured: boolean;
}

export interface HistoryEntry {
  id: string;
  createdAt: string;
  favorite: boolean;
  request: EnhanceRequest;
  response: EnhanceResponse;
}
