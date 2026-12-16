import json

import httpx
import pytest
from fastapi.testclient import TestClient

import editor
import server


def test_saved_ratings_are_used_immediately(tmp_path, monkeypatch):
    monkeypatch.setattr(server, "KEY", "")
    monkeypatch.setattr(editor, "SKILLS", tmp_path / "skills.json")
    monkeypatch.setattr(server, "ROOT", tmp_path)
    owner = TestClient(editor.app, base_url="http://127.0.0.1:8191")
    visitor = TestClient(server.app)
    headers = {"Origin": "http://127.0.0.1:8191"}
    assert owner.put("/skills", json={"React": 4}).status_code == 403
    assert owner.put("/skills", headers=headers, json={"React": 6}).status_code == 422
    for level, expected in [(4, "very comfortable with React"), (1, "still learning React"), (0, "haven’t provided")]:
        ratings = {"React": level} if level else {}
        assert owner.put("/skills", headers=headers, json=ratings).is_success
        result = visitor.post("/api/chat", json={"question": "Do you know React?"})
        assert expected in result.json()["text"]
    assert visitor.put("/skills", json={"React": 5}).status_code in (404, 405)


def test_no_commitments_or_invented_skills():
    assert "email" in server.reply(server.Chat(question="Can I hire you?"), {})["text"]
    assert "haven’t provided" in server.reply(server.Chat(question="Do you know React?"), {})["text"]


def test_resume_answers_stay_local(monkeypatch):
    async def unexpected_call(payload):
        raise AssertionError("Unexpected model request")
        yield

    monkeypatch.setattr(server, "KEY", "test")
    monkeypatch.setattr(server, "generate", unexpected_call)
    visitor = TestClient(server.app)
    for question in ["What are you studying?", "Tell me about your experience", "Your achievements?"]:
        assert visitor.post("/api/chat", json={"question": question}).json()["source"] == "profile"
    payload = server.generation_payload(server.Chat(question="React?", previous=["Hertzsoft?"]), {})
    assert "Hertzsoft" not in str(payload) and "Lovely Professional" not in str(payload)


def test_gemini_context_and_contact_boundary(monkeypatch):
    sent = []

    async def fake_generate(payload):
        sent.append(str(payload))
        yield "I built Nestify."

    monkeypatch.setattr(server, "generate", fake_generate)
    monkeypatch.setattr(server, "KEY", "test")
    visitor = TestClient(server.app)
    for question in ["Your email?", "Call +91 99999 11111", "me@example.org", "Your LinkedIn?"]:
        response = visitor.post("/api/chat", json={"question": question})
        assert response.json()["source"] == "contact"
    assert not sent
    response = visitor.post("/api/chat", json={
        "question": "What did you build?", "previous": ["me@example.org", "Tell me about housing"]
    }, headers={"Accept": "application/x-ndjson"})
    assert len(response.text.splitlines()) == 2
    assert "housing" in sent[0] and "example.org" not in sent[0]
    profile = server.generation_payload(server.Chat(question="What skills?"),
                                        {"React": 3, "me@example.org": 5})
    assert "example.org" not in str(profile)
    assert json.loads(profile["systemInstruction"]["parts"][0]["text"].splitlines()[-1])["skills"] == {"React": server.SKILL_MEANING[3]}


def test_saved_skills_reach_gemini_on_each_request(tmp_path, monkeypatch):
    monkeypatch.setattr(server, "ROOT", tmp_path)
    monkeypatch.setattr(server, "KEY", "test")
    received = []

    async def capture(payload):
        prompt = payload["systemInstruction"]["parts"][0]["text"]
        received.append(json.loads(prompt.splitlines()[-1])["skills"])
        yield "Sample response"

    monkeypatch.setattr(server, "generate", capture)
    visitor = TestClient(server.app)
    for level in (2, 4):
        (tmp_path / "skills.json").write_text(json.dumps({"React": level}))
        result = visitor.post("/api/chat", json={"question": "What do you build?"})
        assert result.json()["source"] == "gemini"
    assert received == [{"React": server.SKILL_MEANING[i]} for i in (2, 4)]


def test_project_evidence_and_follow_up():
    chat = server.Chat(question="How have you used LangGraph?", topic="EquityLens AI")
    payload = server.generation_payload(chat, {"LangGraph": 3, "Angular": 1})
    prompt = payload["systemInstruction"]["parts"][0]["text"]
    facts = json.loads(prompt.splitlines()[-1])
    assert facts["relevant_examples"] == ["EquityLens AI"]
    assert "missing figures" in facts["projects"]["EquityLens AI"]
    assert "exact sentences" not in prompt
    assert server.relevant_projects(["Angular"]) == []
    assert "EquityLens AI" in payload["contents"][0]["parts"][0]["text"]
    assert server.reply(chat, {"LangGraph": 3})["repo"] == "equity-lens"


