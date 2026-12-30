import pytest
from fastapi import HTTPException

from app.core.rate_limit import RateLimiter


def test_rate_limiter_rejects_burst() -> None:
    limiter = RateLimiter(max_requests=2, window_seconds=60)
    limiter.check("client")
    limiter.check("client")
    with pytest.raises(HTTPException) as exc:
        limiter.check("client")
    assert exc.value.status_code == 429
