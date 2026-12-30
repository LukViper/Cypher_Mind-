from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_health(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_register_login_refresh_and_me(client: TestClient) -> None:
    registered = register_user(client)
    assert registered["user"]["email"] == "ada@example.com"
    assert registered["access_token"]
    assert registered["refresh_token"]

    login = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": "account-pass-1"},
    )
    assert login.status_code == 200
    tokens = login.json()

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {tokens['access_token']}"})
    assert me.status_code == 200
    assert me.json()["username"] == "ada"

    refreshed = client.post("/api/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert refreshed.status_code == 200
    assert refreshed.json()["access_token"]

    reused = client.post("/api/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert reused.status_code == 401


def test_vault_header_round_trip(client: TestClient) -> None:
    registered = register_user(client)
    headers = {"Authorization": f"Bearer {registered['access_token']}"}
    header = client.get("/api/auth/vault-header", headers=headers)
    assert header.status_code == 200
    assert header.json()["kdf_iterations"] == 600000

    updated = client.put(
        "/api/auth/vault-header",
        headers=headers,
        json={
            "kdf_salt": "bmV3LXNhbHQtbmV3LXNhbHQ=",
            "kdf_iterations": 600000,
            "kdf_version": "pbkdf2",
            "wrapped_vault_key": '{"iv":"def","ciphertext":"rewrapped"}',
        },
    )
    assert updated.status_code == 200
    assert updated.json()["wrapped_vault_key"] == '{"iv":"def","ciphertext":"rewrapped"}'


def test_duplicate_register_rejected(client: TestClient) -> None:
    register_user(client)
    response = client.post(
        "/api/auth/register",
        json={
            "email": "ada@example.com",
            "username": "other",
            "password": "account-pass-1",
            "kdf_salt": "c2FsdC1zYWx0LXNhbHQ=",
            "kdf_iterations": 600000,
            "kdf_version": "pbkdf2",
            "wrapped_vault_key": '{"iv":"abc","ciphertext":"wrapped-key"}',
        },
    )
    assert response.status_code == 409
