def test_complete_onboarding(client, auth_headers):
    resp = client.post(
        "/api/v1/onboarding/complete",
        json={
            "displayName": "Alex",
            "timezone": "Europe/Berlin",
            "toneId": "soft-chime",
            "soundsEnabled": True,
            "browserNotificationsEnabled": False,
            "defaultReminderMinutes": 10,
        },
        headers=auth_headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["hasCompletedOnboarding"] is True
    assert body["timezone"] == "Europe/Berlin"


def test_onboarding_rejects_unknown_tone(client, auth_headers):
    resp = client.post(
        "/api/v1/onboarding/complete",
        json={
            "displayName": "Alex",
            "timezone": "UTC",
            "toneId": "nonexistent-tone",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 422


def test_get_and_update_notification_preferences(client, auth_headers):
    resp = client.get("/api/v1/preferences/notifications", headers=auth_headers)
    assert resp.status_code == 200
    assert resp.json()["selectedToneId"] == "gentle-bell"

    resp = client.put(
        "/api/v1/preferences/notifications",
        json={"selectedToneId": "digital-pulse", "soundsEnabled": False},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["selectedToneId"] == "digital-pulse"
    assert body["soundsEnabled"] is False


def test_update_unknown_tone_rejected(client, auth_headers):
    resp = client.put(
        "/api/v1/preferences/notifications",
        json={"selectedToneId": "bogus"},
        headers=auth_headers,
    )
    assert resp.status_code == 422


def test_preferences_require_auth(client):
    assert client.get("/api/v1/preferences/notifications").status_code == 401
