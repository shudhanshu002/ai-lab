from app.config import get_settings
from app.limiter import limiter
from app.services.llm_base import ProviderConfigError, ProviderRateLimitError
from tests.conftest import FakeLLMProvider


def test_health_and_presets_endpoints(make_test_client):
    client = make_test_client()

    health_res = client.get("/api/v1/health")
    assert health_res.status_code == 200
    health_data = health_res.json()
    assert health_data["app"] == "PromptForge API"
    assert "provider" in health_data

    presets_res = client.get("/api/v1/presets")
    assert presets_res.status_code == 200
    presets = presets_res.json()
    assert len(presets) >= 5
    assert {"id", "title", "category", "raw_prompt"}.issubset(presets[0].keys())


def test_enhance_prompt_success_merges_placeholders(make_test_client):
    client = make_test_client()
    response = client.post(
        "/api/v1/enhance",
        json={
            "raw_prompt": "Write unit tests for my FastAPI endpoint",
            "category": "coding",
            "target_model": "claude",
            "tone": "technical",
            "detail_level": "balanced",
            "output_format": "xml_tags",
            "variation_count": 3,
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert len(data["variations"]) == 3
    assert data["stats"]["provider"] == "mock-gemini"
    assert "target_input" in data["variations"][0]["detected_variables"]
    assert "role_1" in data["variations"][0]["detected_variables"]


def test_regenerate_single_variation(make_test_client):
    client = make_test_client()
    response = client.post(
        "/api/v1/regenerate",
        json={
            "raw_prompt": "Summarize this research paper on vector search",
            "category": "research",
            "target_model": "gemini",
            "tone": "academic",
            "detail_level": "comprehensive",
            "output_format": "markdown",
            "variation_index": 1,
            "strategy_hint": "Make it stricter about citations",
            "previous_prompt": "Old draft",
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert len(data["variations"]) == 1


def test_enhance_rejects_short_prompt(make_test_client):
    client = make_test_client()
    response = client.post(
        "/api/v1/enhance",
        json={"raw_prompt": "hi"},
    )
    assert response.status_code == 422


def test_enhance_propagates_provider_errors(make_test_client):
    missing_key_client = make_test_client(
        FakeLLMProvider(error=ProviderConfigError("Missing API key"))
    )
    res_503 = missing_key_client.post(
        "/api/v1/enhance",
        json={"raw_prompt": "Explain Python async generators"},
    )
    assert res_503.status_code == 503
    assert "Missing API key" in res_503.json()["detail"]

    rate_limited_client = make_test_client(
        FakeLLMProvider(error=ProviderRateLimitError("Upstream quota hit"))
    )
    res_429 = rate_limited_client.post(
        "/api/v1/enhance",
        json={"raw_prompt": "Explain Python async generators"},
    )
    assert res_429.status_code == 429


def test_enhance_rejects_incomplete_variations(make_test_client):
    client = make_test_client(FakeLLMProvider(payload={"variations": [{}]}))
    response = client.post(
        "/api/v1/enhance",
        json={"raw_prompt": "Explain Python generators", "variation_count": 2},
    )
    assert response.status_code == 502
    assert "incomplete" in response.json()["detail"]


def test_enhance_and_regenerate_share_daily_budget(make_test_client, monkeypatch):
    monkeypatch.setattr(get_settings(), "rate_limit_per_day", 1)
    limiter.reset()
    try:
        client = make_test_client()
        draft = {"raw_prompt": "Explain Python generators", "variation_count": 2}
        assert client.post("/api/v1/enhance", json=draft).status_code == 200
        assert client.post("/api/v1/regenerate", json=draft).status_code == 429
    finally:
        limiter.reset()
