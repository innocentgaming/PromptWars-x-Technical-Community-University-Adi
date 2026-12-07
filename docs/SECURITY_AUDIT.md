# MediStock AI — Security Audit

## Authentication & Token Lifecycle
- **JWT (`backend/app/auth.py`):** `HS256` signed tokens via `PyJWT`, enforcing `exp`, `iat`, `sub`, `iss` (`medistock-ai`), and `aud` (`medistock-clients`) with fixed `algorithms=[settings.JWT_ALGORITHM]`.
- **Password Hashing:** `hashlib.scrypt(n=16384, r=8, p=1, dklen=32)` with 16-byte OS CSPRNG salt and `hmac.compare_digest`.
- **Production Guard (`backend/main.py`):** Startup refuses to boot in `ENVIRONMENT=production` if `JWT_SECRET_KEY` still contains the dev default.

## Authorisation & Healthcare Safety Controls
- **RBAC:** `Admin`, `FacilityManager` (strictly scoped to `user.facility_id`), and `Viewer` (read-only).
- **Privilege Escalation Prevention:** `POST /api/auth/register` always creates `Viewer`; client-supplied `X-User-Role` / `X-Facility-Id` headers are ignored.
- **Simulation Protection:** `POST /api/simulation/reset` requires `Admin` JWT, `{"confirm": "RESET_SIMULATION"}`, and `ENVIRONMENT != "production"`.
- **Safety Guardrails:** Backend rejects expired, quarantined, insufficient-shelf-life, safety-stock-violating, or cold-chain-incompatible transfers (`400`).

## Security Test Results & Dependency Audits
- **Backend Security Tests (`backend/tests/test_security.py`):** `6/6` security tests passed (unauthenticated/forged headers, expired/bad-sig/wrong-iss JWT, privilege escalation, cross-facility isolation, simulation reset guards, rate-limiting `429` + security headers).
- **Concurrency & Cache Isolation Tests:** `test_concurrent_duplicate_approvals_only_one_succeeds` (4-thread atomic conditional SQL + `_approval_lock`) and `test_facility_cache_isolation_and_mutation_invalidation` passed; atomic Redis Lua sliding-window rate limiting (`register_script` eliminating `ZCARD`/`ZADD` TOCTOU races) + safe in-memory fallback verified under 8-worker concurrency in `test_concurrent_cache_and_rate_limit_consistency`.
- **Dependency Vulnerability Audits:**
  - `pip-audit -r backend/requirements.txt`: **No known vulnerabilities found**.
  - `cd frontend; npm audit --json`: **0 vulnerabilities** (`info: 0, low: 0, moderate: 0, high: 0, critical: 0`) across `247` dependencies (`49` prod, `198` dev).
- **Live External Infrastructure (`BLOCKED`):** Live external Redis & PostgreSQL container testing is `BLOCKED` (`docker`, `redis-server`, and `psql` are not installed on this Windows host); Redis Lua rate limiting and outage fallback were verified in-process via `_FakeRedis` / `_FailingRedis`.

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
