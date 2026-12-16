import type {
  DetailLevel,
  OutputFormat,
  PresetPrompt,
  PromptCategory,
  PromptTone,
  TargetModel,
} from "../types/prompt";

export const CATEGORY_OPTIONS: Array<{
  value: PromptCategory;
  label: string;
  hint: string;
}> = [
  { value: "coding", label: "Coding", hint: "Architecture, reviews, tests" },
  { value: "writing", label: "Writing", hint: "Copy, posts, docs" },
  { value: "research", label: "Research", hint: "Benchmarks, synthesis" },
  { value: "image_generation", label: "Image Gen", hint: "Visual composition" },
  { value: "business", label: "Business", hint: "Proposals, specs, KPIs" },
];

export const MODEL_OPTIONS: Array<{
  value: TargetModel;
  label: string;
  badge: string;
}> = [
  { value: "general", label: "Universal", badge: "Cross-model" },
  { value: "claude", label: "Claude", badge: "XML tags" },
  { value: "gpt", label: "GPT", badge: "System/User" },
  { value: "gemini", label: "Gemini", badge: "Task + Specs" },
  { value: "image_diffusion", label: "Midjourney / Flux", badge: "Visual + Neg" },
];

export const TONE_OPTIONS: Array<{ value: PromptTone; label: string }> = [
  { value: "technical", label: "Technical" },
  { value: "concise", label: "Concise" },
  { value: "persuasive", label: "Persuasive" },
  { value: "academic", label: "Academic" },
  { value: "creative", label: "Creative" },
];

export const DETAIL_OPTIONS: Array<{ value: DetailLevel; label: string }> = [
  { value: "quick", label: "Quick" },
  { value: "balanced", label: "Balanced" },
  { value: "comprehensive", label: "Comprehensive" },
];

export const FORMAT_OPTIONS: Array<{ value: OutputFormat; label: string }> = [
  { value: "markdown", label: "Markdown" },
  { value: "plain", label: "Plain Text" },
  { value: "xml_tags", label: "XML Tags" },
  { value: "json_schema", label: "JSON Schema" },
  { value: "few_shot", label: "Few-Shot" },
];

export const FALLBACK_PRESETS: PresetPrompt[] = [
  {
    id: "coding-fastapi-auth",
    title: "FastAPI JWT Auth Review",
    category: "coding",
    target_model: "claude",
    tone: "technical",
    detail_level: "comprehensive",
    output_format: "xml_tags",
    raw_prompt:
      "Review my FastAPI authentication code and tell me how to make it production ready.",
    context_notes:
      "Python 3.12, PostgreSQL, stateless access tokens + refresh rotation.",
  },
  {
    id: "writing-launch-post",
    title: "Launch Post",
    category: "writing",
    target_model: "gpt",
    tone: "persuasive",
    detail_level: "balanced",
    output_format: "markdown",
    raw_prompt:
      "Write a LinkedIn post announcing my new open-source AI portfolio tool.",
    context_notes: "Audience: engineering recruiters and startup founders. Avoid buzzwords.",
  },
  {
    id: "research-rag-eval",
    title: "RAG Chunking Study",
    category: "research",
    target_model: "gemini",
    tone: "academic",
    detail_level: "comprehensive",
    output_format: "markdown",
    raw_prompt:
      "Compare fixed-size chunking vs semantic chunking for PDF RAG systems.",
    context_notes: "Include latency, recall@k tradeoffs, and recommended evaluation metrics.",
  },
  {
    id: "image-cyber-studio",
    title: "Dark Studio Scene",
    category: "image_generation",
    target_model: "image_diffusion",
    tone: "creative",
    detail_level: "balanced",
    output_format: "plain",
    raw_prompt:
      "A futuristic developer workspace at night with subtle blue and violet lighting.",
    context_notes: "Editorial tech photography look, no neon cyberpunk clutter.",
  },
  {
    id: "business-freelance-proposal",
    title: "Freelance Scope",
    category: "business",
    target_model: "general",
    tone: "concise",
    detail_level: "balanced",
    output_format: "markdown",
    raw_prompt:
      "Draft a project proposal for building a SaaS landing page and dashboard.",
    context_notes: "4-week timeline, milestone-based pricing, clear out-of-scope boundaries.",
  },
];
