from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    username: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    kdf_salt: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    kdf_iterations: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    kdf_version: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    wrapped_vault_key: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    vault_initialized: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    last_login_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    vault_entries: Mapped[list["VaultEntry"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    refresh_tokens: Mapped[list["RefreshToken"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        Index("ix_users_email_username", "email", "username"),
    )


class VaultEntry(Base):
    __tablename__ = "vault_entries"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    cipher_payload: Mapped[str] = mapped_column(Text, nullable=False)
    cipher_version: Mapped[str] = mapped_column(String(50), nullable=False, default="v1")
    kdf_version: Mapped[str] = mapped_column(String(50), nullable=False, default="pbkdf2")
    algorithm_version: Mapped[str] = mapped_column(String(50), nullable=False, default="aes-256-gcm")
    favourite: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    icon_identifier: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    deleted_flag: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)

    user: Mapped[User] = relationship(back_populates="vault_entries")

    __table_args__ = (
        Index("ix_vault_entries_user_deleted", "user_id", "deleted_flag"),
        Index("ix_vault_entries_category_favourite", "category", "favourite"),
    )


class SyncAccount(Base):
    __tablename__ = "sync_accounts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    username: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    blobs: Mapped[list["SyncBlob"]] = relationship(back_populates="account", cascade="all, delete-orphan")
    backups: Mapped[list["EncryptedBackup"]] = relationship(back_populates="account", cascade="all, delete-orphan")


class SyncBlob(Base):
    __tablename__ = "sync_blobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    account_id: Mapped[str] = mapped_column(String(36), ForeignKey("sync_accounts.id"), nullable=False, index=True)
    blob_id: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    ciphertext: Mapped[str] = mapped_column(Text, nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    account: Mapped[SyncAccount] = relationship(back_populates="blobs")

    __table_args__ = (Index("ix_sync_blobs_account_blob", "account_id", "blob_id", unique=True),)


class EncryptedBackup(Base):
    __tablename__ = "encrypted_backups"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    account_id: Mapped[str] = mapped_column(String(36), ForeignKey("sync_accounts.id"), nullable=False, index=True)
    ciphertext: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    account: Mapped[SyncAccount] = relationship(back_populates="backups")


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(255), nullable=False, unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True, index=True)

    user: Mapped[User] = relationship(back_populates="refresh_tokens")
