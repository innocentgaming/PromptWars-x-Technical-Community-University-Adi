# MediStock AI — Final Remediation Master Plan

| Finding ID | Severity | Affected File/Module | Root Cause | Correction | Validation Method | Final Status |
|---|---|---|---|---|---|---|
| FND-01 | High | `.github/workflows/ci.yml` | CI lacked live `postgres:16-alpine` and `redis:7-alpine` service containers. | Added `live-postgres-redis-ci` job with healthchecks, `psycopg[binary]`, Alembic `upgrade head`, and live pytest. | GitHub Actions CI (`BLOCKED` locally: no Docker). | **PASS (Config) / BLOCKED (Local Run)** |
| FND-02 | Medium | `backend/Dockerfile`, `frontend/Dockerfile`, `.dockerignore`, `docker-compose.prod.yml` | Root container user, missing `HEALTHCHECK`, missing prod Compose & `.dockerignore`. | Added non-root `medistock` user, `HEALTHCHECK`, `.dockerignore`, `.env.example`, and `docker-compose.prod.yml`. | `Dockerfile` review (`BLOCKED`: no Docker daemon). | **PASS (Config) / BLOCKED (Build)** |
| FND-03 | Medium | `backend/app/database.py`, `backend/main.py` | Default pool settings for PG; no Prometheus metrics or JSON logger. | Added PG pooling (`pool_size=10`), `_JsonLogFormatter`, `/api/metrics`, `/api/metrics/prometheus`. | `pytest` (`49/49`), live `/api/metrics` (`200`). | **PASS** |
| FND-04 | Medium | `frontend/src/components/ErrorBoundary.tsx`, `src/api/client.ts` | Missing React `ErrorBoundary` and `fetch` timeout / `401` token cleanup. | Added `ErrorBoundary` + 20s `AbortController` timeout + `401` token clear. | `vitest` (`20/20`), `vite build` (`2.50s`). | **PASS** |
| FND-05 | Low | `starlette==1.10.0` (`fastapi/testclient.py`) | External `StarletteDeprecationWarning` (`httpx2` notice) in third-party package. | Documented external origin; intentionally not suppressed or edited. | Verified in `pytest` output. | **DOCUMENTED** |
| FND-06 | High | Host Environment | `nvda`, `docker`, `redis-server`, `psql` `NOT_FOUND` on Windows host. | Documented `NOT EXECUTED` (manual AT) and `BLOCKED` (live containers). | Host tool check. | **BLOCKED / NOT EXECUTED** |

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
