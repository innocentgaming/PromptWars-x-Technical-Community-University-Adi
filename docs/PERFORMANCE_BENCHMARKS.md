# MediStock AI — Performance Benchmarks

For detailed profiler notes, see also [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md).

## Measured 8-Endpoint Latency & Throughput (`TestClient`, 15 iterations + 16 concurrent)
| Endpoint | p50 | p95 | p99 | Throughput | Status |
|---|---:|---:|---:|---:|---|
| `/api/dashboard` | `7.63 ms` | `10.22 ms` | `64.81 ms` | `86.8 req/s` | PASS |
| `/api/digital-twin` | `7.11 ms` | `8.63 ms` | `64.92 ms` | `91.6 req/s` | PASS |
| `/api/forecasts` | `7.10 ms` | `9.58 ms` | `21.33 ms` | `123.3 req/s` | PASS |
| `/api/optimizer/solve` | `7.50 ms` | `8.99 ms` | `10.14 ms` | `130.9 req/s` | PASS |
| `/api/agents/orchestrate` | `31.54 ms` | `40.84 ms` | `505.36 ms` | `15.7 req/s` | PASS |
| `/api/inventory` | `13.51 ms` | `16.61 ms` | `17.44 ms` | `69.8 req/s` | PASS |
| `/api/procurement/recommendations` | `14.83 ms` | `16.82 ms` | `17.85 ms` | `66.5 req/s` | PASS |
| `/api/redistribution/proposals` | `15.29 ms` | `18.18 ms` | `20.02 ms` | `64.2 req/s` | PASS |
| 16 Concurrent `/api/dashboard` (8 workers) | — | — | — | — | `CONCURRENT_16_OK: True` |

- **MILP Profiler:** Cold HiGHS MILP solve `383.64 ms` (`1.81 MB` peak traced memory, `Optimal`, `1,051` units); warm 30s TTL cache hit `0.03 ms`.
- **Frontend Production Bundle (`vite build` `2.47s`):** Initial entry JS `55.91 kB` (`17.22 kB` gzip).
