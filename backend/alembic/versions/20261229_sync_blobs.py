"""Add optional ciphertext sync tables.

Revision ID: 20261229_sync_blobs
Revises: 20261229_vault_header
Create Date: 2026-12-29 00:00:00.000000

"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20261229_sync_blobs"
down_revision = "20261229_vault_header"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "sync_accounts",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("username", sa.String(length=100), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_sync_accounts_username", "sync_accounts", ["username"], unique=True)
    op.create_table(
        "sync_blobs",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("account_id", sa.String(length=36), sa.ForeignKey("sync_accounts.id"), nullable=False),
        sa.Column("blob_id", sa.String(length=100), nullable=False),
        sa.Column("ciphertext", sa.Text(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_sync_blobs_account_id", "sync_blobs", ["account_id"])
    op.create_index("ix_sync_blobs_blob_id", "sync_blobs", ["blob_id"])
    op.create_index("ix_sync_blobs_account_blob", "sync_blobs", ["account_id", "blob_id"], unique=True)
    op.create_table(
        "encrypted_backups",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("account_id", sa.String(length=36), sa.ForeignKey("sync_accounts.id"), nullable=False),
        sa.Column("ciphertext", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_encrypted_backups_account_id", "encrypted_backups", ["account_id"])


def downgrade() -> None:
    op.drop_table("encrypted_backups")
    op.drop_table("sync_blobs")
    op.drop_table("sync_accounts")
