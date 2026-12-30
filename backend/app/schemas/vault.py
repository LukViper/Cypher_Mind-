from datetime import datetime

from pydantic import BaseModel, Field


class VaultEntryCreateRequest(BaseModel):
    cipher_payload: str = Field(min_length=8)
    cipher_version: str = "v1"
    kdf_version: str = "pbkdf2"
    algorithm_version: str = "aes-256-gcm"
    favourite: bool = False
    category: str | None = None
    icon_identifier: str | None = None


class VaultEntryUpdateRequest(BaseModel):
    cipher_payload: str | None = Field(default=None, min_length=8)
    cipher_version: str | None = None
    kdf_version: str | None = None
    algorithm_version: str | None = None
    favourite: bool | None = None
    category: str | None = None
    icon_identifier: str | None = None
    version: int = Field(ge=1)


class VaultEntryResponse(BaseModel):
    id: str
    user_id: str
    cipher_payload: str
    cipher_version: str
    kdf_version: str
    algorithm_version: str
    favourite: bool
    category: str | None = None
    icon_identifier: str | None = None
    created_at: datetime
    updated_at: datetime
    version: int
    deleted_flag: bool = False
