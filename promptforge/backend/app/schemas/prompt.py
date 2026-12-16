from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class PromptCategory(str, Enum):
    CODING = "coding"
    WRITING = "writing"
    RESEARCH = "research"
    IMAGE_GENERATION = "image_generation"
    BUSINESS = "business"


class TargetModel(str, Enum):
    GENERAL = "general"
    CLAUDE = "claude"
    GPT = "gpt"
    GEMINI = "gemini"
    IMAGE_DIFFUSION = "image_diffusion"


class PromptTone(str, Enum):
    TECHNICAL = "technical"
    CONCISE = "concise"
    PERSUASIVE = "persuasive"
    ACADEMIC = "academic"
    CREATIVE = "creative"


class DetailLevel(str, Enum):
    QUICK = "quick"
    BALANCED = "balanced"
    COMPREHENSIVE = "comprehensive"


class OutputFormat(str, Enum):
    PLAIN = "plain"
    MARKDOWN = "markdown"
    JSON_SCHEMA = "json_schema"
    XML_TAGS = "xml_tags"
    FEW_SHOT = "few_shot"


class EnhanceRequest(BaseModel):
    raw_prompt: str = Field(
        ...,
        min_length=3,
        max_length=4000,
        description="The user's initial rough prompt to enhance.",
    )
    category: PromptCategory = PromptCategory.CODING
    target_model: TargetModel = TargetModel.GENERAL
    tone: PromptTone = PromptTone.TECHNICAL
    detail_level: DetailLevel = DetailLevel.BALANCED
    output_format: OutputFormat = OutputFormat.MARKDOWN
    context_notes: str = Field(
        default="",
        max_length=1000,
        description="Optional audience, constraints, or domain context.",
    )
    variation_count: int = Field(default=3, ge=1, le=3)

    @field_validator("raw_prompt", "context_notes", mode="before")
    @classmethod
    def normalize_whitespace(cls, value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("Input must be a string.")
        cleaned = value.replace("\x00", "").strip()
        return cleaned

    @field_validator("raw_prompt")
    @classmethod
    def ensure_non_empty_prompt(cls, value: str) -> str:
        if len(value) < 3:
            raise ValueError("Prompt must contain at least 3 non-whitespace characters.")
        return value


class RegenerateRequest(EnhanceRequest):
    variation_index: int = Field(default=0, ge=0, le=2)
    strategy_hint: str = Field(default="", max_length=120)
    previous_prompt: str = Field(default="", max_length=8000)


class QualityScore(BaseModel):
    clarity: int = Field(..., ge=0, le=100)
    specificity: int = Field(..., ge=0, le=100)
    structure: int = Field(..., ge=0, le=100)
    overall: int = Field(..., ge=0, le=100)


class PromptVariation(BaseModel):
    id: str = Field(..., min_length=1, max_length=40)
    title: str = Field(..., min_length=2, max_length=80)
    strategy: str = Field(..., min_length=2, max_length=80)
    enhanced_prompt: str = Field(..., min_length=10)
    rationale: str = Field(..., min_length=10)
    techniques_applied: list[str] = Field(default_factory=list, max_length=8)
    detected_variables: list[str] = Field(default_factory=list, max_length=20)
    quality_score: QualityScore


class PromptStats(BaseModel):
    original_chars: int
    original_words: int
    provider: str
    model: str
    latency_ms: int


class EnhanceResponse(BaseModel):
    original_prompt: str
    category: PromptCategory
    target_model: TargetModel
    tone: PromptTone
    detail_level: DetailLevel
    output_format: OutputFormat
    variations: list[PromptVariation]
    stats: PromptStats


class PresetPrompt(BaseModel):
    id: str
    title: str
    category: PromptCategory
    target_model: TargetModel
    tone: PromptTone
    detail_level: DetailLevel
    output_format: OutputFormat
    raw_prompt: str
    context_notes: str = ""


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    app: str
    version: str
    provider: str
    model: str
    provider_configured: bool


class MetaOptionsResponse(BaseModel):
    categories: list[dict[str, str]]
    target_models: list[dict[str, str]]
    tones: list[dict[str, str]]
    detail_levels: list[dict[str, str]]
    output_formats: list[dict[str, str]]