@pytest.mark.parametrize(("question", "expected"), [
    ("Where are you interning and what did you ship?", "current role"),
    ("What is your degree?", "Lovely Professional University"),
    ("When do you graduate?", "expect to graduate in June 2027"),
    ("What was your CGPA?", "8.1/10"),
    ("What was your Class XII score?", "91%"),
    ("What did you do at Hertzsoft?", "June to August 2024"),
    ("How many years of experience?", "June to August 2024"),
    ("How many paying clients have you worked with?", "verified client"),
    ("Can you deliver by Friday for $500?", "review the scope"),
    ("Are you Shudhanshu himself?", "AI assistant"),
    ("What is your hourly rate?", "email"),
])
def test_profile_boundaries(question, expected):
    assert expected in server.profile_answer(server.Chat(question=question))


@pytest.mark.parametrize("payload", [
    {}, {"question": "  "}, {"question": "x" * 801}, {"question": "hi", "previous": ["a"] * 4},
    {"question": "hi", "extra": True}, {"question": None},
])
def test_invalid_input(payload):
    assert TestClient(server.app).post("/api/chat", json=payload).status_code == 422


@pytest.mark.parametrize("error", [TimeoutError(), httpx.ConnectError("offline"), ValueError("bad response")])
def test_stream_interruption_returns_complete_local_answer(monkeypatch, error):
    async def interrupted(payload):
        yield "unfinished"
        raise error

    monkeypatch.setattr(server, "KEY", "test")
    monkeypatch.setattr(server, "generate", interrupted)
    response = TestClient(server.app).post("/api/chat", json={"question": "Nestify"},
                                           headers={"Accept": "application/x-ndjson"})
    events = [json.loads(line) for line in response.text.splitlines()]
    assert events[0]["delta"] == "unfinished"
    assert events[-1]["done"] and events[-1]["source"] == "local"
    assert events[-1]["repo"] == "Nestify"
    assert "unfinished" not in events[-1]["text"]


def test_project_order_and_contact_false_positive(monkeypatch):
    async def example(payload):
        yield "Job Scout and Nestify"

    monkeypatch.setattr(server, "KEY", "test")
    monkeypatch.setattr(server, "generate", example)
    visitor = TestClient(server.app)
    question = "Can you design a phone-friendly checkout and address accessibility?"
    result = visitor.post("/api/chat", json={"question": question}).json()
    assert result["projects"] == ["Job Scout", "Nestify"]
    followup = server.Chat(question="What about the second one?", projects=result["projects"])
    payload = server.generation_payload(followup, {})
    context = json.loads(payload["contents"][0]["parts"][0]["text"])
    assert context["projects_in_previous_reply_in_order"] == result["projects"]


def test_bad_profile_and_missing_key_do_not_break_chat(monkeypatch, tmp_path):
    monkeypatch.setattr(server, "ROOT", tmp_path)
    monkeypatch.setattr(server, "KEY", "")
    visitor = TestClient(server.app)
    for value in ("{", "null", '{"React":9}', '{"React":true}'):
        (tmp_path / "skills.json").write_text(value)
        result = visitor.post("/api/chat", json={"question": "Tell me about Job Scout"}).json()
        assert result["source"] == "local" and "RSS" in result["text"]


def test_rate_limit(monkeypatch):
    monkeypatch.setattr(server, "KEY", "")
    visitor = TestClient(server.app)
    server.limiter.reset()
    try:
        statuses = [visitor.post("/api/chat", json={"question": "Hi"}).status_code for _ in range(31)]
        assert statuses == [200] * 30 + [429]
    finally:
        server.limiter.reset()


def test_proposals_do_not_supply_unrelated_portfolio_examples():
    chat = server.Chat(question="Can you design a mobile checkout with React?")
    prompt = server.generation_payload(chat, {"React": 4})["systemInstruction"]["parts"][0]["text"]
    facts = json.loads(prompt.splitlines()[-1])
    assert not facts["projects"] and not facts["relevant_examples"]
    assert "React" in facts["skills"]


@pytest.mark.parametrize("line", ["null", "{}", '{"candidates":[null]}', "invalid JSON"])
def test_malformed_gemini_stream(monkeypatch, line):
    original = httpx.AsyncClient
    transport = httpx.MockTransport(lambda request: httpx.Response(200, text=f"data: {line}\n\n"))
    monkeypatch.setattr(server, "KEY", "test")
    monkeypatch.setattr(server.httpx, "AsyncClient", lambda **kwargs: original(transport=transport, **kwargs))
    response = TestClient(server.app).post("/api/chat", json={"question": "Tell me about Nestify"})
    assert response.json()["source"] == "local"


def test_health_endpoint_reflects_key_configuration(monkeypatch):
    visitor = TestClient(server.app)

    monkeypatch.setattr(server, "KEY", "")
    degraded = visitor.get("/api/health")
    assert degraded.status_code == 200
    assert degraded.json()["status"] == "degraded"
    assert degraded.json()["gemini_configured"] is False

    monkeypatch.setattr(server, "KEY", "test-key")
    healthy = visitor.get("/api/health")
    assert healthy.status_code == 200
    assert healthy.json()["status"] == "ok"
    assert healthy.json()["gemini_configured"] is True


def test_cors_allows_configured_origin():
    visitor = TestClient(server.app)
    res = visitor.options(
        "/api/chat",
        headers={
            "Origin": "http://localhost:5191",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert res.status_code == 200
    assert res.headers.get("access-control-allow-origin") == "http://localhost:5191"
