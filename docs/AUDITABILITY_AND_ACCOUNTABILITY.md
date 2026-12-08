# MediStock AI 2.0 — Auditability & Accountability (`AUDITABILITY_AND_ACCOUNTABILITY.md`)

- **Implemented & Tested:** Immutable append-only `AuditLog` trail (`backend/app/services/audit.py`) recording `actor`, `actor_role`, `action`, `entity_type`, `entity_id`, `details`, and `created_at` across approvals, rejections, threshold updates, inventory changes, and simulation resets (`SettingsPage`, `test_sqlite_backup_and_restore_preserves_inventory_and_audit_logs`).
- **Secret Hygiene:** Passwords (`scrypt` hashed), JWT tokens, and credentials are never written to audit logs or telemetry.
