from dataclasses import dataclass
from datetime import datetime


@dataclass
class VaultEntry:
    id: str
    user_id: str
    cipher_payload: str
    cipher_version: str = "v1"
    kdf_version: str = "pbkdf2"
    algorithm_version: str = "aes-256-gcm"
    favourite: bool = False
    category: str | None = None
    icon_identifier: str | None = None
    version: int = 1
    deleted_flag: bool = False
    created_at: datetime | None = None
    updated_at: datetime | None = None
