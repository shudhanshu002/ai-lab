import re
import time
from typing import Any

from pydantic import ValidationError

from app.config import Settings
from app.prompts.meta_prompt import build_system_instruction, build_user_prompt
from app.schemas.prompt import (
    EnhanceRequest,
    EnhanceResponse,
    PromptStats,
    PromptVariation,
    RegenerateRequest,
)
from app.services.gemini_provider import GeminiProvider
from app.services.llm_base import LLMProvider, ProviderUpstreamError
from app.services.openai_compat_provider import OpenAICompatProvider

PLACEHOLDER_PATTERN = re.compile(r"\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}")


def extract_placeholders(text: str) -> list[str]:
    """Return unique {{variable}} placeholders in order of first appearance."""
    seen: set[str] = set()
    ordered: list[str] = []
    for match in PLACEHOLDER_PATTERN.findall(text):
        if match not in seen:
            seen.add(match)
            ordered.append(match)
    return ordered


def create_provider(settings: Settings) -> LLMProvider:
    if settings.llm_provider == "openai":
        return OpenAICompatProvider(
            provider_name="openai",
            base_url="https://api.openai.com/v1",
            api_key=settings.openai_api_key,
            model_name=settings.openai_model,
            timeout_seconds=settings.request_timeout_seconds,
        )
    if settings.llm_provider == "groq":
        return OpenAICompatProvider(
            provider_name="groq",
            base_url="https://api.groq.com/openai/v1",
            api_key=settings.groq_api_key,
            model_name=settings.groq_model,
            timeout_seconds=settings.request_timeout_seconds,
        )
    return GeminiProvider(
        api_key=settings.gemini_api_key,
        model_name=settings.gemini_model,
        timeout_seconds=settings.request_timeout_seconds,
    )


class PromptEnhancerService:
    """Coordinates prompt construction, provider invocation, and output validation."""

    def __init__(self, provider: LLMProvider) -> None:
        self.provider = provider

    async def enhance(self, request: EnhanceRequest) -> EnhanceResponse:
        return await self._run(request=request, regenerate_target=None)

    async def regenerate_variation(self, request: RegenerateRequest) -> EnhanceResponse:
        return await self._run(request=request, regenerate_target=request)

    async def _run(
        self,
        *,
        request: EnhanceRequest,
        regenerate_target: RegenerateRequest | None,
    ) -> EnhanceResponse:
        expected_count = 1 if regenerate_target is not None else request.variation_count
        system_instruction = build_system_instruction()
        user_prompt = build_user_prompt(
            request,
            regenerate_target=regenerate_target,
        )

        started = time.perf_counter()
        raw_payload = await self.provider.generate_structured_json(
            system_instruction=system_instruction,
            user_prompt=user_prompt,
            expected_variations=expected_count,
        )
        latency_ms = int((time.perf_counter() - started) * 1000)

        variations = self._validate_variations(
            raw_payload.get("variations"),
            expected_count=expected_count,
            base_index=regenerate_target.variation_index if regenerate_target else 0,
        )
        if regenerate_target and (
            " ".join(variations[0].enhanced_prompt.split()).casefold()
            == " ".join(regenerate_target.previous_prompt.split()).casefold()
        ):
            raise ProviderUpstreamError("Model repeated the previous variation. Try again.")

        stats = PromptStats(
            original_chars=len(request.raw_prompt),
            original_words=len(request.raw_prompt.split()),
            provider=self.provider.provider_name,
            model=self.provider.model_name,
            latency_ms=latency_ms,
        )

        return EnhanceResponse(
            original_prompt=request.raw_prompt,
            category=request.category,
            target_model=request.target_model,
            tone=request.tone,
            detail_level=request.detail_level,
            output_format=request.output_format,
            variations=variations,
            stats=stats,
        )

    @staticmethod
    def _validate_variations(
        raw_items: Any,
        *,
        expected_count: int,
        base_index: int = 0,
    ) -> list[PromptVariation]:
        if not isinstance(raw_items, list) or len(raw_items) != expected_count:
            raise ProviderUpstreamError("Model returned an incomplete set of prompt variations.")

        validated: list[PromptVariation] = []
        for idx, item in enumerate(raw_items):
            if not isinstance(item, dict):
                raise ProviderUpstreamError("Model returned an invalid prompt variation.")
            item_copy = dict(item)
            item_copy["id"] = f"var-{base_index + idx + 1}"

            # Clamp quality scores defensively in case an upstream model emits out-of-range ints.
            score = item_copy.get("quality_score")
            if isinstance(score, dict):
                for key in ("clarity", "specificity", "structure", "overall"):
                    val = score.get(key, 80)
                    try:
                        score[key] = max(0, min(100, int(val)))
                    except (TypeError, ValueError):
                        score[key] = 80

            try:
                variation = PromptVariation.model_validate(item_copy)
            except ValidationError as exc:
                raise ProviderUpstreamError(
                    f"Model output failed schema validation: {exc.errors()[0]['msg']}"
                ) from exc

            extracted = extract_placeholders(variation.enhanced_prompt)
            merged_vars = list(dict.fromkeys([*extracted, *variation.detected_variables]))
            variation.detected_variables = merged_vars[:20]
            validated.append(variation)

        distinct_prompts = {" ".join(item.enhanced_prompt.split()).casefold() for item in validated}
        if len(distinct_prompts) != expected_count:
            raise ProviderUpstreamError("Model returned duplicate prompt variations. Try again.")

        return validated
