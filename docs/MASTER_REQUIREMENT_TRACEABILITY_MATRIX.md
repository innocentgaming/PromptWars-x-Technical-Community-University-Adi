# MediStock AI — Master Requirement Traceability Matrix

For the full per-requirement verification table across all domains, see also [RELIABILITY_REQUIREMENTS_MATRIX.md](RELIABILITY_REQUIREMENTS_MATRIX.md).

## 60-Domain Engineering Coverage Summary

| Domain Range | Engineering Area | Verification Method | Evidence | Status |
|---|---|---|---|---|
| 01–05 | Architecture, Code Quality, Type Safety, Dependencies, Config | `ruff`, `oxlint`, `tsc -b`, `config.py` | 0 Ruff errors, 0 oxlint warnings/errors, 0 TS errors | PASS |
| 06–10 | Authentication, Authorisation, API Security, Secrets, Privacy | `test_security.py` (6 tests), `.gitignore` | HS256 JWT (`iss`/`aud`/`exp`), `scrypt`, RBAC, `429` rate limit | PASS |
| 11–14 | Database Architecture, Migrations, Transactions, Concurrency | `alembic`, `test_disaster_recovery.py`, `test_deterministic_and_adversarial.py` | `CheckConstraint`s, `upgrade/downgrade`, 4-thread race test | PASS |
| 15–18 | Inventory, Batch Management, FEFO, Expiry Intelligence | `test_expiry_and_redistribution.py`, `test_deterministic_and_adversarial.py` | Deterministic math, FEFO batch selection, quarantine | PASS |
| 19–25 | Data Quality, Forecasting, Uncertainty, Stockout, Anomalies, Validation | `test_forecasting.py`, `test_advanced_roadmap.py` | Chronological 14d holdout (`MAE`/`RMSE`/`WAPE`), 90% CI, `IsolationForest` | PASS |
| 26–31 | Redistribution MILP, Donor Safety, Prioritisation, Cold Chain, Procurement, Cost | `test_advanced_roadmap.py`, `test_procurement_and_api.py` | HiGHS MILP, safety-stock block, double-order avoidance | PASS |
| 32–38 | AI Decision Engine, Explainability, 5-Agent Orchestrator, RAG, Hallucination Resistance | `test_advanced_roadmap.py`, `test_deterministic_and_adversarial.py` | Agent failure isolation, prompt-injection safety, Gemini fallback | PASS |
| 39–41 | Digital Twin, What-If Simulator, 9-Step Live Simulation | `test_advanced_roadmap.py`, `test_procurement_and_api.py` | State isolation, repeatable reset, before/after comparison | PASS |
| 42–50 | Frontend Architecture, Functionality, Responsive, UX, Semantics, Keyboard, SR, WCAG, Motion | `App.test.tsx`, `Pages.test.tsx`, `axe-core` | 0 `axe` violations, WCAG `Modal`, `MotionConfig`, `<caption>`s | PASS (Manual SR pending) |
| 51–60 | Performance, DB, Bundle, Scalability, Caching, Observability, Fault Tolerance, DevOps, DR, Docs | Benchmarks, `test_disaster_recovery.py`, `docs/*` | `p50=251.84ms` orchestration, `55.39 kB` entry JS, SQLite backup/restore | PASS (Docker daemon unrun) |
