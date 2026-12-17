import json
from unittest.mock import AsyncMock

import httpx
import pytest
from fastapi.testclient import TestClient

import server

client = TestClient(server.app)
payload = {"brief": "Build a library catalog.", "send_to_gemini": True}


@pytest.fixture(autouse=True)
def provider(monkeypatch):
    server.limiter.reset()
    monkeypatch.setenv("GEMINI_API_KEY", "dummy")
    mock = AsyncMock()
    monkeypatch.setattr(server, "generate", mock)
    return mock


@pytest.mark.parametrize("body", [
    {"brief": "Build a library catalog."},
    {**payload, "send_to_gemini": False},
    {**payload, "send_to_gemini": "true"},
    {**payload, "brief": " " * 12},
    {**payload, "brief": "x" * 1801},
    {**payload, "contact": "private"},
])
def test_blocked(body, provider):
    response = client.post("/api/plan", json=body)
    assert response.status_code == 422
    provider.assert_not_called()


def test_missing_key(monkeypatch, provider):
    monkeypatch.delenv("GEMINI_API_KEY")
    assert client.post("/api/plan", json=payload).status_code == 503
    provider.assert_not_called()


def response(status, text):
    return httpx.Response(status, request=httpx.Request("POST", server.URL),
                          json={"candidates": [{"content": {"parts": [{"text": text}]}}]})


def test_validated_map(provider):
    page = {"name": "Catalog", "later": False, "question": "Which books are available?"}
    pages = [page, {**page, "name": "Home"}, {**page, "name": "catalog"}]
    provider.return_value = response(200, json.dumps({"pages": pages}))
    result = client.post("/api/plan", json=payload)
    assert result.json() == {"pages": [page]}
    provider.assert_awaited_once_with(payload["brief"], "dummy")


@pytest.mark.parametrize("status,expected", [(200, 502), (403, 502), (429, 429), (500, 502)])
def test_errors(provider, status, expected):
    provider.return_value = response(status, "private upstream error")
    result = client.post("/api/plan", json=payload)
    assert result.status_code == expected
    assert "private" not in result.text
    assert provider.await_count == 1


def test_timeout_and_limit(provider):
    provider.side_effect = httpx.ReadTimeout("timeout")
    for _ in range(6):
        assert client.post("/api/plan", json=payload).status_code == 504
    assert client.post("/api/plan", json=payload).status_code == 429
    assert provider.await_count == 6
