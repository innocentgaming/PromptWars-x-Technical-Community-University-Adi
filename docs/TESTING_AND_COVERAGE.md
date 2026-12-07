# MediStock AI — Testing & Coverage Report

For per-module line breakdown, see also [TESTING_REPORT.md](TESTING_REPORT.md).

## Suite Execution Results
- **Backend (`pytest --cov=app --cov-report=term-missing -v`):** **`49 passed, 0 failed, 0 skipped`** (`240.25s`, `1` external `StarletteDeprecationWarning` from `starlette==1.10.0` `testclient.py`), **`95%` statement coverage** (`2,334` statements, `114` missed; `dashboard.py`, `models.py`, `schemas.py`, `config.py`, `audit.py`, `facilities.py`, `advanced.py` at `100%`).
- **Frontend (`npx vitest run --coverage --file-parallelism=false`):** **`19 passed, 0 failed, 0 skipped`** (`26.23s`, `0` stderr warnings), **`80.79%` line coverage** (`77.01%` statements, `64.03%` branches, `69.84%` functions).
- **Live Browser E2E (Playwright Chromium + `axe-core`):** **`0` WCAG 2.2 AA violations across all 13 routes**, `0` console/page/5xx errors.
- **Critical Safety Mutation Check (`mutation_check.py`):**
  - `M1_safety_stock_guard` (`src_inv.current_stock - proposal.quantity < src_inv.safety_stock`): **KILLED** (`rc=1`).
  - `M2_expired_batch_guard` (`src_batch.is_quarantined or src_batch.expiry_date <= ref_date`): **KILLED** (`rc=1`).
  - `M3_double_approval_guard`: Python pre-check survived only because the second-layer atomic SQL conditional update (`RedistributionProposal.approval_status == "Pending"`) still blocked the double approval — confirming defense-in-depth.
- **Live Container Tests (`BLOCKED`):** Live external Redis & PostgreSQL container tests are `BLOCKED` (`docker`, `redis-server`, `psql` not installed on host).

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
