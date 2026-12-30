from fastapi.testclient import TestClient

from tests.conftest import register_user


def _auth_header(payload: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {payload['access_token']}"}


def test_vault_crud_and_soft_delete(client: TestClient) -> None:
    user = register_user(client)
    headers = _auth_header(user)

    created = client.post(
        "/api/vault/entries",
        headers=headers,
        json={
            "cipher_payload": '{"iv":"iv1","ciphertext":"secret-one"}',
            "category": "login",
            "favourite": True,
        },
    )
    assert created.status_code == 201
    entry = created.json()
    assert entry["cipher_payload"] == '{"iv":"iv1","ciphertext":"secret-one"}'
    assert entry["version"] == 1

    listed = client.get("/api/vault/entries", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    updated = client.put(
        f"/api/vault/entries/{entry['id']}",
        headers=headers,
        json={
            "cipher_payload": '{"iv":"iv2","ciphertext":"secret-two"}',
            "favourite": False,
            "version": 1,
        },
    )
    assert updated.status_code == 200
    assert updated.json()["version"] == 2
    assert updated.json()["cipher_payload"] == '{"iv":"iv2","ciphertext":"secret-two"}'

    conflict = client.put(
        f"/api/vault/entries/{entry['id']}",
        headers=headers,
        json={"favourite": True, "version": 1},
    )
    assert conflict.status_code == 409

    deleted = client.delete(f"/api/vault/entries/{entry['id']}", headers=headers)
    assert deleted.status_code == 200
    assert deleted.json()["deleted_flag"] is True

    empty = client.get("/api/vault/entries", headers=headers)
    assert empty.json() == []

    restored = client.post(f"/api/vault/entries/{entry['id']}/restore", headers=headers)
    assert restored.status_code == 200
    assert restored.json()["deleted_flag"] is False


def test_vault_isolation_between_users(client: TestClient) -> None:
    ada = register_user(client, email="ada@example.com", username="ada")
    grace = register_user(client, email="grace@example.com", username="grace")

    created = client.post(
        "/api/vault/entries",
        headers=_auth_header(ada),
        json={"cipher_payload": '{"iv":"iv1","ciphertext":"ada-secret"}'},
    )
    entry_id = created.json()["id"]

    stolen = client.get(f"/api/vault/entries/{entry_id}", headers=_auth_header(grace))
    assert stolen.status_code == 404

    grace_list = client.get("/api/vault/entries", headers=_auth_header(grace))
    assert grace_list.json() == []
