import fnmatch
import threading
import time
from datetime import date, timedelta

from redis.exceptions import RedisError

from app.services.cache import (
    cache_get,
    cache_invalidate_all,
    cache_set,
    get_cache_backend_info,
    set_redis_client_for_test,
)
from app.services.rate_limit import check_rate_limit, clear_rate_limiter


class _FakeRedisPipeline:
    def __init__(self, store: dict[str, str], zsets: dict[str, dict[str, float]]):
        self._store = store
        self._zsets = zsets
        self._ops: list[tuple] = []

    def zremrangebyscore(self, key: str, min_score: float, max_score: float):
        self._ops.append(("zremrangebyscore", key, min_score, max_score))
        return self

    def zcard(self, key: str):
        self._ops.append(("zcard", key))
        return self

    def zadd(self, key: str, mapping: dict[str, float]):
        self._ops.append(("zadd", key, mapping))
        return self

    def expire(self, key: str, ttl: int):
        self._ops.append(("expire", key, ttl))
        return self

    def execute(self):
        results = []
        for op in self._ops:
            kind = op[0]
            if kind == "zremrangebyscore":
                _, key, min_s, max_s = op
                z = self._zsets.setdefault(key, {})
                for m in [k for k, v in z.items() if min_s <= v <= max_s]:
                    del z[m]
                results.append(1)
            elif kind == "zcard":
                _, key = op
                results.append(len(self._zsets.get(key, {})))
            elif kind == "zadd":
                _, key, mapping = op
                z = self._zsets.setdefault(key, {})
                z.update(mapping)
                results.append(len(mapping))
            elif kind == "expire":
                results.append(True)
        self._ops.clear()
        return results


class _FakeRedis:
    def __init__(self):
        self.kv: dict[str, str] = {}
        self.ttls: dict[str, int] = {}
        self.zsets: dict[str, dict[str, float]] = {}
        self._lua_lock = threading.Lock()

    def ping(self):
        return True

    def get(self, key: str):
        return self.kv.get(key)

    def setex(self, key: str, ttl: int, value: str):
        self.kv[key] = value
        self.ttls[key] = ttl
        return True

    def scan_iter(self, match: str = "*", count: int = 100):
        with self._lua_lock:
            keys = list(self.kv.keys()) + list(self.zsets.keys())
        for k in keys:
            if fnmatch.fnmatch(k, match):
                yield k

    def delete(self, *keys: str):
        deleted = 0
        with self._lua_lock:
            for k in keys:
                if k in self.kv:
                    del self.kv[k]
                    deleted += 1
                if k in self.zsets:
                    del self.zsets[k]
                    deleted += 1
        return deleted

    def zrem(self, key: str, member: str):
        return 1 if self.zsets.get(key, {}).pop(member, None) is not None else 0

    def pipeline(self):
        return _FakeRedisPipeline(self.kv, self.zsets)

    def register_script(self, _script: str):
        def _run(keys: list[str], args: list):
            rkey = keys[0]
            cutoff, now_ms, limit, member, _ttl = int(args[0]), int(args[1]), int(args[2]), str(args[3]), int(args[4])
            with self._lua_lock:
                z = self.zsets.setdefault(rkey, {})
                for m in [k for k, v in z.items() if v <= cutoff]:
                    del z[m]
                if len(z) >= limit:
                    return 0
                z[member] = now_ms
                return 1
        return _run


class _FailingRedis(_FakeRedis):
    def get(self, key: str):
        raise RedisError("Simulated Redis outage")

    def setex(self, key: str, ttl: int, value: str):
        raise RedisError("Simulated Redis outage")

    def pipeline(self):
        raise RedisError("Simulated Redis outage")

    def register_script(self, _script: str):
        raise RedisError("Simulated Redis outage")


def test_memory_cache_ttl_expiration_and_invalidation():
    cache_invalidate_all()
    cache_set("ttl:test", {"ok": True}, ttl_seconds=0.05)
    assert cache_get("ttl:test", ttl_seconds=5.0) == {"ok": True}
    time.sleep(0.06)
    assert cache_get("ttl:test", ttl_seconds=0.02) is None

    cache_set("inv:test", {"ok": 2})
    cache_invalidate_all()
    assert cache_get("inv:test", ttl_seconds=30.0) is None


def test_redis_cache_and_multiworker_rate_limit_with_fallback():
    fake = _FakeRedis()
    set_redis_client_for_test(fake)
    try:
        info = get_cache_backend_info()
        assert info["backend"] == "redis"

        cache_set("dash:1", {"total_units": 420}, ttl_seconds=15.0)
        assert cache_get("dash:1", ttl_seconds=15.0) == {"total_units": 420}
        assert "medistock:cache:dash:1" in fake.kv

        cache_invalidate_all()
        assert cache_get("dash:1", ttl_seconds=15.0) is None

        clear_rate_limiter()
        assert check_rate_limit("10.0.0.1:api", limit=2, window_seconds=60.0) is True
        assert check_rate_limit("10.0.0.1:api", limit=2, window_seconds=60.0) is True
        assert check_rate_limit("10.0.0.1:api", limit=2, window_seconds=60.0) is False

        # Simulate Redis failure -> safe fallback to in-memory without crashing
        set_redis_client_for_test(_FailingRedis())
        cache_set("fallback:key", {"safe": True}, ttl_seconds=10.0)
        assert cache_get("fallback:key", ttl_seconds=10.0) == {"safe": True}
        assert check_rate_limit("10.0.0.2:api", limit=1, window_seconds=60.0) is True
        assert check_rate_limit("10.0.0.2:api", limit=1, window_seconds=60.0) is False
    finally:
        set_redis_client_for_test(None)
        cache_invalidate_all()
        clear_rate_limiter()


