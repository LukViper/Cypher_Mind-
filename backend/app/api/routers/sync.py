from __future__ import annotations

import json
import re

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.rate_limit import api_limiter, auth_limiter, client_key
from app.core.security import create_access_token, decode_access_token, hash_password, verify_password
from app.dependencies.dependencies import get_db
from app.infrastructure.database.models import EncryptedBackup, SyncAccount, SyncBlob
from app.schemas.sync import (
    EncryptedBackupPayload,
    EncryptedBackupResponse,
    SyncAuthRequest,
    SyncAuthResponse,
    SyncBlobPayload,
    SyncBlobResponse,
)

router = APIRouter()
bearer = HTTPBearer(auto_error=False)
PLAINTEXT_PATTERN = re.compile(r'"(password|secretPhrase|masterPassword|answers)"\s*:')


def assert_opaque_ciphertext(value: str) -> None:
    if PLAINTEXT_PATTERN.search(value):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Sync payload must be ciphertext")
    try:
        parsed = json.loads(value)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Sync payload must be ciphertext") from exc
    if not isinstance(parsed, dict) or "ciphertext" not in parsed:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Sync payload must be ciphertext")


def get_sync_account(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> SyncAccount:
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    try:
        account_id = str(decode_access_token(credentials.credentials)["sub"])
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated") from exc
    account = db.get(SyncAccount, account_id)
    if account is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    return account


@router.post("/register", response_model=SyncAuthResponse, status_code=status.HTTP_201_CREATED)
def register_sync(payload: SyncAuthRequest, request: Request, db: Session = Depends(get_db)) -> SyncAuthResponse:
    auth_limiter.check(client_key(request))
    existing = db.query(SyncAccount).filter(SyncAccount.username == payload.username.strip()).one_or_none()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already taken")
    account = SyncAccount(username=payload.username.strip(), password_hash=hash_password(payload.password))
    db.add(account)
    db.commit()
    db.refresh(account)
    return SyncAuthResponse(access_token=create_access_token(account.id), username=account.username)


@router.post("/login", response_model=SyncAuthResponse)
def login_sync(payload: SyncAuthRequest, request: Request, db: Session = Depends(get_db)) -> SyncAuthResponse:
    auth_limiter.check(client_key(request))
    account = db.query(SyncAccount).filter(SyncAccount.username == payload.username.strip()).one_or_none()
    if account is None or not verify_password(payload.password, account.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    return SyncAuthResponse(access_token=create_access_token(account.id), username=account.username)


@router.put("/blob", response_model=SyncBlobResponse)
def put_blob(
    payload: SyncBlobPayload,
    request: Request,
    account: SyncAccount = Depends(get_sync_account),
    db: Session = Depends(get_db),
) -> SyncBlobResponse:
    api_limiter.check(client_key(request))
    assert_opaque_ciphertext(payload.ciphertext)
    blob = (
        db.query(SyncBlob)
        .filter(SyncBlob.account_id == account.id, SyncBlob.blob_id == payload.blobId)
        .one_or_none()
    )
    if blob is None:
        blob = SyncBlob(
            account_id=account.id,
            blob_id=payload.blobId,
            ciphertext=payload.ciphertext,
            version=payload.version,
        )
        db.add(blob)
    else:
        if payload.version < blob.version:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Stale sync version")
        blob.ciphertext = payload.ciphertext
        blob.version = payload.version
    db.commit()
    db.refresh(blob)
    return SyncBlobResponse(blobId=blob.blob_id, ciphertext=blob.ciphertext, version=blob.version)


@router.get("/blob", response_model=SyncBlobResponse | None)
def get_blob(
    request: Request,
    account: SyncAccount = Depends(get_sync_account),
    db: Session = Depends(get_db),
) -> SyncBlobResponse | None:
    api_limiter.check(client_key(request))
    blob = db.query(SyncBlob).filter(SyncBlob.account_id == account.id).order_by(SyncBlob.updated_at.desc()).first()
    if blob is None:
        return None
    return SyncBlobResponse(blobId=blob.blob_id, ciphertext=blob.ciphertext, version=blob.version)


@router.post("/backup", response_model=EncryptedBackupResponse, status_code=status.HTTP_201_CREATED)
def store_backup(
    payload: EncryptedBackupPayload,
    request: Request,
    account: SyncAccount = Depends(get_sync_account),
    db: Session = Depends(get_db),
) -> EncryptedBackupResponse:
    api_limiter.check(client_key(request))
    assert_opaque_ciphertext(payload.ciphertext)
    backup = EncryptedBackup(account_id=account.id, ciphertext=payload.ciphertext)
    db.add(backup)
    db.commit()
    return EncryptedBackupResponse(ciphertext=backup.ciphertext)


@router.get("/backup", response_model=EncryptedBackupResponse | None)
def latest_backup(
    request: Request,
    account: SyncAccount = Depends(get_sync_account),
    db: Session = Depends(get_db),
) -> EncryptedBackupResponse | None:
    api_limiter.check(client_key(request))
    backup = (
        db.query(EncryptedBackup)
        .filter(EncryptedBackup.account_id == account.id)
        .order_by(EncryptedBackup.created_at.desc())
        .first()
    )
    if backup is None:
        return None
    return EncryptedBackupResponse(ciphertext=backup.ciphertext)
