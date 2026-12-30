from fastapi.testclient import TestClient


def test_sync_stores_ciphertext_only(client: TestClient) -> None:
    registered = client.post("/api/sync/register", json={"username": "ada", "password": "sync-password"})
    assert registered.status_code == 201
    token = registered.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    rejected = client.put(
        "/api/sync/blob",
        headers=headers,
        json={"blobId": "ada", "ciphertext": '{"password":"plaintext-secret"}', "version": 1},
    )
    assert rejected.status_code == 400

    uploaded = client.put(
        "/api/sync/blob",
        headers=headers,
        json={"blobId": "ada", "ciphertext": '{"iv":"abc","ciphertext":"opaque-catalog"}', "version": 1},
    )
    assert uploaded.status_code == 200
    assert uploaded.json()["ciphertext"] == '{"iv":"abc","ciphertext":"opaque-catalog"}'
    assert "plaintext-secret" not in uploaded.text

    downloaded = client.get("/api/sync/blob", headers=headers)
    assert downloaded.status_code == 200
    assert downloaded.json()["blobId"] == "ada"

    backup = client.post(
        "/api/sync/backup",
        headers=headers,
        json={"ciphertext": '{"iv":"bak","ciphertext":"opaque-backup"}'},
    )
    assert backup.status_code == 201
    latest = client.get("/api/sync/backup", headers=headers)
    assert latest.json()["ciphertext"] == '{"iv":"bak","ciphertext":"opaque-backup"}'


def test_sync_isolated_between_accounts(client: TestClient) -> None:
    ada = client.post("/api/sync/register", json={"username": "ada", "password": "sync-password"}).json()
    grace = client.post("/api/sync/register", json={"username": "grace", "password": "sync-password"}).json()
    client.put(
        "/api/sync/blob",
        headers={"Authorization": f"Bearer {ada['access_token']}"},
        json={"blobId": "ada", "ciphertext": '{"iv":"abc","ciphertext":"ada-blob"}', "version": 1},
    )
    stolen = client.get("/api/sync/blob", headers={"Authorization": f"Bearer {grace['access_token']}"})
    assert stolen.status_code == 200
    assert stolen.json() is None