def test_facility_cache_isolation_and_mutation_invalidation(client, admin_headers):
    d_all = client.get("/api/dashboard").json()
    d_f1 = client.get("/api/dashboard?facility_id=1").json()
    d_f2 = client.get("/api/dashboard?facility_id=2").json()

    assert d_f1["kpis"]["total_inventory_units"] != d_all["kpis"]["total_inventory_units"]
    assert d_f1["kpis"]["total_inventory_units"] != d_f2["kpis"]["total_inventory_units"]

    # Mutate an inventory item in facility 1 and confirm cached dashboard updates immediately
    inv_f1 = client.get("/api/inventory?facility_id=1").json()[0]
    new_stock = inv_f1["current_stock"] + 25
    upd = client.patch(
        f"/api/inventory/{inv_f1['id']}",
        json={"current_stock": new_stock},
        headers=admin_headers,
    )
    assert upd.status_code == 200

    d_f1_after = client.get("/api/dashboard?facility_id=1").json()
    assert d_f1_after["kpis"]["total_inventory_units"] == d_f1["kpis"]["total_inventory_units"] + 25


def test_inventory_batch_ingest_and_filters_coverage(client, admin_headers):
    inv_list = client.get("/api/inventory?risk_level=Critical&search=a").json()
    assert isinstance(inv_list, list)

    meds = client.get("/api/medicines").json()
    facs = client.get("/api/facilities").json()
    assert meds and facs

    # Pick a non-cold-chain medicine or a cold-chain-capable facility
    non_cold_med = next((m for m in meds if not m["requires_cold_chain"]), meds[0])
    resp = client.post(
        "/api/inventory/ingest",
        json={
            "facility_id": facs[0]["id"],
            "medicine_id": non_cold_med["id"],
            "batch_number": "BATCH-TEST-999",
            "manufacturing_date": (date.today() - timedelta(days=30)).isoformat(),
            "expiry_date": (date.today() + timedelta(days=365)).isoformat(),
            "quantity": 50,
            "storage_location": "Cold Room B",
        },
        headers=admin_headers,
    )
    assert resp.status_code == 201
    assert resp.json()["batch_number"] == "BATCH-TEST-999"

    # Invalid facility/medicine returns 404
    bad = client.post(
        "/api/inventory/ingest",
        json={
            "facility_id": 99999,
            "medicine_id": non_cold_med["id"],
            "batch_number": "BATCH-BAD",
            "manufacturing_date": date.today().isoformat(),
            "expiry_date": (date.today() + timedelta(days=90)).isoformat(),
            "quantity": 10,
            "storage_location": "Shelf X",
        },
        headers=admin_headers,
    )
    assert bad.status_code == 404


def test_concurrent_cache_and_rate_limit_consistency():
    from concurrent.futures import ThreadPoolExecutor

    cache_invalidate_all()
    clear_rate_limiter()

    def worker(i: int) -> bool:
        cache_set(f"conc:{i % 3}", {"idx": i % 3}, ttl_seconds=10.0)
        val = cache_get(f"conc:{i % 3}", ttl_seconds=10.0)
        assert val is not None and val["idx"] == i % 3
        return check_rate_limit("conc-ip:api", limit=10, window_seconds=60.0)

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(worker, range(20)))

    assert sum(1 for r in results if r) == 10
    assert sum(1 for r in results if not r) == 10

    # Atomic Redis Lua sliding-window under 8-worker concurrency
    fake = _FakeRedis()
    set_redis_client_for_test(fake)
    try:
        clear_rate_limiter()
        with ThreadPoolExecutor(max_workers=8) as pool:
            redis_results = list(
                pool.map(lambda _i: check_rate_limit("redis-conc:api", limit=5, window_seconds=60.0), range(12))
            )
        assert sum(1 for r in redis_results if r) == 5
        assert sum(1 for r in redis_results if not r) == 7
    finally:
        set_redis_client_for_test(None)
        cache_invalidate_all()
        clear_rate_limiter()


def test_digital_twin_and_forecasts_cache_hit_and_invalidation(client, admin_headers):
    dt1 = client.get("/api/digital-twin").json()
    fc1 = client.get("/api/forecasts?facility_id=1").json()
    assert dt1["nodes"] and fc1
    assert cache_get("digital_twin:default", ttl_seconds=30.0) is not None
    assert cache_get("forecasts:1:All:", ttl_seconds=30.0) is not None

    # Mutate inventory and verify digital-twin & forecast caches are invalidated
    inv = client.get("/api/inventory?facility_id=1").json()[0]
    res = client.patch(
        f"/api/inventory/{inv['id']}",
        json={"current_stock": inv["current_stock"] + 15},
        headers=admin_headers,
    )
    assert res.status_code == 200
    assert cache_get("digital_twin:default", ttl_seconds=30.0) is None
    assert cache_get("forecasts:1:All:", ttl_seconds=30.0) is None
