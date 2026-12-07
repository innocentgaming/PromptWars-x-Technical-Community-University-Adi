import logging
import threading
import time
import uuid
from collections import defaultdict, deque

from redis.exceptions import RedisError

from app.config import get_settings
from app.services.cache import get_redis_client

logger = logging.getLogger("medistock.rate_limit")

_lock = threading.Lock()
_rate_buckets: dict[str, deque[float]] = defaultdict(deque)

# Atomic Redis Lua sliding-window rate limiter (eliminates multi-worker ZCARD/ZADD TOCTOU race)
_LUA_SLIDING_WINDOW = """
local key = KEYS[1]
local cutoff = tonumber(ARGV[1])
local now_ms = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]
local ttl_sec = tonumber(ARGV[5])

redis.call('ZREMRANGEBYSCORE', key, 0, cutoff)
local count = redis.call('ZCARD', key)
if count >= limit then
    return 0
end
redis.call('ZADD', key, now_ms, member)
redis.call('EXPIRE', key, ttl_sec)
return 1
"""


def clear_rate_limiter() -> None:
    with _lock:
        _rate_buckets.clear()
    settings = get_settings()
    client = get_redis_client()
    if client is not None:
        try:
            keys = list(client.scan_iter(match=f"{settings.REDIS_KEY_PREFIX}rl:*", count=200))
            if keys:
                client.delete(*keys)
        except (RedisError, OSError):
            pass


def check_rate_limit(bucket_key: str, limit: int, window_seconds: float = 60.0) -> bool:
    """
    Return True if the request is allowed, False if rate limit is exceeded.
    Uses an atomic Redis Lua sliding-window script when Redis is available, with
    thread-safe in-memory sliding-window fallback for local development.
    """
    settings = get_settings()
    client = get_redis_client()
    if client is not None:
        try:
            rkey = f"{settings.REDIS_KEY_PREFIX}rl:{bucket_key}"
            now_ms = int(time.time() * 1000)
            cutoff_ms = now_ms - int(window_seconds * 1000)
            member = f"{now_ms}:{uuid.uuid4().hex[:8]}"
            ttl_sec = int(window_seconds) + 5
            script = client.register_script(_LUA_SLIDING_WINDOW)
            allowed = script(keys=[rkey], args=[cutoff_ms, now_ms, limit, member, ttl_sec])
            return bool(int(allowed))
        except (RedisError, OSError) as exc:
            logger.warning("Redis rate limit fallback to memory: %s", exc)

    now = time.monotonic()
    with _lock:
        if len(_rate_buckets) > 10000:
            stale = [k for k, v in _rate_buckets.items() if not v or (now - v[-1]) > window_seconds]
            for k in stale:
                del _rate_buckets[k]
        dq = _rate_buckets[bucket_key]
        while dq and now - dq[0] > window_seconds:
            dq.popleft()
        if len(dq) >= limit:
            return False
        dq.append(now)
        return True
