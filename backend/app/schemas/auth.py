from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class VaultHeaderPayload(BaseModel):
    kdf_salt: str = Field(min_length=8)
    kdf_iterations: int = Field(ge=100_000)
    kdf_version: str = "pbkdf2"
    wrapped_vault_key: str = Field(min_length=8)


class RegisterRequest(VaultHeaderPayload):
    email: EmailStr
    username: str = Field(min_length=3, max_length=100)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class LogoutRequest(BaseModel):
    refresh_token: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class UserProfile(BaseModel):
    id: str
    email: EmailStr
    username: str
    vault_initialized: bool
    created_at: datetime
    last_login_at: datetime | None = None


class AuthResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserProfile


class VaultHeaderResponse(VaultHeaderPayload):
    vault_initialized: bool
