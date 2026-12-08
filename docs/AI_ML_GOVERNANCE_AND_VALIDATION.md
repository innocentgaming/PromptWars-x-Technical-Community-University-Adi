# MediStock AI — AI & ML Governance & Validation (`AI_ML_GOVERNANCE_AND_VALIDATION.md`)

**Date:** `2026-12-08` | **Scope:** Simulated Healthcare Demand & Supply Data

## 1. Forecasting Reliability & Holdout Benchmarks (`tests/test_forecasting.py`)
- **Primary Model:** `scikit_learn_ridge_timeseries` when sufficient historical observations exist (`test_ridge_timeseries_forecast_with_sufficient_history`).
- **Fallbacks:** `exponential_smoothing_fallback` (EWMA) for limited history (`test_ewma_fallback_with_limited_history`) and deterministic baseline fallback when history is missing, inventory is zero, or consumption is zero (`5/5` tests passed).
- **Holdout Evaluation:** Chronological 14-day holdout benchmark computing `MAE`, `RMSE`, and `WAPE` (`test_forecast_benchmarks_and_rag`).

## 2. Agent & LLM Governance
- **5-Agent Orchestration (`backend/app/services/agents.py`):** Per-agent failure isolation with request ID tracking (`test_agent_failure_isolation_request_id_and_db_check_constraint`).
- **Grounded RAG & Gemini Fallback (`backend/app/services/llm.py`, `decision_ai.py`):** Grounded on live DB facts with deterministic fallback when external LLM keys/providers are unavailable (`test_gemini_grounded_synthesis_and_fallback`) and prompt-injection resistance (`test_adversarial_sql_injection_and_rag_prompt_injection`).
- **Human Oversight:** AI outputs are advisory only; deterministic safety checks and human approval govern all stock movements.
