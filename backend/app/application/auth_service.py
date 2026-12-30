from __future__ import annotations

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_token,
    refresh_expiry,
    verify_password,
)
from app.infrastructure.database.models import RefreshToken, User
from app.infrastructure.database.repositories import (
    SQLAlchemyRefreshTokenRepository,
    SQLAlchemyUserRepository,
)
from app.schemas.auth import (
    AuthResponse,
    ChangePasswordRequest,
    LoginRequest,
    RegisterRequest,
    UserProfile,
    VaultHeaderPayload,
    VaultHeaderResponse,
)


class AuthService:
    def __init__(self, session: Session) -> None:
        self._session = session
        self._users = SQLAlchemyUserRepository(session)
        self._tokens = SQLAlchemyRefreshTokenRepository(session)

    def register(self, payload: RegisterRequest) -> AuthResponse:
        email = payload.email.lower().strip()
        username = payload.username.strip()
        if self._users.get_by_email(email):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
        if self._users.get_by_username(username):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already taken")

        user = User(
            email=email,
            username=username,
            password_hash=hash_password(payload.password),
            kdf_salt=payload.kdf_salt,
            kdf_iterations=payload.kdf_iterations,
            kdf_version=payload.kdf_version,
            wrapped_vault_key=payload.wrapped_vault_key,
            vault_initialized=True,
        )
        self._users.add(user)
        self._session.flush()
        response = self._issue_tokens(user)
        self._session.commit()
        return response

    def login(self, payload: LoginRequest) -> AuthResponse:
        user = self._users.get_by_email(payload.email.lower().strip())
        if user is None or not verify_password(payload.password, user.password_hash):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
        user.last_login_at = datetime.now(timezone.utc)
        response = self._issue_tokens(user)
        self._session.commit()
        return response

    def refresh(self, refresh_token: str) -> AuthResponse:
        stored = self._require_active_refresh_token(refresh_token)
        user = self._users.get_by_id(stored.user_id)
        if user is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
        self._tokens.revoke(stored)
        response = self._issue_tokens(user)
        self._session.commit()
        return response

    def logout(self, refresh_token: str) -> None:
        stored = self._tokens.get_by_hash(hash_token(refresh_token))
        if stored is not None and stored.revoked_at is None:
            self._tokens.revoke(stored)
            self._session.commit()

    def change_password(self, user: User, payload: ChangePasswordRequest) -> None:
        if not verify_password(payload.current_password, user.password_hash):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Current password is incorrect")
        user.password_hash = hash_password(payload.new_password)
        self._tokens.revoke_all_for_user(user.id)
        self._session.commit()

    def get_vault_header(self, user: User) -> VaultHeaderResponse:
        if not user.vault_initialized or not user.kdf_salt or not user.wrapped_vault_key:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vault is not initialized")
        return VaultHeaderResponse(
            kdf_salt=user.kdf_salt,
            kdf_iterations=user.kdf_iterations or 600_000,
            kdf_version=user.kdf_version or "pbkdf2",
            wrapped_vault_key=user.wrapped_vault_key,
            vault_initialized=True,
        )

    def put_vault_header(self, user: User, payload: VaultHeaderPayload) -> VaultHeaderResponse:
        user.kdf_salt = payload.kdf_salt
        user.kdf_iterations = payload.kdf_iterations
        user.kdf_version = payload.kdf_version
        user.wrapped_vault_key = payload.wrapped_vault_key
        user.vault_initialized = True
        self._session.commit()
        return self.get_vault_header(user)

    def to_profile(self, user: User) -> UserProfile:
        return UserProfile(
            id=user.id,
            email=user.email,
            username=user.username,
            vault_initialized=user.vault_initialized,
            created_at=user.created_at,
            last_login_at=user.last_login_at,
        )

    def _issue_tokens(self, user: User) -> AuthResponse:
        refresh_token = generate_refresh_token()
        self._tokens.add(
            RefreshToken(
                user_id=user.id,
                token_hash=hash_token(refresh_token),
                expires_at=refresh_expiry(),
            )
        )
        return AuthResponse(
            access_token=create_access_token(user.id),
            refresh_token=refresh_token,
            user=self.to_profile(user),
        )

    def _require_active_refresh_token(self, refresh_token: str) -> RefreshToken:
        stored = self._tokens.get_by_hash(hash_token(refresh_token))
        now = datetime.now(timezone.utc)
        expires_at = stored.expires_at if stored is not None else None
        if expires_at is not None and expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if (
            stored is None
            or stored.revoked_at is not None
            or expires_at is None
            or expires_at <= now
        ):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
        return stored
