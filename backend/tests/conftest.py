from __future__ import annotations

import os

os.environ["APP_ENV"] = "testing"
os.environ["DEBUG"] = "false"
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["JWT_SECRET"] = "test-secret-ciphermind-32bytes-min"
os.environ["JWT_ACCESS_TTL_MINUTES"] = "15"
os.environ["JWT_REFRESH_TTL_DAYS"] = "7"

from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.database import Base
from app.dependencies.dependencies import get_db
from app.infrastructure.database import models  # noqa: F401
from app.main import app

get_settings.cache_clear()


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    def override_get_db() -> Generator[Session, None, None]:
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def register_user(
    client: TestClient,
    *,
    email: str = "ada@example.com",
    username: str = "ada",
    password: str = "account-pass-1",
) -> dict:
    response = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "username": username,
            "password": password,
            "kdf_salt": "c2FsdC1zYWx0LXNhbHQ=",
            "kdf_iterations": 600000,
            "kdf_version": "pbkdf2",
            "wrapped_vault_key": '{"iv":"abc","ciphertext":"wrapped-key"}',
        },
    )
    assert response.status_code == 201, response.text
    return response.json()
