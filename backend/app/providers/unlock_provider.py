from typing import Protocol

# Provider interface placeholder for future vault unlock strategies.
class UnlockProvider(Protocol):
    def unlock(self, vault_key: str) -> bool:
        ...
