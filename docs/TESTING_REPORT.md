# MediStock AI — Testing Report

## Summary
- **Backend (`pytest --cov=app --cov-report=term-missing -v`):** **48 passed, 0 failed, 0 skipped** (`142.27s`, `1` external `StarletteDeprecationWarning` from `fastapi.testclient` / `starlette==1.10.0`; `0` SQLAlchemy `datetime.utcnow()` warnings). Includes parameterized property/invariant tests (`test_healthcare_properties_and_reliability.py`).
- **Measured Backend Coverage:** **95% total** (`2,318` statements, `115` missed).
  - `models.py`, `schemas.py`, `config.py`, `audit.py`, `facilities.py`, `advanced.py`: `100%`
  - `digital_twin.py`: `99%` | `forecasting.py`: `99%` | `agents.py`: `99%` | `dashboard.py`: `98%` | `ai.py`: `98%` | `procurement.py`: `98%` | `expiry.py`: `97%` | `optimizer.py`: `96%` | `forecasts.py`: `95%` | `inventory.py`: `92%` | `auth.py`: `92%` | `rate_limit.py`: `87%` | `cache.py`: `82%`
- **Frontend (`npx vitest run --coverage --file-parallelism=false`):** **19 passed, 0 failed, 0 skipped** (`22.63s`, `0` stderr warnings).
- **Measured Frontend Coverage:** **77.01% Statements / 80.79% Lines / 69.84% Functions** (`src/pages` at `82.23%` Lines / `81.00%` Stmts).
- **Live Browser E2E (`playwright_verify.mjs`):** Verified live `uvicorn` + `vite` startup, `/api/health` (`200`), `/api/ready` (`200`), JWT login flow, keyboard navigation, modals, responsive desktop/200%-zoom/mobile layouts, and `0` `axe-core` WCAG 2.2 AA violations across all 13 routes.
- **Static Analysis & Build:** `ruff check` (`0` errors), `oxlint` (`0` errors, `0` warnings), `tsc -b && vite build` (`✓ built in 2.42s`).
