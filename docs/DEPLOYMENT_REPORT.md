# MediStock AI — Deployment Report

## Deployment Artifacts
- `backend/Dockerfile`: Python 3.12-slim running `alembic upgrade head && uvicorn main:app --host 0.0.0.0 --port 8000`.
- `frontend/Dockerfile`: Multi-stage Node 22 build served by Nginx.
- `docker-compose.yml`: Orchestrates backend (`8000`) and frontend (`5173`).
- `.github/workflows/ci.yml`: Runs Alembic migration verification, `pytest --cov=app`, `vitest --coverage`, and `npm run build`.

## Verification Status
- **Verified locally:** FastAPI `TestClient`, Alembic SQLite migrations, `ruff`, `oxlint`, `pytest`, `vitest`, `tsc -b && vite build`.
- **Not executed in this environment:** Docker daemon image builds and live PostgreSQL deployment.
