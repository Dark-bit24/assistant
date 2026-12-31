def test_ai_status(client):
    resp = client.get("/api/v1/ai/status")
    assert resp.status_code == 200
    body = resp.json()
    assert "configured" in body
    assert "model" in body


def test_ai_generate_without_key(client, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "AI_API_KEY", "")
    resp = client.post(
        "/api/v1/ai/generate",
        json={"task": "brain_dump", "prompt": "Tomorrow: 8am gym"},
    )
    assert resp.status_code == 503
