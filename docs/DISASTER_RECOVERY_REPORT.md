# MediStock AI — Disaster Recovery Report

## Backup & Restore Verification (`backend/tests/test_disaster_recovery.py`)
- **Online Backup:** `sqlite3.Connection.backup()` tested against an active seeded database, creating a consistent snapshot without downtime.
- **Restore Integrity:** Primary database deletion and restoration from backup verified exact row-count parity across `HealthcareFacility`, `Inventory`, `MedicineBatch`, and `AuditLog`.
- **Outage & Recovery:** `GET /api/ready` verified to return `503 Service Unavailable` (`{"status": "unready"}`) during simulated DB outage and recover to `200 OK` (`{"status": "ready"}`) when restored.
