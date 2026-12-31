def test_sync_roundtrip(client, auth_headers):
    empty = client.get("/api/v1/sync", headers=auth_headers)
    assert empty.status_code == 200
    assert empty.json() == {"data": None, "updatedAt": None}

    payload = {"tasks": [{"id": "t1", "title": "Buy groceries"}], "events": []}
    put_resp = client.put("/api/v1/sync", json={"data": payload}, headers=auth_headers)
    assert put_resp.status_code == 200
    assert put_resp.json()["updatedAt"] is not None

    get_resp = client.get("/api/v1/sync", headers=auth_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["data"] == payload


def test_sync_requires_auth(client):
    assert client.get("/api/v1/sync").status_code == 401
    assert client.put("/api/v1/sync", json={"data": {}}).status_code == 401


def test_schedule_preference_persisted(client, auth_headers):
    resp = client.post(
        "/api/v1/onboarding/complete",
        json={
            "displayName": "Alex",
            "timezone": "UTC",
            "schedulePreference": "early",
            "toneId": "gentle-bell",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["schedulePreference"] == "early"
