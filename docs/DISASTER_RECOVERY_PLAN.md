# MediStock AI — Disaster Recovery Plan

For backup procedures and local SQLite recovery validation, see [BACKUP_AND_RESTORATION.md](BACKUP_AND_RESTORATION.md).

- **Database Failure:** `/api/ready` returns `503`; restore from latest verified off-host `pg_dump`/WAL backup and run `alembic current` before resuming traffic.
- **Redis Failure:** `cache.py` and `rate_limit.py` automatically fall back to thread-safe in-memory storage on `RedisError`/`OSError` without downtime.
- **External AI Outage:** `llm.py` falls back to deterministic grounded synthesis; `CentralAIOrchestrator` isolates per-agent exceptions (`Degraded` status).

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
