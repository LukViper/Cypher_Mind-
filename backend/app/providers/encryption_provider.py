from typing import Protocol

# Provider interface placeholder for future encryption operations.
class EncryptionProvider(Protocol):
    def encrypt(self, plaintext: str, key: bytes) -> str:
        ...

    def decrypt(self, ciphertext: str, key: bytes) -> str:
        ...
