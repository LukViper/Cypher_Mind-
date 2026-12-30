from typing import Any, Protocol, TypeVar

# Base repository contract placeholder for future persistence abstractions.
T = TypeVar("T")


class BaseRepository(Protocol[T]):
    def add(self, entity: T) -> None:
        ...

    def get_by_id(self, entity_id: str) -> T | None:
        ...

    def list(self) -> list[T]:
        ...

    def delete(self, entity_id: str) -> None:
        ...
