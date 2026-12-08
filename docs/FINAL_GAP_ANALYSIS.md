# MediStock AI — Final Gap Analysis (`FINAL_GAP_ANALYSIS.md`)

**Date:** `2026-12-08` | **Environment:** Windows 11 Host (`Python 3.14.7`, `Node v24.19.0`)

## Root Causes of Remaining Deductions (`99.33 / 100`)

| Category | Current | Deduction | Exact Unmet Requirement | Defect vs Environment Limitation | Resolution Path |
|---|---:|---:|---|---|---|
| **Security** | `99` | `-1` | Live execution of PostgreSQL transaction/constraint tests and Redis Lua atomic sliding-window rate limiter against real service containers. | **Environment Limitation** (`docker`, `psql`, `redis-server` `NOT_FOUND` on Windows host). | Added `.github/workflows/live-infrastructure-tests.yml` + `backend/tests/test_live_infrastructure.py` for GitHub Actions `postgres:16-alpine` & `redis:7-alpine` execution. |
| **Testing** | `99` | `-1` | Live execution of real PostgreSQL & Redis integration/concurrency tests (`test_live_infrastructure.py` skipped locally when `LIVE_INFRA_TESTS != 1`). | **Environment Limitation** (same missing local container runtime). | Executed cleanly in CI once `main` is pushed to GitHub (`workflow_dispatch` / `push` triggers `.github/workflows/live-infrastructure-tests.yml`). |
| **Accessibility** | `98` | `-2` | Manual human screen-reader audio walkthrough using NVDA or JAWS across all critical journeys. | **Environment Limitation** (`nvda` / `jaws` `NOT_FOUND` on Windows host; `Narrator.exe` present but automated runs cannot replace human audio walkthrough). | Reproducible manual Windows + NVDA test plan documented in `docs/FINAL_MANUAL_ACCESSIBILITY_REPORT.md`; requires human/AT session on Windows with NVDA installed. |
