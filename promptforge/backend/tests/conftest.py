from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.api.v1.routes import get_enhancer_service
from app.main import create_app
from app.services.enhancer import PromptEnhancerService
from app.services.llm_base import LLMProvider


class FakeLLMProvider(LLMProvider):
    provider_name = "mock-gemini"
    model_name = "gemini-2.5-flash-test"

    def __init__(self, payload: dict[str, Any] | None = None, error: Exception | None = None) -> None:
        self.payload = payload
        self.error = error

    async def generate_structured_json(
        self,
        *,
        system_instruction: str,
        user_prompt: str,
        expected_variations: int,
    ) -> dict[str, Any]:
        if self.error is not None:
            raise self.error
        if self.payload is not None:
            return self.payload

        variations = []
        for idx in range(expected_variations):
            variations.append(
                {
                    "id": f"var-{idx + 1}",
                    "title": f"Variation {idx + 1}",
                    "strategy": "Structured Spec" if idx == 0 else f"Strategy {idx + 1}",
                    "enhanced_prompt": (
                        f"You are a senior {{{{role_{idx + 1}}}}} engineer.\n"
                        "Analyze {{target_input}} and output a concise checklist."
                    ),
                    "rationale": "Added explicit persona, parameterized placeholders, and output boundaries.",
                    "techniques_applied": ["Role Framing", "Placeholders", "Output Constraints"],
                    "detected_variables": [f"role_{idx + 1}"],
                    "quality_score": {
                        "clarity": 91,
                        "specificity": 89,
                        "structure": 93,
                        "overall": 91,
                    },
                }
            )
        return {"variations": variations}


@pytest.fixture
def make_test_client():
    def _factory(provider: LLMProvider | None = None) -> TestClient:
        app = create_app()
        fake = provider or FakeLLMProvider()
        app.dependency_overrides[get_enhancer_service] = lambda: PromptEnhancerService(
            provider=fake
        )
        return TestClient(app)

    return _factory
