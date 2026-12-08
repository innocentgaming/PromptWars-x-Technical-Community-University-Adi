# MediStock AI — Distributed Systems & Data Integrity (`DISTRIBUTED_SYSTEMS_RELIABILITY.md`)

**Date:** `2026-12-08` | **Status:** **PARTIAL (Local Concurrency & Fallback PASS; Live PG/Redis CI Ready)**

## Verified Concurrency & Transaction Controls
- **Atomic Redistribution Approval (`backend/app/services/redistribution.py`):** Updates source batch, source inventory, destination inventory, proposal status, audit trail, and forecast recalculation atomically; concurrent duplicate approval returns `409 Conflict` for the losing thread (`test_concurrent_duplicate_approvals_only_one_succeeds`).
- **Database Check Constraints & Rollback:** Negative stock writes trigger `IntegrityError` and safe rollback (`test_agent_failure_isolation_request_id_and_db_check_constraint`, `test_live_postgres_connectivity_and_rollback`).
- **Redis Fallback & Cache Invalidation:** `cache.py` and `rate_limit.py` degrade gracefully to process-local memory when Redis errors or disconnects (`test_redis_cache_and_multiworker_rate_limit_with_fallback`, `test_concurrent_cache_and_rate_limit_consistency`).
- **Remaining Limitations:** Multi-worker distributed Redis locking/rate limiting requires live `redis:7-alpine` & `postgres:16-alpine` via `.github/workflows/live-infrastructure-tests.yml`.
