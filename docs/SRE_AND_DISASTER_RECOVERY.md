# MediStock AI — SRE & Disaster Recovery (`SRE_AND_DISASTER_RECOVERY.md`)

**Date:** `2026-12-08` | **Status:** **PARTIAL (Local DB Backup/Restore & Live Render Health PASS; Container Drill CI-Ready)**

## 1. Service Level Indicators & Health Controls
- **Liveness & Readiness:** `/api/health` (`200` on Render `medistock-api-sb2p`) and `/api/ready` (`200` on Render `medistock-api-sb2p`; DB outage/recovery tested in `test_readiness_check_handles_db_outage_and_recovery`).
- **Observability:** Request correlation IDs, structured JSON/text logging (`LOG_FORMAT`), and secret-free `/api/metrics` (`test_runtime_metrics_endpoint_exposes_no_secrets`).

## 2. Backup, Restoration & Rollback Verification
- **Executed Backup & Restore Test (`tests/test_disaster_recovery.py`):** `test_sqlite_backup_and_restore_preserves_inventory_and_audit_logs` passed.
- **Alembic Schema Rollback:** `alembic upgrade head` → `alembic downgrade base` → `alembic upgrade head` verified cleanly (`task-1836`).
- **Remaining Limitations:** Multi-instance PostgreSQL point-in-time recovery drills require managed cloud PostgreSQL / Docker runtime.
