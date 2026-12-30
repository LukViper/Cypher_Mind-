from __future__ import annotations

from pathlib import Path

# Helper placeholder for generating migration scaffolding in the future.


def get_alembic_versions_path() -> Path:
    return Path(__file__).resolve().parent.parent.parent / "alembic" / "versions"
