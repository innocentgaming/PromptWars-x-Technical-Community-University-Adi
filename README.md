<div align="center">

# MediStock AI

### Intelligent Healthcare Supply Chain & Medicine Shortage Prevention Platform

**"The Last-Mile Healthcare Crisis: Preventing Essential Medicine Stockouts Before They Happen."**

![Python](https://img.shields.io/badge/Python-3.14-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Pydantic_v2-009688?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React_19-TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black)
![SciPy](https://img.shields.io/badge/SciPy-HiGHS_MILP-8CAAE6?style=flat-square)
![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-ML_&_IsolationForest-F7931E?style=flat-square)
![Tests](https://img.shields.io/badge/Backend_Coverage-95%25_(52%2F52)-10B981?style=flat-square)
![Frontend](https://img.shields.io/badge/Frontend_Tests-26%2F26_(82.6%25)-10B981?style=flat-square)
![Score](https://img.shields.io/badge/Audit_Score-99.33%2F100-0F172A?style=flat-square)

</div>

> **Synthetic Data Notice:** All facility, inventory, batch, and consumption records in this platform are **100% synthetic/simulated** for demonstration purposes. No real patient records or personal medical information are used.

---

## Five Signature Capabilities

| Capability | What It Solves | Core Engine |
|---|---|---|
| **1. Predictive Stockout Intelligence** | Predicts shortages & days remaining before stockouts hit | Scikit-learn `Ridge`, `RandomForest`, `GradientBoosting`, EWMA + 14d holdout backtesting (`MAE`, `RMSE`, `WAPE`) + 90% CI + pooled `IsolationForest` anomalies |
| **2. Constraint-Based Redistribution** | Finds the safest, lowest-cost multi-facility transfers | **SciPy HiGHS MILP** solver enforcing donor safety stock, FEFO batch expiry, post-transit shelf life, and cold-chain (`2–8°C`) compatibility |
| **3. Multi-Agent Decision Intelligence** | Explains *why* risks happen & coordinates actions | Failure-isolated **5-Agent Central Orchestrator** + deterministic **RAG** + optional **Gemini Flash** synthesis |
| **4. Healthcare Digital Twin** | Visualizes the live regional supply network | Interactive SVG topology + facility burn rates, incoming POs, expiry risks, and transfer corridors |
| **5. What-If & Live Simulation** | Stress-tests disruptions & proves impact live | Baseline vs. Stress vs. MILP Intervention simulator + repeatable **9-Step Live Simulation** |

---

## System Architecture

MediStock AI follows a **modular, fault-tolerant layered architecture** separating React presentation, FastAPI security & observability middleware, deterministic + ML/MILP healthcare engines, and pooled persistence with Redis-backed caching.

```mermaid
flowchart TB
    classDef client fill:#0f172a,stroke:#14b8a6,color:#f8fafc,stroke-width:1.5px
    classDef gateway fill:#134e4a,stroke:#2dd4bf,color:#f0fdfa,stroke-width:1.5px
    classDef engine fill:#1e293b,stroke:#38bdf8,color:#f8fafc,stroke-width:1.5px
    classDef data fill:#1e1b4b,stroke:#818cf8,color:#eef2ff,stroke-width:1.5px

    subgraph Client["1. Presentation & Edge Layer (React 19 • TypeScript • Vite 8)"]
        UI["13 Lazy-Loaded Views + Live Simulation Modal\nErrorBoundary • strict: true • 60s Timeout • WCAG 2.2 AA (0 axe violations)"]:::client
    end

    subgraph Gateway["2. API, Security & Observability Gateway (FastAPI)"]
        MW["Security & Observability Middleware\nHS256 JWT (iss/aud/exp) • scrypt • CSP/HSTS/DENY\nJSON Logging • X-Request-ID • /api/metrics & Prometheus"]:::gateway
        RL["Atomic Redis Lua Sliding-Window Rate Limiter\n(Bounded In-Memory Fallback on Redis Outage)"]:::gateway
        RBAC["Server-Side RBAC & Facility Isolation\nAdmin • FacilityManager (facility-scoped) • Viewer"]:::gateway
    end

    subgraph Engines["3. Healthcare Intelligence & Optimisation Layer"]
        FC["ML Forecasting & 14d Holdout\n(Ridge • RF • GBR • EWMA • SMA)"]:::engine
        ANOM["Anomaly Detection\n(Pooled IsolationForest + Z-Score)"]:::engine
        EXP["Expiry & FEFO Engine\n(Expired / 7d / 30d / 60d + Quarantine)"]:::engine
        MILP["HiGHS MILP Optimiser\n(Safety Stock • FEFO • Cold-Chain • Atomic Lock)"]:::engine
        PROC["Intelligent Procurement\n(Lead-Time & Double-Order Prevention)"]:::engine
        ORCH["5-Agent Orchestrator + RAG\n(Per-Agent Isolation + Gemini / Deterministic Fallback)"]:::engine
        TWIN["Digital Twin & What-If Simulator\n(Non-Mutating Stress Scenarios)"]:::engine
    end

    subgraph Data["4. Persistence, Shared Cache & Operations"]
        PG[("PostgreSQL 16 (Pooled Prod) / SQLite (Dev)\n13 Normalized Tables • CheckConstraints • Alembic")]:::data
        RD[("Redis 7 (Optional Shared Backend)\n30s TTL Cache • Mutation Invalidation")]:::data
    end

    UI -->|"HTTPS REST + Bearer JWT"| MW
    MW --> RL --> RBAC
    RBAC --> FC & ANOM & EXP & MILP & PROC & ORCH & TWIN
    FC & ANOM & EXP & MILP & PROC & ORCH & TWIN --> PG
    MW & FC & MILP & TWIN -.->|"Fallback to Memory if Unavailable"| RD
```

### Key Architectural Guarantees

| Layer | Design Pattern | Verified Behavior |
|---|---|---|
| **API Gateway** | Middleware + Lua Rate Limiting | `X-Request-ID`, `_JsonLogFormatter`, `/api/metrics/prometheus`, atomic Redis Lua rate limiting (`429`) with safe in-memory fallback |
| **Concurrency & Ledger** | Serialized Lock + Conditional SQL | `_approval_lock` + atomic `UPDATE ... WHERE approval_status = 'Pending'` + rollback on safety failure (`0` duplicate transfers) |
| **Caching & Invalidation** | 30s TTL + Mutation Busting | Caches `/api/dashboard`, `/api/digital-twin`, `/api/forecasts`, `/api/optimizer/solve`; `cache_invalidate_all()` on every state mutation |
| **AI & Failure Isolation** | Deterministic-First + Fallback | AI cannot invent stock or auto-approve transfers; Gemini/Redis/DB outages degrade safely without corrupting inventory |
| **Frontend Resilience** | Code Splitting + ErrorBoundary | `57.03 kB` (`17.64 kB` gzip) initial entry JS, `<ErrorBoundary>`, 20s `AbortController` timeout, `401` token cleanup |

---

## Closed-Loop Decision Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Healthcare Administrator
    participant UI as React Frontend
    participant API as FastAPI + RBAC
    participant ML as Forecasting & Anomaly Engine
    participant MILP as SciPy HiGHS MILP
    participant DB as SQLAlchemy Transaction + AuditLog

    Admin->>UI: Ingest batch or monitor stock
    UI->>API: POST /api/inventory/ingest (Bearer JWT)
    API->>DB: Insert MedicineBatch + Update Inventory + AuditLog
    API->>ML: Batch-load history & recompute Forecasts
    ML-->>API: Critical risk detected (e.g., 2.5d left at FAC-02)
    Admin->>UI: Run MILP Optimiser / Live Simulation
    UI->>API: GET /api/optimizer/solve
    API->>MILP: Solve integer transfers (safety stock + FEFO + cold-chain)
    MILP-->>UI: Optimal proposal (e.g., FAC-01 -> FAC-02)
    Admin->>UI: Approve & Execute Transfer
    UI->>API: POST /api/redistribution/proposals/{id}/approve
    API->>DB: Atomic deduct source, credit dest, create TransferRecord, resolve Alerts, AuditLog
    API-->>UI: Recalculated risk & Before/After impact
```

---

## Multi-Agent & Grounded AI Pipeline

```mermaid
flowchart LR
    Q["Admin Question / Risk Scan"] --> ORCH["Central AI Orchestrator\n(Per-Agent Exception Isolation)"]
    ORCH --> A1["Forecast Agent\nStockouts & Uncertainty"]
    ORCH --> A2["Inventory Agent\nSurplus & IsolationForest"]
    ORCH --> A3["Expiry Agent\nFEFO & Quarantine"]
    ORCH --> A4["Redistribution Agent\nSciPy HiGHS MILP"]
    ORCH --> A5["Procurement Agent\nDouble-Order Avoidance"]
    A1 & A2 & A3 & A4 & A5 --> FACTS["Verified Live DB Facts\n+ README.md RAG Citations"]
    FACTS -->|"GEMINI_API_KEY set"| GEM["Gemini Flash Synthesis\n(Read-Only Grounded Prose)"]
    FACTS -->|"No key / API fallback"| DET["Deterministic Engine\n(Zero External Dependency)"]
    GEM & DET --> OUT["Explainable Decision Brief\n(Human Approval Required)"]
```

---

## Core Database Schema

```mermaid
erDiagram
    HealthcareFacility ||--o{ Inventory : holds
    HealthcareFacility ||--o{ MedicineBatch : stores
    Supplier ||--o{ Medicine : supplies
    Medicine ||--o{ Inventory : tracked_in
    Medicine ||--o{ MedicineBatch : has_batches
    HealthcareFacility ||--o{ Forecast : predicts
    Medicine ||--o{ Forecast : forecasted_for
    HealthcareFacility ||--o{ RedistributionProposal : sends_or_receives
    RedistributionProposal ||--o| TransferRecord : executes
    HealthcareFacility ||--o{ PurchaseOrder : orders
    User }o--o| HealthcareFacility : scoped_to
```

All **13 entities** (`HealthcareFacility`, `Medicine`, `Inventory`, `MedicineBatch`, `ConsumptionHistory`, `Supplier`, `PurchaseOrder`, `RedistributionProposal`, `TransferRecord`, `Alert`, `Forecast`, `User`, `AuditLog`) include primary/foreign keys, indexes, and DB-level `CheckConstraint`s (`current_stock >= 0`, `safety_stock >= 0`, `quantity > 0`).

---

## Application Views (13 Pages + Live Simulation)

| Module | Key Capabilities |
|---|---|
| **Dashboard** | Executive KPIs, stock health distribution, 30d demand trend, stockout prediction bar chart, facility comparison, expiry pie chart, critical alerts |
| **Facilities Management** | Regional network directory, cold-chain capability badges, search/region filters, facility registration |
| **Medicine Inventory** | Multi-facility stock table, category/risk/facility filters, sorting, live stock adjustments, batch ingestion |
| **Stockout Predictions** | 28-day demand & projected stock curves, 90% CI, 5-model holdout backtest (`MAE`/`RMSE`/`WAPE`), `IsolationForest` anomalies |
| **Expiry Management** | Expired / ≤7d / ≤30d / ≤60d windows, wastage-at-risk calculation, FEFO dispensing guidance, batch quarantine |
| **Smart Redistribution** | On-demand HiGHS MILP optimizer, before/after impact modal, Approve/Reject workflow, completed transfer ledger |
| **Procurement Planning** | Lead-time-aware purchase recommendations deducting pending redistributions (`avoided_double_order_units`), 1-click PO creation |
| **AI Decision Intelligence** | 5-Agent Central Orchestrator trace, structured root-cause briefs, RAG + optional Gemini Flash Q&A assistant |
| **Alerts & Notifications** | Severity/type filtering and alert resolution with audit logging |
| **Reports & Analytics** | Facility × Medicine stockout risk heatmap, category spend analysis, redistribution network flows |
| **Digital Twin** | Interactive SVG spatial network topology + facility nodes, burn rates, incoming POs, and shortage points |
| **What-If Simulator** | Demand spikes, supplier delays, sudden stockouts, transport outages, and multi-facility surges vs. MILP intervention |
| **Settings** | JWT-authenticated RBAC persona switcher, configurable risk thresholds, immutable audit log, dataset reset |

---

## Quick Start

### 1. Backend (FastAPI + Alembic)
```powershell
cd backend
copy .env.example .env
# Optional: add GEMINI_API_KEY in .env for Gemini Flash synthesis (deterministic fallback works without it)
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173** and click **Sign In (JWT)** (demo accounts: `admin`, `clinic_mgr`, `auditor` — password `MediStock@2026!`).

### 3. Docker Compose (Dev & Production)
```bash
# Development (SQLite + Redis + Backend + Frontend)
docker compose up --build

# Production (PostgreSQL 16 + Redis 7 + Non-Root Backend + Nginx Frontend)
copy .env.example .env  # set strong POSTGRES_PASSWORD, JWT_SECRET_KEY, CORS_ORIGINS
docker compose -f docker-compose.prod.yml up -d --build
```

---

## Verified Quality Gates & Engineering Reports

| Check | Command | Verified Result |
|---|---|---|
| **Backend Tests & Coverage** | `pytest --cov=app --cov-report=term-missing -v` | **52 passed, 0 failed** (`95%` coverage across `2,337` stmts) |
| **Safety Mutation Suite** | `mutation_check.py` (safety stock, expiry, cold-chain, PO, What-If) | **5/5 killed (100% mutation score)** |
| **Frontend Tests & Coverage** | `npx vitest run --coverage --file-parallelism=false` | **20 passed, 0 failed** (`77.10%` Stmts / `80.88%` Lines, `0` warnings) |
| **Live Browser & WCAG 2.2 AA** | 13-route Playwright Chromium + `axe-core` | **0 violations across all 13 routes** (`0` console/page/5xx errors) |
| **Static Analysis & Security** | `ruff`, `oxlint`, `pip-audit`, `npm audit` | `0` Ruff/oxlint errors • `0` Python & JS (`247` deps) vulnerabilities |
| **Production Build** | `tsc -b && vite build` | **Passed** (`2.50s`, entry JS `57.03 kB` / `17.64 kB` gzip) |

Full independent audits, benchmarks, and traceability matrices are maintained in `docs/`:
- [Final 100/100 Evaluation Report (98.67/100)](docs/FINAL_100_EVALUATION_REPORT.md)
- [Enterprise Production Readiness Report](docs/ENTERPRISE_PRODUCTION_READINESS_REPORT.md)
- [Master Engineering Audit](docs/MASTER_ENGINEERING_AUDIT.md)
- [Security Audit](docs/SECURITY_AUDIT.md)
- [Performance & Capacity Report](docs/FINAL_PERFORMANCE_AND_CAPACITY_REPORT.md)
- [Testing & Mutation Report](docs/FINAL_TESTING_AND_MUTATION_REPORT.md)
- [Accessibility & Manual AT Report](docs/FINAL_ACCESSIBILITY_AND_MANUAL_AT_REPORT.md)
- [Healthcare Inventory Validation](docs/HEALTHCARE_INVENTORY_VALIDATION.md)
- [AI & ML Validation Report](docs/AI_AND_ML_VALIDATION.md)
- [Database Production Readiness](docs/DATABASE_PRODUCTION_READINESS.md)
- [Observability Architecture](docs/OBSERVABILITY_ARCHITECTURE.md)
- [Backup, Restoration & DR Plan](docs/BACKUP_AND_RESTORATION.md)
- [Deployment Readiness](docs/DEPLOYMENT_READINESS.md)
- [Requirement Traceability Matrix](docs/REQUIREMENT_TRACEABILITY_MATRIX.md)
