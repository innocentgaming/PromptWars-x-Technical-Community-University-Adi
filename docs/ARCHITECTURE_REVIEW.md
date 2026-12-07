# MediStock AI — Architecture Review

## Backend Architecture (`backend/`)
- **Entry & Middleware (`main.py`):** Structured logging, `X-Request-ID`, `X-Process-Time-Ms`, bounded sliding-window rate limiter, security headers (CSP, HSTS, X-Frame-Options, nosniff), explicit CORS allowlist, `/api/health`, `/api/ready`.
- **Domain Services (`app/services/`):** `forecasting.py`, `anomaly.py`, `expiry.py`, `redistribution.py`, `optimizer.py`, `procurement.py`, `decision_ai.py`, `agents.py`, `digital_twin.py`, `simulation.py`, `audit.py`.
- **API Routers (`app/routers/`):** `auth.py`, `dashboard.py`, `facilities.py`, `inventory.py`, `forecasts.py`, `expiry.py`, `redistribution.py`, `procurement.py`, `ai.py`, `advanced.py`, `alerts_reports_settings.py`.

## Frontend Architecture (`frontend/src/`)
- **Code-Split Shell (`App.tsx`):** `React.lazy` + `Suspense` across 13 views + `LiveSimulationModal`, wrapped in `<MotionConfig reducedMotion="user">`.
- **Typed API Client (`api/client.ts` & `types/index.ts`):** Bearer JWT authentication + typed contracts for Dashboard, Digital Twin, What-If, Orchestrator, Forecasts, Expiry, Redistribution, and Procurement.
- **Static Analysis:** `ruff check` (`0` errors after `pyproject.toml`), `oxlint` (`0` errors, `11` non-blocking hook warnings), `tsc -b` (`0` errors).
