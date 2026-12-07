# MediStock AI — Final Performance & Capacity Report

See [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md) and [PERFORMANCE_BENCHMARKS.md](PERFORMANCE_BENCHMARKS.md).

## Multi-Level Concurrency Load Test (`load_bench.py`, `/api/dashboard`)
| Concurrency | Errors | p50 | p95 | p99 | Throughput |
|---:|---:|---:|---:|---:|---:|
| 1 | `0/1` | `126.85 ms` | `126.85 ms` | `126.85 ms` | `7.6 req/s` |
| 10 | `0/10` | `89.58 ms` | `101.73 ms` | `104.36 ms` | `79.5 req/s` |
| 16 | `0/16` | `149.20 ms` | `167.23 ms` | `169.40 ms` | `80.0 req/s` |
| 50 | `0/50` | `318.94 ms` | `378.56 ms` | `396.77 ms` | `82.8 req/s` |
| 100 | `0/100` | `351.47 ms` | `408.74 ms` | `430.21 ms` | `84.3 req/s` |
