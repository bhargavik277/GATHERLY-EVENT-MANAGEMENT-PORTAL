"""Lightweight in-process, per-client rate limiting for sensitive public endpoints.

This limiter uses a bounded sliding window in memory. It works per server
process only and does not coordinate across multiple workers or instances.
For horizontal scaling, replace it with a shared store such as Redis.
"""

import math
import time
from collections import deque
from threading import Lock

from fastapi import HTTPException, Request, Response, status

from app.core.config import settings


class InMemoryRateLimiter:
    """Thread-safe sliding-window limiter with a bounded number of client keys."""

    def __init__(self, max_keys: int = 10_000) -> None:
        self._max_keys = max_keys
        self._hits: dict[str, deque[float]] = {}
        self._lock = Lock()

    def check(self, key: str, limit: int, window_seconds: int) -> tuple[bool, int, int]:
        """Record one request and return ``(allowed, retry_after, remaining)``."""
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            hits = self._hits.get(key)
            if hits is None:
                hits = deque()
                self._hits[key] = hits

            while hits and hits[0] <= cutoff:
                hits.popleft()

            if len(hits) >= limit:
                retry_after = max(1, math.ceil(hits[0] + window_seconds - now))
                return False, retry_after, 0

            hits.append(now)
            remaining = max(limit - len(hits), 0)
            self._prune_locked(cutoff)
            return True, 0, remaining

    def _prune_locked(self, cutoff: float) -> None:
        if len(self._hits) <= self._max_keys:
            return
        for key in [k for k, v in self._hits.items() if not v or v[-1] <= cutoff]:
            self._hits.pop(key, None)
        while len(self._hits) > self._max_keys:
            self._hits.pop(next(iter(self._hits)))

    def reset(self) -> None:
        """Clear all recorded requests (used by tests and maintenance hooks)."""
        with self._lock:
            self._hits.clear()


rate_limiter = InMemoryRateLimiter()


def rate_limit_dependency(scope: str, limit_setting: str, window_setting: str):
    """Build a FastAPI dependency that limits requests per client host and scope."""

    def _dependency(request: Request, response: Response) -> None:
        if not settings.rate_limit_enabled:
            return

        limit = max(int(getattr(settings, limit_setting)), 1)
        window_seconds = max(int(getattr(settings, window_setting)), 1)
        client_host = request.client.host if request.client else "unknown"
        allowed, retry_after, remaining = rate_limiter.check(
            f"{scope}:{client_host}", limit, window_seconds
        )

        response.headers["X-RateLimit-Limit"] = str(limit)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please try again later.",
                headers={
                    "Retry-After": str(retry_after),
                    "X-RateLimit-Limit": str(limit),
                    "X-RateLimit-Remaining": "0",
                },
            )

    return _dependency
