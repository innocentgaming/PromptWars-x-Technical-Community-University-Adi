# MediStock AI — AI Reliability Report

## Deterministic Grounding & Guardrails
- Critical calculations (stockout dates, safety stock, FEFO batch selection, MILP transfers, procurement net quantities) are 100% deterministic in Python/SciPy/Scikit-learn.
- `synthesize_grounded_answer` (`backend/app/services/llm.py`) optionally uses `gemini-flash-latest` to summarize verified facts and gracefully falls back to the deterministic engine on timeout/error (`test_gemini_grounded_synthesis_and_fallback`).

## Multi-Agent Resilience (`CentralAIOrchestrator`)
- Wraps all 5 specialized agents (`Forecast`, `Inventory`, `Expiry`, `Redistribution`, `Procurement`) in isolated exception handlers; any single agent failure sets `status: "Degraded"` and records `failed_agents` (`test_agent_failure_isolation_request_id_and_db_check_constraint`).
