# MediStock AI — Production Architecture

- **Frontend:** React 19 + TypeScript + Vite 8 (`55.91 kB` / `17.22 kB` gzip entry JS), wrapped in `<ErrorBoundary>`, `<MotionConfig reducedMotion="user">`, and 20s timeout-guarded `fetch` client (`src/api/client.ts`).
- **Backend API:** FastAPI modular routers (`/api/auth`, `/api/dashboard`, `/api/facilities`, `/api/inventory`, `/api/forecasts`, `/api/expiry`, `/api/redistribution`, `/api/procurement`, `/api/ai`, `/api/what-if/run`, `/api/digital-twin`, `/api/health`, `/api/ready`, `/api/metrics`, `/api/metrics/prometheus`).
- **Domain Services:** Ridge/EWMA forecasting, IsolationForest anomaly detection, SciPy HiGHS MILP optimizer, 5-agent orchestrator, and grounded Gemini Flash synthesis with deterministic fallback.
- **State & Persistence:** SQLAlchemy 2 + Alembic (`Pool` for PostgreSQL, `PRAGMA foreign_keys=ON` for SQLite) and optional Redis 7 (`SETEX` TTL cache + atomic Lua sliding-window rate limiter) with thread-safe in-memory fallback.

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
