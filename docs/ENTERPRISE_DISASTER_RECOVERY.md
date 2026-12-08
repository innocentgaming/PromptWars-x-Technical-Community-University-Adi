# MediStock AI 2.0 — Enterprise Disaster Recovery (`ENTERPRISE_DISASTER_RECOVERY.md`)

- **Implemented & Tested:** SQLite backup & restoration drill preserving inventory & audit logs (`test_sqlite_backup_and_restore_preserves_inventory_and_audit_logs`), DB outage/recovery readiness check (`test_readiness_check_handles_db_outage_and_recovery`), Redis failure memory fallback (`test_redis_cache_and_multiworker_rate_limit_with_fallback`), and Alembic `downgrade base` schema rollback.
- **Blocked Locally:** Managed PostgreSQL PITR / multi-node Redis failover drills (`docker`, `psql`, `redis-server` `NOT_FOUND` on host).
