# MediStock AI — Master Repository Audit (`MASTER_REPOSITORY_AUDIT.md`)

## 1. System Architecture Overview
- **Backend (`backend/`):** FastAPI (`backend/main.py`) with modular routers (`auth`, `dashboard`, `facilities`, `inventory`, `forecasts`, `expiry`, `redistribution`, `procurement`, `ai`, `alerts_reports_settings`, `advanced`), SQLAlchemy ORM (`backend/app/models.py`), Pydantic schemas (`backend/app/schemas.py`), Alembic migrations (`backend/alembic/`), HiGHS MILP optimizer (`backend/app/services/optimizer.py`), Ridge/EWMA forecasting (`backend/app/services/forecasting.py`), 5-agent orchestration (`backend/app/services/agents.py`), Redis/memory caching & Lua rate limiting (`cache.py`, `rate_limit.py`), and `scrypt`/HS256 JWT auth (`auth.py`).
- **Frontend (`frontend/`):** React + TypeScript (`strict: true`) + Vite + Recharts + `axe-core` + Vitest, with route-level `React.lazy` splitting in `App.tsx` across all 13 views and `LiveSimulationModal.tsx`.
- **Deployment & CI/CD:** `render.yaml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `.github/workflows/ci.yml`, `scripts/production_readiness_gate.ps1`.

## 2. Verification Summary
- `ruff check`: `0` errors (`All checks passed!`)
- `tsc -b` (`strict: true`): `0` errors; `oxlint`: `0` warnings/errors (25 files); `vite build`: `✓ built in 2.63s`
- `pip-audit`: `0` vulns; `npm audit --audit-level=high`: `0` vulns
- `pytest --cov=app`: `52/52` passed (`95%` coverage)
- `vitest run`: `23/23` passed
- Playwright 13-route E2E + `axe-core` WCAG 2.2 AA: `0` violations across 13/13 routes, `0` zoom/mobile overflow
- Host blockers: `docker`, `psql`, `redis-server`, `nvda` are `NOT_FOUND` on this Windows host.
