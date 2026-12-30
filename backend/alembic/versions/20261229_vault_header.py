"""Add vault header fields and integer entry versions.

Revision ID: 20261229_vault_header
Revises: 20260724_initial_schema
Create Date: 2026-12-29 00:00:00.000000

"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20261229_vault_header"
down_revision = "20260724_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.add_column(sa.Column("kdf_salt", sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column("kdf_iterations", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("kdf_version", sa.String(length=50), nullable=True))
        batch_op.add_column(sa.Column("wrapped_vault_key", sa.Text(), nullable=True))
        batch_op.add_column(
            sa.Column("vault_initialized", sa.Boolean(), nullable=False, server_default=sa.false())
        )

    with op.batch_alter_table("vault_entries") as batch_op:
        batch_op.alter_column(
            "version",
            existing_type=sa.String(length=20),
            type_=sa.Integer(),
            existing_nullable=False,
        )


def downgrade() -> None:
    with op.batch_alter_table("vault_entries") as batch_op:
        batch_op.alter_column(
            "version",
            existing_type=sa.Integer(),
            type_=sa.String(length=20),
            existing_nullable=False,
        )

    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_column("vault_initialized")
        batch_op.drop_column("wrapped_vault_key")
        batch_op.drop_column("kdf_version")
        batch_op.drop_column("kdf_iterations")
        batch_op.drop_column("kdf_salt")
