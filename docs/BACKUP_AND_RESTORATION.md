# MediStock AI — Backup, Disaster Recovery & Recovery Validation

- **PostgreSQL Backup Strategy (Production):** Daily encrypted `pg_dump --format=custom` + WAL archiving to off-host object storage with 30-day retention and checksum verification; backups must never reside inside the application container.
- **Recovery Sequence:** (1) Restore PostgreSQL volume/dump into staging, (2) verify `alembic current` and row counts (`inventories`, `medicine_batches`, `purchase_orders`, `redistribution_proposals`, `users`, `audit_logs`), (3) start Redis (cache warms lazily; rate-limit windows reset), (4) start backend & verify `/api/ready` (`200`).
- **Measured Local Recovery Evidence (`test_disaster_recovery.py`):** SQLite backup/restore verified inventory & audit-log preservation; `/api/ready` verified `503` during DB outage and automatic recovery to `200` on restore.
- **RPO / RTO:** Production PostgreSQL RPO/RTO targets are environment-dependent and **not claimed as measured** until tested on the target PostgreSQL host (`BLOCKED` here).

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
