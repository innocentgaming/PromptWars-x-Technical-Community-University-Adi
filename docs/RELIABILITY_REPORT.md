# MediStock AI — Reliability & Disaster Recovery Report

## Fault-Tolerance & Recovery Controls
- **Redis Outage Fallback (`backend/app/services/cache.py`, `rate_limit.py`):** Catching `RedisError`/`OSError` transparently falls back to thread-safe in-memory TTL caching and sliding-window rate limiting without failing API requests.
- **Database Health & Outage Detection (`backend/main.py` `/api/ready`):** Executes `SELECT 1` and returns `503 Service Unavailable` during DB outage, automatically recovering to `200 OK` (`{"status": "ready", "database": "connected"}`) when DB connectivity returns (`test_readiness_check_handles_db_outage_and_recovery`).
- **Concurrency & Transaction Atomicity (`backend/app/services/redistribution.py`):** Serialized `_approval_lock` + atomic conditional SQL `UPDATE ... WHERE id = :id AND approval_status = 'Pending'` + rollback on safety failure guarantees zero double-approvals (`test_concurrent_duplicate_approvals_only_one_succeeds`).
- **Multi-Agent Failure Isolation (`backend/app/services/agents.py`):** `CentralAIOrchestrator` wraps each of the 5 agents in an isolated `try/except`, reporting `"Degraded"` with `failed_agents` while returning completed traces from healthy agents (`test_agent_failure_isolation_request_id_and_db_check_constraint`).
- **LLM Outage Fallback (`backend/app/services/llm.py`):** Gracefully falls back to deterministic grounded synthesis when `GEMINI_API_KEY` is absent or external Gemini API fails (`test_gemini_grounded_synthesis_and_fallback`).
- **SQLite Backup & Restore (`tests/test_disaster_recovery.py`):** Verified SQLite backup/restore preserves inventory ledgers and audit logs.
- **Alembic Migration Roundtrip:** Verified `alembic upgrade head` -> `downgrade base` -> `upgrade head` (`bd584e1228cd, initial_schema`) on a clean SQLite database.

## Live Infrastructure Gaps (`BLOCKED`)
- **Live PostgreSQL & External Redis Failover:** `BLOCKED` (`docker`, `redis-server`, and `psql` are not installed on this Windows host; Redis outage fallback was verified via `RedisError` fault injection against `_FailingRedis`).
