import os
import time
from concurrent.futures import ThreadPoolExecutor

import pytest
import redis
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.auth import create_access_token
from app.database import SessionLocal, engine
from app.models import RedistributionProposal, User
from app.services.cache import cache_get, cache_invalidate_all, cache_set
from app.services.rate_limit import check_rate_limit
from app.services.redistribution import approve_proposal

LIVE_INFRA = os.getenv("LIVE_INFRA_TESTS") == "1"
SKIP_REASON = "Requires live PostgreSQL + Redis service containers (LIVE_INFRA_TESTS=1)."


@pytest.mark.skipif(not LIVE_INFRA, reason=SKIP_REASON)
def test_live_postgres_connectivity_and_rollback():
    with engine.connect() as conn:
        assert conn.execute(text("SELECT 1")).scalar() == 1

    db = SessionLocal()
    try:
        db.execute(text("UPDATE facility_inventory SET current_stock = -5 WHERE id = 1"))
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()
    finally:
        db.close()


@pytest.mark.skipif(not LIVE_INFRA, reason=SKIP_REASON)
def test_live_postgres_concurrent_approval_atomicity(client):
    with SessionLocal() as db:
        admin = db.query(User).filter(User.role == "Admin").first()
        proposal = db.query(RedistributionProposal).filter(RedistributionProposal.approval_status == "Pending").first()
        if not admin or not proposal:
            pytest.skip("No pending proposal seeded")
        token = create_access_token(admin)
        prop_id = proposal.id

    def _approve():
        with SessionLocal() as thread_db:
            try:
                approve_proposal(thread_db, prop_id, actor="ci-admin", actor_role="Admin")
                return 200
            except Exception:
                thread_db.rollback()
                return 409

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(lambda _: _approve(), range(4)))
    assert results.count(200) == 1
    assert token


@pytest.mark.skipif(not LIVE_INFRA, reason=SKIP_REASON)
def test_live_redis_cache_ttl_invalidation_and_rate_limit():
    redis_url = os.environ["REDIS_URL"]
    r = redis.Redis.from_url(redis_url, decode_responses=True)
    assert r.ping() is True

    cache_set("live_infra:test_key", {"ok": True}, ttl_seconds=1)
    assert cache_get("live_infra:test_key") == {"ok": True}
    time.sleep(1.2)
    assert cache_get("live_infra:test_key") is None

    cache_set("live_infra:inv_key", {"v": 1}, ttl_seconds=60)
    cache_invalidate_all()
    assert cache_get("live_infra:inv_key") is None

    key = f"live_infra:rl:{int(time.time())}"
    allowed = [check_rate_limit(key, limit=3, window_seconds=10)[0] for _ in range(5)]
    assert allowed[:3] == [True, True, True]
    assert allowed[3:] == [False, False]
