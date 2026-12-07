# MediStock AI — Performance Report

## Measured Backend Benchmarks (`TestClient`, 15 iterations/endpoint + 16 concurrent requests)

| Endpoint | p50 | p95 | p99 | Notes |
|---|---:|---:|---:|---|
| `/api/dashboard` | `114.93 ms` | `182.03 ms` | `233.20 ms` | Aggregated KPIs + 30d trends |
| `/api/inventory` | `34.41 ms` | `44.55 ms` | `59.33 ms` | Filtered multi-facility stock |
| `/api/forecasts` | `40.49 ms` | `48.29 ms` | `52.90 ms` | Persisted ML forecasts |
| `/api/optimizer/solve` | `485.93 ms` | `658.07 ms` | `749.34 ms` | SciPy HiGHS MILP across 15 medicines |
| `/api/agents/orchestrate` | `251.84 ms` | `699.82 ms` | `1,285.30 ms` | Down from `17,134.37 ms` (**68× faster p50**) |
| `/api/digital-twin` | `33.65 ms` | `44.63 ms` | `45.00 ms` | 5 nodes + transfer corridors |
| 16 Concurrent `/api/dashboard` (8 workers) | — | — | — | `CONCURRENT_16_OK: True` (16/16 `200 OK`) |

## Key Optimisations Implemented
1. **Pooled `IsolationForest` + TTL Cache (`backend/app/services/anomaly.py`):** Replaced 70+ per-series model fits with a single pooled `IsolationForest(n_estimators=50)` and 300s TTL cache + invalidation.
2. **N+1 Query Elimination (`backend/app/services/forecasting.py`):** Batch-loaded `ConsumptionHistory` and `Forecast` records in single queries inside `refresh_all_forecasts`.
3. **Frontend Code Splitting (`frontend/src/App.tsx`, `frontend/vite.config.ts`):** `React.lazy` + `Suspense` + `manualChunks` reduced main entry JS from `999.94 kB` (`289.62 kB` gzip) to `55.39 kB` (`17.10 kB` gzip) with `2.74–10.25 kB` per-page chunks.

## Remaining Bottlenecks
- `vendor-recharts` chunk is `478.15 kB` (`133.08 kB` gzip), loaded when chart pages render.
- In-memory anomaly cache is single-process.
