# MediStock AI — Production Security Hardening

See also [SECURITY_AUDIT.md](SECURITY_AUDIT.md).
- **Auth & Isolation:** HS256 JWT (`exp`, `iat`, `sub`, `iss`, `aud`), `scrypt` password hashing, RBAC (`Admin`, `FacilityManager` scoped to `facility_id`, `Viewer`), production startup guard rejecting default `JWT_SECRET_KEY`, and `401` auto-clear of stale client tokens (`client.ts`).
- **Infrastructure & Container Hardening:** Non-root `medistock` user in `backend/Dockerfile`, `.dockerignore`, `docker-compose.prod.yml` with required env secrets and `ENABLE_DEMO_RESET=false`, atomic Redis Lua rate limiter, `pip-audit` (`0` vulns), and `npm audit` (`0` vulns).
- **Blocked:** Live external Redis & PostgreSQL container security testing (`docker`, `redis-server`, `psql` `NOT_FOUND` on host).

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
