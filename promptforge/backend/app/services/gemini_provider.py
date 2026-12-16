import json
from typing import Any

import httpx

from app.services.llm_base import (
    LLMProvider,
    ProviderConfigError,
    ProviderRateLimitError,
    ProviderUpstreamError,
)


def _gemini_response_schema(expected_variations: int) -> dict[str, Any]:
    return {
        "type": "OBJECT",
        "properties": {
            "variations": {
                "type": "ARRAY",
                "minItems": expected_variations,
                "maxItems": expected_variations,
                "description": f"Exactly {expected_variations} distinct enhanced prompt variations.",
                "items": {
                    "type": "OBJECT",
                    "properties": {
                        "id": {"type": "STRING"},
                        "title": {"type": "STRING", "description": "Short title, 2–60 characters"},
                        "strategy": {"type": "STRING", "description": "Strategy name only, 2–60 characters"},
                        "enhanced_prompt": {"type": "STRING"},
                        "rationale": {"type": "STRING"},
                        "techniques_applied": {
                            "type": "ARRAY",
                            "items": {"type": "STRING"},
                        },
                        "detected_variables": {
                            "type": "ARRAY",
                            "items": {"type": "STRING"},
                        },
                        "quality_score": {
                            "type": "OBJECT",
                            "properties": {
                                "clarity": {"type": "INTEGER"},
                                "specificity": {"type": "INTEGER"},
                                "structure": {"type": "INTEGER"},
                                "overall": {"type": "INTEGER"},
                            },
                            "required": ["clarity", "specificity", "structure", "overall"],
                        },
                    },
                    "required": [
                        "id",
                        "title",
                        "strategy",
                        "enhanced_prompt",
                        "rationale",
                        "techniques_applied",
                        "detected_variables",
                        "quality_score",
                    ],
                },
            }
        },
        "required": ["variations"],
    }


class GeminiProvider(LLMProvider):
    """Google Gemini REST API adapter using strict JSON responseSchema."""

    provider_name = "gemini"
    BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"

    def __init__(
        self,
        *,
        api_key: str,
        model_name: str = "gemini-3.1-flash-lite",
        timeout_seconds: float = 45.0,
    ) -> None:
        self.api_key = api_key.strip()
        self.model_name = model_name
        self.timeout_seconds = timeout_seconds

    async def generate_structured_json(
        self,
        *,
        system_instruction: str,
        user_prompt: str,
        expected_variations: int,
    ) -> dict[str, Any]:
        if self.api_key in ("", "your_gemini_api_key_here"):
            raise ProviderConfigError(
                "GEMINI_API_KEY is not configured on the backend. Add it to backend/.env to enable live generation."
            )

        url = f"{self.BASE_URL}/{self.model_name}:generateContent"
        payload = {
            "systemInstruction": {"parts": [{"text": system_instruction}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {
                "maxOutputTokens": 4096,
                "responseMimeType": "application/json",
                "responseSchema": _gemini_response_schema(expected_variations),
            },
        }
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": self.api_key,
        }

        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.post(url, json=payload, headers=headers)
        except httpx.TimeoutException as exc:
            raise ProviderUpstreamError(
                "Gemini API timed out while generating enhancements. Please try again.",
                status_code=504,
            ) from exc
        except httpx.RequestError as exc:
            raise ProviderUpstreamError(
                f"Network error contacting Gemini API: {exc.__class__.__name__}"
            ) from exc

        if response.status_code == 429:
            raise ProviderRateLimitError(
                "Gemini API rate or quota limit reached. Wait a moment and try again."
            )
        if response.status_code in (401, 403):
            raise ProviderConfigError(
                "Gemini API key was rejected. Verify GEMINI_API_KEY in backend configuration."
            )
        if response.status_code >= 400:
            raise ProviderUpstreamError(
                f"Gemini API returned status {response.status_code}."
            )

        try:
            data = response.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(text)
        except (KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
            raise ProviderUpstreamError(
                "Gemini returned an unexpected or incomplete JSON payload."
            ) from exc

        if not isinstance(parsed, dict) or "variations" not in parsed:
            raise ProviderUpstreamError("Gemini response missing 'variations' field.")
        return parsed
