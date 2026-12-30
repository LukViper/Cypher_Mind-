from dataclasses import dataclass
from datetime import datetime


@dataclass
class User:
    id: str
    email: str
    username: str
    created_at: datetime | None = None
    last_login_at: datetime | None = None
    vault_initialized: bool = False
