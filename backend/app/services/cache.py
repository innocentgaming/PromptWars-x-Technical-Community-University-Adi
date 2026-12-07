import json
import logging
import math
import threading
import time
from typing import Any

import redis
from redis.exceptions import RedisError

from app.config import get_settings

logger = logging.getLogger("medistock.cache")

_lock = threading.Lock()
_store: dict[str, tuple[float, Any]] = {}
_cache_hits = 0
_cache_misses = 0
_redis_client: redis.Redis | None = None
_redis_init_attempted = False
_redis_url_cached: str | None = None


def set_redis_client_for_test(client: Any | None) -> None:
    """Allow tests to inject a mock/fake Redis client or reset to auto-detect."""
    global _redis_client, _redis_init_attempted, _redis_url_cached
    with _lock:
        _redis_client = client
        _redis_init_attempted = client is not None
        _redis_url_cached = "__test__" if client is not None else None


def get_redis_client() -> redis.Redis | None:
    """Return a healthy Redis client if REDIS_URL is configured, else None."""
    global _redis_client, _redis_init_attempted, _redis_url_cached
    settings = get_settings()
    if _redis_url_cached == "__test__" and _redis_client is not None:
        return _redis_client

    redis_url = settings.REDIS_URL
    if not redis_url:
        return None

    with _lock:
        if _redis_init_attempted and _redis_url_cached == redis_url:
            return _redis_client
        _redis_init_attempted = True
        _redis_url_cached = redis_url
        try:
            client = redis.from_url(
                redis_url,
                decode_responses=True,
                socket_connect_timeout=0.5,
                socket_timeout=0.5,
            )
            client.ping()
            _redis_client = client
            logger.info("Connected to Redis cache/rate-limit backend.")
        except (RedisError, OSError) as exc:
            logger.warning("Redis unavailable (%s); falling back to in-memory store.", exc)
            _redis_client = None
        return _redis_client


def get_cache_backend_info() -> dict[str, Any]:
    settings = get_settings()
    client = get_redis_client()
    with _lock:
        hits = _cache_hits
        misses = _cache_misses
    total = hits + misses
    return {
        "backend": "redis" if client is not None else "memory",
        "redis_configured": bool(settings.REDIS_URL),
        "hits": hits,
        "misses": misses,
        "hit_ratio": round(hits / total, 3) if total > 0 else 0.0,
    }


def cache_get(key: str, ttl_seconds: float = 30.0) -> Any | None:
    global _cache_hits, _cache_misses
    settings = get_settings()
    client = get_redis_client()
    if client is not None:
        try:
            raw = client.get(f"{settings.REDIS_KEY_PREFIX}cache:{key}")
            if raw is not None:
                with _lock:
                    _cache_hits += 1
                return json.loads(raw)
            with _lock:
                _cache_misses += 1
            return None
        except (RedisError, OSError, json.JSONDecodeError) as exc:
            logger.warning("Redis cache_get fallback to memory: %s", exc)

    with _lock:
        entry = _store.get(key)
        if not entry:
            _cache_misses += 1
            return None
        ts, val = entry
        if (time.monotonic() - ts) > ttl_seconds:
            _store.pop(key, None)
            _cache_misses += 1
            return None
        _cache_hits += 1
        return val


def cache_set(key: str, value: Any, ttl_seconds: float = 30.0) -> None:
    settings = get_settings()
    client = get_redis_client()
    if client is not None:
        try:
            ttl_int = max(1, int(math.ceil(ttl_seconds)))
            client.setex(
                f"{settings.REDIS_KEY_PREFIX}cache:{key}",
                ttl_int,
                json.dumps(value, default=str),
            )
            return
        except (RedisError, OSError, TypeError) as exc:
            logger.warning("Redis cache_set fallback to memory: %s", exc)

    with _lock:
        _store[key] = (time.monotonic(), value)


def cache_invalidate_all() -> None:
    settings = get_settings()
    client = get_redis_client()
    if client is not None:
        try:
            pattern = f"{settings.REDIS_KEY_PREFIX}cache:*"
            keys = list(client.scan_iter(match=pattern, count=200))
            if keys:
                client.delete(*keys)
        except (RedisError, OSError) as exc:
            logger.warning("Redis cache_invalidate_all error: %s", exc)

    with _lock:
        _store.clear()
