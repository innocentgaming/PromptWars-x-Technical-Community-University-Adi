# MediStock AI — Release Checklist

- [ ] CI `backend-ci` and `frontend-ci` green on target commit.
- [ ] Encrypted PostgreSQL backup taken and verified off-host.
- [ ] `.env` validated (`ENVIRONMENT=production`, unique `JWT_SECRET_KEY`, `ENABLE_DEMO_RESET=false`).
- [ ] `alembic upgrade head` executed and verified.
- [ ] `/api/health`, `/api/ready` (`cache_backend: redis`), and `/api/metrics/prometheus` returning `200`.
- [ ] Smoke tests passed; monitoring & error-rate alerts active.

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
