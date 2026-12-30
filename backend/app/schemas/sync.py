from pydantic import BaseModel, Field


class SyncAuthRequest(BaseModel):
    username: str = Field(min_length=3, max_length=32)
    password: str = Field(min_length=8, max_length=128)


class SyncAuthResponse(BaseModel):
    access_token: str
    username: str


class SyncBlobPayload(BaseModel):
    blobId: str = Field(min_length=1, max_length=100)
    ciphertext: str = Field(min_length=8)
    version: int = Field(ge=1)


class SyncBlobResponse(BaseModel):
    blobId: str
    ciphertext: str
    version: int


class EncryptedBackupPayload(BaseModel):
    ciphertext: str = Field(min_length=8)


class EncryptedBackupResponse(BaseModel):
    ciphertext: str
