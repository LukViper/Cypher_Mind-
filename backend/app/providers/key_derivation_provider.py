from typing import Protocol

# Provider interface placeholder for future key derivation logic.
class KeyDerivationProvider(Protocol):
    def derive_key(self, password: str, salt: bytes) -> bytes:
        ...
