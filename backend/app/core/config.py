from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Cypher-Mind API"
    app_env: Literal["development", "testing", "production"] = "development"
    debug: bool = True
    database_url: str = "sqlite:///./ciphermind.db"
    # PostgreSQL example: postgresql+psycopg://cypher:cypher@127.0.0.1:5432/cyphermind
    log_level: str = "INFO"
    jwt_secret: str = "cypher-mind-dev-only-change-me-32b"
    jwt_algorithm: str = "HS256"
    jwt_access_ttl_minutes: int = 15
    jwt_refresh_ttl_days: int = 7
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:5174,http://127.0.0.1:5174,"
        "https://localhost,capacitor://localhost,http://localhost"
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
