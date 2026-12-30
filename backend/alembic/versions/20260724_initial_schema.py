"""Initial schema

Revision ID: 20260724_initial_schema
Revises: None
Create Date: 2026-07-24 00:00:00.000000

"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op

# Initial Alembic migration placeholder for the core database models.

revision = "20260724_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("username", sa.String(length=100), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_users_email"), "users", ["email"], unique=True)
    op.create_index(op.f("ix_users_username"), "users", ["username"], unique=True)
    op.create_index("ix_users_email_username", "users", ["email", "username"], unique=False)

    op.create_table(
        "vault_entries",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("cipher_payload", sa.Text(), nullable=False),
        sa.Column("cipher_version", sa.String(length=50), nullable=False),
        sa.Column("kdf_version", sa.String(length=50), nullable=False),
        sa.Column("algorithm_version", sa.String(length=50), nullable=False),
        sa.Column("favourite", sa.Boolean(), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=True),
        sa.Column("icon_identifier", sa.String(length=100), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("version", sa.String(length=20), nullable=False),
        sa.Column("deleted_flag", sa.Boolean(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_vault_entries_user_id"), "vault_entries", ["user_id"], unique=False)
    op.create_index(op.f("ix_vault_entries_favourite"), "vault_entries", ["favourite"], unique=False)
    op.create_index(op.f("ix_vault_entries_category"), "vault_entries", ["category"], unique=False)
    op.create_index("ix_vault_entries_user_deleted", "vault_entries", ["user_id", "deleted_flag"], unique=False)
    op.create_index("ix_vault_entries_category_favourite", "vault_entries", ["category", "favourite"], unique=False)

    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("token_hash", sa.String(length=255), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_refresh_tokens_user_id"), "refresh_tokens", ["user_id"], unique=False)
    op.create_index(op.f("ix_refresh_tokens_token_hash"), "refresh_tokens", ["token_hash"], unique=True)
    op.create_index(op.f("ix_refresh_tokens_expires_at"), "refresh_tokens", ["expires_at"], unique=False)
    op.create_index(op.f("ix_refresh_tokens_revoked_at"), "refresh_tokens", ["revoked_at"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_refresh_tokens_revoked_at"), table_name="refresh_tokens")
    op.drop_index(op.f("ix_refresh_tokens_expires_at"), table_name="refresh_tokens")
    op.drop_index(op.f("ix_refresh_tokens_token_hash"), table_name="refresh_tokens")
    op.drop_index(op.f("ix_refresh_tokens_user_id"), table_name="refresh_tokens")
    op.drop_table("refresh_tokens")

    op.drop_index("ix_vault_entries_category_favourite", table_name="vault_entries")
    op.drop_index("ix_vault_entries_user_deleted", table_name="vault_entries")
    op.drop_index(op.f("ix_vault_entries_category"), table_name="vault_entries")
    op.drop_index(op.f("ix_vault_entries_favourite"), table_name="vault_entries")
    op.drop_index(op.f("ix_vault_entries_user_id"), table_name="vault_entries")
    op.drop_table("vault_entries")

    op.drop_index("ix_users_email_username", table_name="users")
    op.drop_index(op.f("ix_users_username"), table_name="users")
    op.drop_index(op.f("ix_users_email"), table_name="users")
    op.drop_table("users")
