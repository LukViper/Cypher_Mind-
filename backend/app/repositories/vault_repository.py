from typing import Any, Protocol

# Repository interface placeholder for future vault entry persistence operations.
class VaultEntryRepository(Protocol):
    def add(self, entry: Any) -> None:
        ...

    def get_by_id(self, entry_id: str) -> Any | None:
        ...

    def list(self) -> list[Any]:
        ...
