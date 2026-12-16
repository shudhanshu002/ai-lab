from abc import ABC, abstractmethod
from typing import Any


class ProviderError(Exception):
    """Base error raised by LLM provider integrations."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class ProviderConfigError(ProviderError):
    """Raised when required provider credentials or configuration are missing."""

    def __init__(self, message: str) -> None:
        super().__init__(message, status_code=503)


class ProviderRateLimitError(ProviderError):
    """Raised when the upstream AI provider rejects a request due to rate/quota limits."""

    def __init__(self, message: str) -> None:
        super().__init__(message, status_code=429)


class ProviderUpstreamError(ProviderError):
    """Raised on network errors, timeouts, or malformed upstream payloads."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message, status_code=status_code)


class LLMProvider(ABC):
    """Abstract interface for structured prompt enhancement providers."""

    provider_name: str
    model_name: str

    @abstractmethod
    async def generate_structured_json(
        self,
        *,
        system_instruction: str,
        user_prompt: str,
        expected_variations: int,
    ) -> dict[str, Any]:
        """Generate a JSON dictionary containing enhanced prompt variations."""
