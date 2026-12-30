from typing import Any, Protocol

# Repository interface placeholder for future user persistence operations.
class UserRepository(Protocol):
    def add(self, user: Any) -> None:
        ...

    def get_by_id(self, user_id: str) -> Any | None:
        ...

    def list(self) -> list[Any]:
        ...
