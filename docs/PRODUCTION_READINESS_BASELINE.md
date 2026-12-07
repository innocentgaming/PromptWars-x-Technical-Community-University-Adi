# MediStock AI — Production Readiness Baseline & Architecture

## Identified Gaps & Remediations Applied
| Severity | Area | Finding | Remediation Implemented |
|---|---|---|---|
| High | Containerisation (`backend/Dockerfile`) | Backend container ran as `root` with no `HEALTHCHECK` or `.dockerignore`. | Added non-root `medistock` user, `HEALTHCHECK`, and root `.dockerignore`. |
| High | Deployment Config (`docker-compose.prod.yml`) | Missing production PostgreSQL + Redis Compose topology and `.env.example`. | Added `docker-compose.prod.yml` (`postgres:16-alpine`, `redis:7-alpine`, resource limits, required secrets) and `.env.example`. |
| High | Database Pooling (`database.py`) | Non-SQLite engines lacked explicit pool sizing/recycle limits. | Added `pool_size=10`, `max_overflow=20`, `pool_timeout=30`, `pool_recycle=1800` for PostgreSQL. |
| Medium | Observability (`main.py`) | Plain text logging only; no Prometheus scrape endpoint. | Added `_JsonLogFormatter` (`LOG_FORMAT=json` / production) and `GET /api/metrics/prometheus`. |
| Medium | CI/CD Gates (`.github/workflows/ci.yml`) | Missing `ruff`, `pip-audit`, `npm audit`, `oxlint`, and Alembic downgrade checks. | Added full lint, security audit, and `upgrade/downgrade/upgrade` gates with `contents: read`. |
| Medium | Frontend Resilience (`ErrorBoundary.tsx`, `client.ts`) | Missing React render `ErrorBoundary` and `fetch` timeout / 401 token cleanup. | Added `ErrorBoundary` + 20s `AbortController` timeout + 401 token clear. |

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
