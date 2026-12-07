# MediStock AI — Observability, Metrics & Logging Standard

- **Structured JSON Logging (`backend/main.py`):** Enabled when `LOG_FORMAT=json` or `ENVIRONMENT=production` via `_JsonLogFormatter` (`timestamp`, `level`, `logger`, `message`, `request_id`, `method`, `path`, `status_code`, `duration_ms`). Passwords, JWT tokens, and API keys are never logged.
- **Metrics Endpoints:**
  - `GET /api/metrics` (JSON): HTTP request/4xx/5xx/429 counts and cache backend/hits/misses/hit_ratio.
  - `GET /api/metrics/prometheus` (`text/plain`): Prometheus counters (`medistock_http_requests_total`, `medistock_http_4xx_total`, `medistock_http_5xx_total`, `medistock_rate_limited_429_total`, `medistock_cache_hits_total`, `medistock_cache_misses_total`) with bounded labels.
- **Alerting Thresholds (Recommended):** Alert on `5xx > 1%` over 5m, `/api/ready != 200` for >30s, `rate_limited_429` spike, or `cache_backend != redis` in multi-worker production.
- **OpenTelemetry:** `opentelemetry-api` is installed in the backend venv; full OTLP span exporter wiring is deferred to target APM deployment.

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
