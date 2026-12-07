# MediStock AI — Performance Report

## Measured Backend Latency (`TestClient`, 15 iterations/endpoint + 16 concurrent requests)

| Endpoint | p50 | p95 | p99 | Throughput | Initial Audit |
|---|---:|---:|---:|---:|---:|
| `/api/dashboard` | `7.63 ms` | `10.22 ms` | `64.81 ms` | `86.8 req/s` | `100.28 ms` |
| `/api/digital-twin` | `7.11 ms` | `8.63 ms` | `64.92 ms` | `91.6 req/s` | `26.70 ms` |
| `/api/forecasts` | `7.10 ms` | `9.58 ms` | `21.33 ms` | `123.3 req/s` | `13.59 ms` |
| `/api/optimizer/solve` | `7.50 ms` | `8.99 ms` | `10.14 ms` | `130.9 req/s` | `214.12 ms` |
| `/api/agents/orchestrate` | `31.54 ms` | `40.84 ms` | `505.36 ms` | `15.7 req/s` | `17,134.37 ms` |
| `/api/inventory` | `13.51 ms` | `16.61 ms` | `17.44 ms` | `69.8 req/s` | `14.57 ms` |
| `/api/procurement/recommendations` | `14.83 ms` | `16.82 ms` | `17.85 ms` | `66.5 req/s` | — |
| `/api/redistribution/proposals` | `15.29 ms` | `18.18 ms` | `20.02 ms` | `64.2 req/s` | — |
| 16 Concurrent `/api/dashboard` (8 workers) | — | — | — | — | `CONCURRENT_16_OK: True` |

## MILP Profiler Breakdown (`solve_network_redistribution_lp`)
- **Cold HiGHS MILP Solve (15 medicines, full constraint matrix):** `383.64 ms`, peak traced memory `1.81 MB`, `Optimal` (`1,051` units redistributed).
- **Warm Cache Hit (30s TTL):** `0.03 ms`.
- **Root Cause of Cold `p99` vs Warm `p50`:** Iteration 1 initializes and solves the SciPy HiGHS MILP across all 15 medicines (`383.64 ms`), while warm requests within the 30s TTL window hit the cache (`0.03–7.50 ms`).

## Caching & Invalidation Architecture
- **30s TTL Cache (`backend/app/services/cache.py`, Redis-capable with memory fallback):** Caches `/api/dashboard` (`dashboard:{facility_id or 'all'}`), `/api/optimizer/solve` (`optimizer:default`), `/api/digital-twin` (`digital_twin:default`), and `/api/forecasts` (`forecasts:{facility_id}:{risk_level}:{search}`).
- **Why Cold `p99` Exceeds Warm `p50`:** On `/api/optimizer/solve` (`p50=14.16ms`, `p99=291.39ms`) and `/api/agents/orchestrate` (`p50=29.86ms`, `p99=659.65ms`), iteration 1 executes the cold SciPy HiGHS MILP solve across all 15 medicines before populating the 30s TTL cache (`p95=16.34ms` / `43.72ms` on warm requests).
- **Mutation Invalidation:** `cache_invalidate_all()` is triggered on `refresh_all_forecasts`, `generate_redistribution_proposals`, `_approve_proposal_impl`, `reject_proposal`, `create_facility`, and `reset_simulation_state` commits.

## Frontend Bundle (`vite build`)
- **Initial Entry JS:** `55.91 kB` (`17.22 kB` gzip) — down from `999.94 kB` (`289.62 kB` gzip), a **94.4% reduction**.
- **Per-Page Lazy Chunks:** `2.76 kB` (`AlertsPage`) to `11.25 kB` (`DashboardPage`), `LiveSimulationModal` `10.25 kB`.
- **Vendor Chunks:** `vendor-icons` `24.10 kB`, `vendor-motion` `147.04 kB`, `vendor-react` `210.02 kB`, `vendor-recharts` `478.15 kB`.

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
