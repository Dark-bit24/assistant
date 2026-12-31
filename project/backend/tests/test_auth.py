def test_health(client):
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_register_and_login(client):
    resp = client.post(
        "/api/v1/auth/register",
        json={"email": "jordan@example.com", "password": "supersecret1", "display_name": "Jordan"},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["user"]["email"] == "jordan@example.com"
    assert body["user"]["hasCompletedOnboarding"] is False

    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "jordan@example.com", "password": "supersecret1"},
    )
    assert resp.status_code == 200
    assert "token" in resp.json()


def test_register_duplicate_email(client):
    payload = {"email": "dupe@example.com", "password": "supersecret1", "display_name": "D"}
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201
    assert client.post("/api/v1/auth/register", json=payload).status_code == 409


def test_login_wrong_password(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "sam@example.com", "password": "supersecret1", "display_name": "Sam"},
    )
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "sam@example.com", "password": "wrongpassword"},
    )
    assert resp.status_code == 401


def test_me_requires_auth(client):
    assert client.get("/api/v1/auth/me").status_code == 401


def test_short_password_rejected(client):
    resp = client.post(
        "/api/v1/auth/register",
        json={"email": "short@example.com", "password": "short", "display_name": "S"},
    )
    assert resp.status_code == 422
