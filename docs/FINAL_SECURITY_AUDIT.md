# MediStock AI — Final Security Audit

See [SECURITY_AUDIT.md](SECURITY_AUDIT.md) and [PRODUCTION_SECURITY_HARDENING.md](PRODUCTION_SECURITY_HARDENING.md).
- `pip-audit -r backend/requirements.txt`: `No known vulnerabilities found`.
- `npm audit --json`: `0` vulnerabilities across `247` dependencies (`49` prod, `198` dev).
- `6/6` security tests (`test_security.py`), atomic Redis Lua sliding-window rate limiter (`rate_limit.py`), atomic SQL + lock redistribution approval (`redistribution.py`), non-root `Dockerfile`, and `live-postgres-redis-ci` service container workflow (`.github/workflows/ci.yml`).
- **Live Redis/PostgreSQL Container Execution:** `BLOCKED` locally (`docker`, `redis-server`, `psql` `NOT_FOUND`).
