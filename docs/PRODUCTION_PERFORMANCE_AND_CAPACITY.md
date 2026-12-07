# MediStock AI — Production Performance & Capacity

See [PERFORMANCE_BENCHMARKS.md](PERFORMANCE_BENCHMARKS.md) for measured 8-endpoint p50/p95/p99 latency (`7.10–31.54 ms` p50), cold/warm MILP breakdown (`383.64 ms` cold / `0.03 ms` warm / `1.81 MB` peak), 16-concurrent request pass, and `55.91 kB` (`17.22 kB` gzip) frontend entry bundle. Local `TestClient` benchmarks validate single-node responsiveness and do not claim internet-scale capacity without staging load testing against PostgreSQL + Redis.

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
