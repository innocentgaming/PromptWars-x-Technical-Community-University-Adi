# MediStock AI — Enterprise Architecture Review (`ENTERPRISE_ARCHITECTURE_REVIEW.md`)

**Date:** `2026-12-08` | **Environment:** Python `3.14.7` / FastAPI + React `19` / TypeScript (`strict: true`)

## 1. Current Architecture Assessment
- **Modular Monolith Backend (`backend/`):** Clean layered boundaries (`routers/` → `services/` → `models.py` / `schemas.py`) with zero circular imports and dependency-injected SQLAlchemy sessions (`get_db`) and RBAC (`get_current_user`, `require_roles`).
- **Frontend (`frontend/`):** Strict TypeScript (`"strict": true`, `0` non-test `any`), route-level `React.lazy` + `Suspense` splitting across 13 views, `ErrorBoundary`, shared `downloadCsv()` utility, and centralized `api/client.ts` (`normalizeApiBase()`, `getErrorMessage()`, `60s` timeout).
- **Decision on Microservices:** Microservices are explicitly **not** justified at current scale; modular monolith preserves atomic SQLite/PostgreSQL ACID transactions across inventory, batches, proposals, and audit logs.

## 2. Current & Target Architecture Diagrams

```mermaid
flowchart LR
  UI["React + Vite SPA (13 Lazy Routes)"] -->|"HTTPS + Bearer JWT"| API["FastAPI Modular Monolith"]
  API --> Auth["Auth & RBAC (scrypt + HS256 JWT)"]
  API --> Services["Forecasting (Ridge/EWMA) / HiGHS MILP / 5-Agent AI"]
  API --> Cache["Cache & Sliding-Window Rate Limiter"]
  Cache -->|"Primary"| Redis[("Redis 7")]
  Cache -->|"Fallback"| Mem["In-Memory Store"]
  Services --> DB[("PostgreSQL 16 / SQLite")]
```

```mermaid
flowchart LR
  UI["React SPA + Explicit Error/Retry States"] -->|"HTTPS + Request-ID"| Edge["CORS + Security Headers + Rate Limit"]
  Edge --> API["FastAPI + Alembic Managed Schema"]
  API --> DB[("Managed PostgreSQL + Read Replica")]
  API --> Redis[("Redis Cluster (Distributed Lua Limiter + Cache)")]
  CI["GitHub Actions (ci.yml + live-infrastructure-tests.yml)"] -->|"Verified Deploy"| API
```

## 3. Defects Discovered & Remediated
- Added explicit `loadError` + `Retry` states in `DashboardPage.tsx`, `ReportsPage.tsx`, and `DigitalTwinPage.tsx` (eliminating silent `.catch(() => {})` infinite-loading risk).
- **Remaining Limitations:** Dedicated `redis:7-alpine` & `postgres:16-alpine` live container execution requires GitHub Actions (`docker` absent on local Windows host).
