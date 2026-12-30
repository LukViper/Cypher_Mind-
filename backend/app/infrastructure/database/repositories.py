from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.infrastructure.database.models import RefreshToken, User, VaultEntry


class SQLAlchemyUserRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, user: User) -> None:
        self._session.add(user)

    def get_by_id(self, user_id: str) -> User | None:
        return self._session.get(User, user_id)

    def get_by_email(self, email: str) -> User | None:
        return self._session.scalar(select(User).where(User.email == email))

    def get_by_username(self, username: str) -> User | None:
        return self._session.scalar(select(User).where(User.username == username))

    def list(self) -> list[User]:
        return list(self._session.scalars(select(User)).all())


class SQLAlchemyVaultEntryRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, entry: VaultEntry) -> None:
        self._session.add(entry)

    def get_by_id(self, entry_id: str) -> VaultEntry | None:
        return self._session.get(VaultEntry, entry_id)

    def list_for_user(
        self,
        user_id: str,
        *,
        include_deleted: bool = False,
        category: str | None = None,
        favourite: bool | None = None,
    ) -> list[VaultEntry]:
        stmt = select(VaultEntry).where(VaultEntry.user_id == user_id)
        if not include_deleted:
            stmt = stmt.where(VaultEntry.deleted_flag.is_(False))
        if category:
            stmt = stmt.where(VaultEntry.category == category)
        if favourite is not None:
            stmt = stmt.where(VaultEntry.favourite.is_(favourite))
        stmt = stmt.order_by(VaultEntry.updated_at.desc())
        return list(self._session.scalars(stmt).all())

    def list(self) -> list[VaultEntry]:
        return list(self._session.scalars(select(VaultEntry)).all())


class SQLAlchemyRefreshTokenRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, token: RefreshToken) -> None:
        self._session.add(token)

    def get_by_id(self, token_id: str) -> RefreshToken | None:
        return self._session.get(RefreshToken, token_id)

    def get_by_hash(self, token_hash: str) -> RefreshToken | None:
        return self._session.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash))

    def revoke(self, token: RefreshToken) -> None:
        token.revoked_at = datetime.now(timezone.utc)

    def revoke_all_for_user(self, user_id: str) -> None:
        tokens = self._session.scalars(
            select(RefreshToken).where(
                RefreshToken.user_id == user_id,
                RefreshToken.revoked_at.is_(None),
            )
        ).all()
        now = datetime.now(timezone.utc)
        for token in tokens:
            token.revoked_at = now

    def list(self) -> list[RefreshToken]:
        return list(self._session.scalars(select(RefreshToken)).all())
