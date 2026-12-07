# MediStock AI — Final Testing & Mutation Report

See [TESTING_AND_COVERAGE.md](TESTING_AND_COVERAGE.md) for full module coverage.
- **Backend (`pytest --cov=app`):** **`52 passed, 0 failed, 0 skipped`** (`154.74s`, `95%` coverage, `2,337` statements, `1` external `StarletteDeprecationWarning`).
- **Frontend (`vitest --coverage`):** **`20 passed, 0 failed, 0 skipped`** (`22.54s`, `80.88%` line coverage, `0` warnings).
- **Live Playwright E2E:** All 13 routes + modals + responsive viewports passed with `0` `axe-core` violations and `0` console/page/5xx errors.
- **5-Mutant Healthcare Safety Suite (`mutation_check.py`):** **`5/5 killed, 0 survived, 0 equivalent` (`100%` mutation score)** — `M1_safety_stock_guard`, `M2_expired_batch_guard`, `M3_cold_chain_guard`, `M4_double_order_guard`, and `M5_what_if_non_mutation_copy` all killed by dedicated regression tests (`test_healthcare_properties_and_reliability.py`).
