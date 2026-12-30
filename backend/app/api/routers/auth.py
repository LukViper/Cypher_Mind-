from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.application.auth_service import AuthService
from app.dependencies.dependencies import get_current_user, get_db
from app.infrastructure.database.models import User
from app.schemas.auth import (
    AuthResponse,
    ChangePasswordRequest,
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    RegisterRequest,
    UserProfile,
    VaultHeaderPayload,
    VaultHeaderResponse,
)

router = APIRouter()


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> AuthResponse:
    return AuthService(db).register(payload)


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthResponse:
    return AuthService(db).login(payload)


@router.post("/refresh", response_model=AuthResponse)
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)) -> AuthResponse:
    return AuthService(db).refresh(payload.refresh_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(payload: LogoutRequest, db: Session = Depends(get_db)) -> None:
    AuthService(db).logout(payload.refresh_token)


@router.get("/me", response_model=UserProfile)
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> UserProfile:
    return AuthService(db).to_profile(user)


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    payload: ChangePasswordRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    AuthService(db).change_password(user, payload)


@router.get("/vault-header", response_model=VaultHeaderResponse)
def get_vault_header(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VaultHeaderResponse:
    return AuthService(db).get_vault_header(user)


@router.put("/vault-header", response_model=VaultHeaderResponse)
def put_vault_header(
    payload: VaultHeaderPayload,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VaultHeaderResponse:
    return AuthService(db).put_vault_header(user, payload)
