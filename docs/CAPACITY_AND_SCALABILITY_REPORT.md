# MediStock AI 2.0 — Capacity & Scalability Report (`CAPACITY_AND_SCALABILITY_REPORT.md`)

- **Measured Baseline (`task-1883`, Windows 11, Python 3.14.7, TestClient):**
  - `/api/dashboard` `p50=21.78ms`, `p95=32.74ms`
  - `/api/inventory` `p50=24.36ms`, `p95=31.28ms`
  - `/api/forecasts` `p50=19.65ms`, `p95=21.99ms`
  - `/api/optimizer/solve` `p50=16.63ms`, `p95=26.42ms`
  - `/api/digital-twin` `p50=21.95ms`, `p95=28.33ms`
  - `/api/procurement/recommendations` `p50=32.66ms`, `p95=45.73ms`
  - `/api/redistribution/proposals` `p50=28.77ms`, `p95=34.70ms`
  - `/api/agents/orchestrate` `p50=52.59ms`, `p95=73.53ms`
  - HiGHS MILP: `Optimal`, `0.03ms` warm cached.
- **Known Limits:** Render free-tier web service spins down after inactivity (~30–60s cold start); SQLite single-writer lock limits horizontal concurrency vs PostgreSQL (`postgresql+psycopg` configured for production).
