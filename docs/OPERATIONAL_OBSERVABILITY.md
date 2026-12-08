# MediStock AI 2.0 — Operational Observability (`OPERATIONAL_OBSERVABILITY.md`)

- **Implemented & Tested:** `/api/health` (liveness), `/api/ready` (DB readiness + outage handling in `test_readiness_check_handles_db_outage_and_recovery`), `/api/metrics` (secret-free runtime metrics in `test_runtime_metrics_endpoint_exposes_no_secrets`), request correlation IDs (`test_agent_failure_isolation_request_id_and_db_check_constraint`), and configurable text/JSON logging (`LOG_FORMAT`).
- **Live Verified:** Render `medistock-api-sb2p.onrender.com` `/api/health` (`200`) and `/api/ready` (`200`).
- **Planned:** External APM/Prometheus/Grafana scraping backend when deployed to Kubernetes or dedicated cloud monitoring.
