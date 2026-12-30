from __future__ import annotations

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.infrastructure.database.models import User, VaultEntry
from app.infrastructure.database.repositories import SQLAlchemyVaultEntryRepository
from app.schemas.vault import VaultEntryCreateRequest, VaultEntryResponse, VaultEntryUpdateRequest


class VaultService:
    def __init__(self, session: Session) -> None:
        self._session = session
        self._entries = SQLAlchemyVaultEntryRepository(session)

    def list_entries(
        self,
        user: User,
        *,
        include_deleted: bool = False,
        category: str | None = None,
        favourite: bool | None = None,
    ) -> list[VaultEntryResponse]:
        entries = self._entries.list_for_user(
            user.id,
            include_deleted=include_deleted,
            category=category,
            favourite=favourite,
        )
        return [self._to_response(entry) for entry in entries]

    def get_entry(self, user: User, entry_id: str) -> VaultEntryResponse:
        return self._to_response(self._require_owned_entry(user, entry_id, allow_deleted=True))

    def create_entry(self, user: User, payload: VaultEntryCreateRequest) -> VaultEntryResponse:
        entry = VaultEntry(
            user_id=user.id,
            cipher_payload=payload.cipher_payload,
            cipher_version=payload.cipher_version,
            kdf_version=payload.kdf_version,
            algorithm_version=payload.algorithm_version,
            favourite=payload.favourite,
            category=payload.category,
            icon_identifier=payload.icon_identifier,
            version=1,
        )
        self._entries.add(entry)
        self._session.commit()
        self._session.refresh(entry)
        return self._to_response(entry)

    def update_entry(self, user: User, entry_id: str, payload: VaultEntryUpdateRequest) -> VaultEntryResponse:
        entry = self._require_owned_entry(user, entry_id)
        if entry.version != payload.version:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Entry version conflict")
        if payload.cipher_payload is not None:
            entry.cipher_payload = payload.cipher_payload
        if payload.cipher_version is not None:
            entry.cipher_version = payload.cipher_version
        if payload.kdf_version is not None:
            entry.kdf_version = payload.kdf_version
        if payload.algorithm_version is not None:
            entry.algorithm_version = payload.algorithm_version
        if payload.favourite is not None:
            entry.favourite = payload.favourite
        if payload.category is not None:
            entry.category = payload.category
        if payload.icon_identifier is not None:
            entry.icon_identifier = payload.icon_identifier
        entry.version += 1
        entry.updated_at = datetime.now(timezone.utc)
        self._session.commit()
        self._session.refresh(entry)
        return self._to_response(entry)

    def delete_entry(self, user: User, entry_id: str) -> VaultEntryResponse:
        entry = self._require_owned_entry(user, entry_id)
        entry.deleted_flag = True
        entry.version += 1
        entry.updated_at = datetime.now(timezone.utc)
        self._session.commit()
        self._session.refresh(entry)
        return self._to_response(entry)

    def restore_entry(self, user: User, entry_id: str) -> VaultEntryResponse:
        entry = self._require_owned_entry(user, entry_id, allow_deleted=True)
        entry.deleted_flag = False
        entry.version += 1
        entry.updated_at = datetime.now(timezone.utc)
        self._session.commit()
        self._session.refresh(entry)
        return self._to_response(entry)

    def _require_owned_entry(self, user: User, entry_id: str, *, allow_deleted: bool = False) -> VaultEntry:
        entry = self._entries.get_by_id(entry_id)
        if entry is None or entry.user_id != user.id or (entry.deleted_flag and not allow_deleted):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vault entry not found")
        return entry

    def _to_response(self, entry: VaultEntry) -> VaultEntryResponse:
        return VaultEntryResponse(
            id=str(entry.id),
            user_id=entry.user_id,
            cipher_payload=entry.cipher_payload,
            cipher_version=entry.cipher_version,
            kdf_version=entry.kdf_version,
            algorithm_version=entry.algorithm_version,
            favourite=entry.favourite,
            category=entry.category,
            icon_identifier=entry.icon_identifier,
            created_at=entry.created_at,
            updated_at=entry.updated_at,
            version=int(entry.version),
            deleted_flag=entry.deleted_flag,
        )
