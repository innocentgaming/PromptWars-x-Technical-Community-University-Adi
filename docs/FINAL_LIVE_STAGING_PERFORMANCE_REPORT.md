# MediStock AI — Final Live Staging Performance Report

## Live Staging Infrastructure (`BLOCKED`)
- **Live PostgreSQL + Redis Staging Load Test:** **`BLOCKED`** locally because `docker`, `redis-server`, and `psql` are not installed on this Windows host.

## Local Single-Node Benchmark & Concurrency Results (`PASS`)
- **8-Endpoint Benchmark (`TestClient`, 15 iterations):** `dashboard` `p50=7.63ms`, `digital-twin` `p50=7.11ms`, `forecasts` `p50=7.10ms`, `optimizer` `p50=7.50ms`, `orchestrate` `p50=31.54ms`, `inventory` `p50=13.51ms`, `procurement` `p50=14.83ms`, `redistribution` `p50=15.29ms`.
- **MILP Profile:** Cold `383.64ms` (`1.81 MB` peak traced memory, `Optimal`), warm 30s TTL cache `0.03ms`.
- **Multi-Level Concurrency (`/api/dashboard`):**
  - `1` client: `0/1` errors (`p50=126.85ms`, `7.6 req/s`)
  - `10` clients: `0/10` errors (`p50=89.58ms`, `79.5 req/s`)
  - `16` clients: `0/16` errors (`p50=149.20ms`, `80.0 req/s`)
  - `50` clients: `0/50` errors (`p50=318.94ms`, `82.8 req/s`)
  - `100` clients: `0/100` errors (`p50=351.47ms`, `p95=408.74ms`, `p99=430.21ms`, `84.3 req/s`)
- **Frontend Production Bundle:** `57.03 kB` (`17.64 kB` gzip) initial entry JS (`vite build` `2.50s`).

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
