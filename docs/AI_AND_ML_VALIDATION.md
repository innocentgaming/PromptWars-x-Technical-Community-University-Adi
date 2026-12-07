# MediStock AI — AI & ML Validation Report

For model benchmark metrics, see also [ML_VALIDATION_REPORT.md](ML_VALIDATION_REPORT.md).

## Forecasting & Anomaly Detection
- **Chronological 14-Day Holdout Validation:** Prevents future-data leakage; benchmarks SMA (14d), EWMA (`alpha=0.3`), Ridge Regression, Random Forest, and Gradient Boosting using `MAE`, `RMSE`, and `WAPE` (`test_forecasting.py`, `test_forecast_benchmarks_and_rag`).
- **Uncertainty & Edge Cases:** Exposes 90% intervals (`days_remaining_low`–`days_remaining_high`), EWMA/baseline fallbacks for short histories, zero-stock (`0.0d`, `Critical`), and zero-demand (`999.0d`, `Low`). Predictions are explicitly advisory, not guaranteed.
- **Anomaly Detection:** Pooled `IsolationForest(n_estimators=50, contamination=0.04, random_state=42)` cached for 300s (`anomaly.py`).

## 5-Agent Orchestration, RAG & Guardrails
- **Agent Isolation:** `CentralAIOrchestrator` isolates failures per agent and reports `Degraded` status when an agent fails (`test_agent_failure_isolation_request_id_and_db_check_constraint`).
- **RAG & Prompt-Injection Resistance:** `rag_query_docs` grounds responses in repository documentation; `test_adversarial_sql_injection_and_rag_prompt_injection` and `test_gemini_grounded_synthesis_and_fallback` verify deterministic fallback when `GEMINI_API_KEY` is absent or external LLM fails. AI cannot invent stock or auto-approve transfers.

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
