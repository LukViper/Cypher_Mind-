from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.application.vault_service import VaultService
from app.dependencies.dependencies import get_current_user, get_db
from app.infrastructure.database.models import User
from app.schemas.vault import VaultEntryCreateRequest, VaultEntryResponse, VaultEntryUpdateRequest

router = APIRouter()


@router.get("/entries", response_model=list[VaultEntryResponse])
def list_entries(
    include_deleted: bool = Query(default=False),
    category: str | None = Query(default=None),
    favourite: bool | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[VaultEntryResponse]:
    return VaultService(db).list_entries(
        user,
        include_deleted=include_deleted,
        category=category,
        favourite=favourite,
    )


@router.post("/entries", response_model=VaultEntryResponse, status_code=status.HTTP_201_CREATED)
def create_entry(
    payload: VaultEntryCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VaultEntryResponse:
    return VaultService(db).create_entry(user, payload)


@router.get("/entries/{entry_id}", response_model=VaultEntryResponse)
def get_entry(
    entry_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VaultEntryResponse:
    return VaultService(db).get_entry(user, entry_id)


@router.put("/entries/{entry_id}", response_model=VaultEntryResponse)
def update_entry(
    entry_id: str,
    payload: VaultEntryUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VaultEntryResponse:
    return VaultService(db).update_entry(user, entry_id, payload)


@router.delete("/entries/{entry_id}", response_model=VaultEntryResponse)
def delete_entry(
    entry_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VaultEntryResponse:
    return VaultService(db).delete_entry(user, entry_id)


@router.post("/entries/{entry_id}/restore", response_model=VaultEntryResponse)
def restore_entry(
    entry_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VaultEntryResponse:
    return VaultService(db).restore_entry(user, entry_id)
