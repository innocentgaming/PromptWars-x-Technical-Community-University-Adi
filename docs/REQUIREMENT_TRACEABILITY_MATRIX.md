# MediStock AI — Requirement Traceability Matrix

For the full 60-domain summary and detailed matrix, see also [MASTER_REQUIREMENT_TRACEABILITY_MATRIX.md](MASTER_REQUIREMENT_TRACEABILITY_MATRIX.md).

| Phase / Domain | Requirement | Verification Evidence | Status |
|---|---|---|---|
| Phase 2 (Accessibility) | WCAG 2.2 AA across all 13 routes, keyboard nav, focus trap, Escape, contrast | Playwright + `axe-core` (`0` violations across all 13 routes), `App.test.tsx`, `Pages.test.tsx` | PASS (Manual NVDA/JAWS audio walkthrough pending) |
| Phase 3 (Security) | JWT, scrypt, RBAC, facility isolation, concurrency lock, `pip-audit`, `npm audit` | `test_security.py` (6/6), `test_deterministic_and_adversarial.py`, `pip-audit` (0), `npm audit` (0) | PASS |
| Phase 4 (Performance) | 30s TTL cache, Redis sharing, mutation invalidation, p50/p95/p99, bundle split | `test_cache_and_infrastructure.py` (5/5), latency benchmark (`dashboard` `14.08ms` p50), `55.81 kB` entry JS | PASS |
| Phase 5 (Testing) | Backend + Frontend + E2E + property/mutation tests | `49/49` pytest (`95%` cov), `19/19` vitest (`80.79%` lines), 13-route Playwright E2E, `mutation_check.py` | PASS |
| Phase 6 (Code Quality) | `ruff`, `oxlint`, `tsc -b`, `datetime.utcnow()` removal, warning investigation | `0` Ruff errors, `0` oxlint errors/warnings, `1` external `starlette==1.10.0` test notice | PASS |
| Phase 7 & 8 (Healthcare & ML) | FEFO, safety stock, cold-chain, Ridge/EWMA backtesting, RAG, Gemini fallback | `test_forecasting.py`, `test_expiry_and_redistribution.py`, `test_healthcare_properties_and_reliability.py` | PASS |
| Phase 9 (Deployment & DR) | Clean-DB Alembic `upgrade/downgrade`, `/api/health`, `/api/ready`, DB/Redis fallback, Docker/PG | `alembic` roundtrip, live `uvicorn` + `vite`, `test_disaster_recovery.py`, [RELIABILITY_REPORT.md](RELIABILITY_REPORT.md) | PASS (Docker/Redis/PostgreSQL containers `BLOCKED` on host) |
