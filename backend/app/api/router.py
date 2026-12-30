from fastapi import APIRouter

from app.api.routers.auth import router as auth_router
from app.api.routers.health import router as health_router
from app.api.routers.sync import router as sync_router
from app.api.routers.vault import router as vault_router

api_router = APIRouter()
api_router.include_router(health_router, prefix="/health", tags=["health"])
api_router.include_router(auth_router, prefix="/auth", tags=["auth"])
api_router.include_router(vault_router, prefix="/vault", tags=["vault"])
api_router.include_router(sync_router, prefix="/sync", tags=["sync"])
