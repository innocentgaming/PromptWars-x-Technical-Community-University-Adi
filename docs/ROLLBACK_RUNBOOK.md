# MediStock AI — Rollback Runbook

1. **Application Rollback:** Re-deploy previous known-good container tag (`docker compose -f docker-compose.prod.yml up -d --no-deps backend frontend`).
2. **Schema Rollback (only if migration-compatible):** `alembic downgrade -1` (never run destructive downgrades without verifying off-host PostgreSQL backup).
3. **Full Data Restore:** Restore pre-release `pg_dump` custom archive into PostgreSQL, verify `alembic current` & row counts, restart backend, and confirm `/api/ready` returns `200`.

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
