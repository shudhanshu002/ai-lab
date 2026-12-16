import json
from typing import Any

import httpx

from app.services.llm_base import (
    LLMProvider,
    ProviderConfigError,
    ProviderRateLimitError,
    ProviderUpstreamError,
)

JSON_SHAPE_REMINDER = (
    "\n\nReturn ONLY a JSON object with key `variations` (an array). Each item must contain: "
    "`id` (string), `title` (string), `strategy` (string), `enhanced_prompt` (string), "
    "`rationale` (string), `techniques_applied` (string[]), `detected_variables` (string[]), "
    "and `quality_score` ({`clarity`: int, `specificity`: int, `structure`: int, `overall`: int})."
)


class OpenAICompatProvider(LLMProvider):
    """Adapter for OpenAI and Groq chat-completion APIs with JSON mode."""

    def __init__(
        self,
        *,
        provider_name: str,
        base_url: str,
        api_key: str,
        model_name: str,
        timeout_seconds: float = 45.0,
    ) -> None:
        self.provider_name = provider_name
        self.base_url = base_url.rstrip("/")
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
        if not self.api_key:
            raise ProviderConfigError(
                f"{self.provider_name.upper()} API key is not configured on the backend."
            )

        url = f"{self.base_url}/chat/completions"
        payload = {
            "model": self.model_name,
            "temperature": 0.7,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_instruction + JSON_SHAPE_REMINDER},
                {"role": "user", "content": user_prompt},
            ],
        }
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
        }

        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.post(url, json=payload, headers=headers)
        except httpx.TimeoutException as exc:
            raise ProviderUpstreamError(
                f"{self.provider_name} API timed out. Please try again.",
                status_code=504,
            ) from exc
        except httpx.RequestError as exc:
            raise ProviderUpstreamError(
                f"Network error contacting {self.provider_name}: {exc.__class__.__name__}"
            ) from exc

        if response.status_code == 429:
            raise ProviderRateLimitError(
                f"{self.provider_name} rate limit reached. Please wait briefly and retry."
            )
        if response.status_code in (401, 403):
            raise ProviderConfigError(
                f"{self.provider_name} API key was rejected."
            )
        if response.status_code >= 400:
            raise ProviderUpstreamError(
                f"{self.provider_name} returned status {response.status_code}."
            )

        data = response.json()
        try:
            content = data["choices"][0]["message"]["content"]
            parsed = json.loads(content)
        except (KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
            raise ProviderUpstreamError(
                f"{self.provider_name} returned invalid JSON."
            ) from exc

        if not isinstance(parsed, dict) or "variations" not in parsed:
            raise ProviderUpstreamError(
                f"{self.provider_name} response missing 'variations' field."
            )
        return parsed
