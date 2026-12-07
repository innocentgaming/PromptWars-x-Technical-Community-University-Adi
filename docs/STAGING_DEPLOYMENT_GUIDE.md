# MediStock AI — Staging & Production Deployment Guide

1. Copy `.env.example` to `.env` and set strong `POSTGRES_PASSWORD`, `JWT_SECRET_KEY` (>=32 chars, no `dev-only`), `CORS_ORIGINS`, and `ENABLE_DEMO_RESET=false`.
2. Build & start stack: `docker compose -f docker-compose.prod.yml up -d --build`.
3. Verify health & readiness: `GET /api/health` (`200`), `GET /api/ready` (`200`, `database: connected`, `cache_backend: redis`), `GET /api/metrics`.
4. Run smoke checks against auth, dashboard, inventory, and redistribution endpoints.
*(Note: `docker compose` execution on this Windows host is `BLOCKED` because `docker` is not installed.)*

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
