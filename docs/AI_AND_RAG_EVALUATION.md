# MediStock AI — AI & RAG Evaluation

## Five-Agent Central Orchestrator (`backend/app/services/agents.py`)
1. `ForecastAgent`: Summarizes Critical/High stockout risks.
2. `InventoryAgent`: Identifies transferable surplus + `IsolationForest` consumption anomalies.
3. `ExpiryAgent`: Monitors expired/near-expiry batches and wastage value.
4. `RedistributionAgent`: Executes SciPy HiGHS MILP network optimization.
5. `ProcurementAgent`: Generates net purchase orders avoiding double-ordering.

## Resilience & Failure Isolation
- `CentralAIOrchestrator.coordinate()` wraps every agent in isolated exception handling: if an agent fails, `status` becomes `"Degraded"`, the failed agent is recorded in `failed_agents`, and its trace reports `"Failed"` (verified in `test_agent_failure_isolation_request_id_and_db_check_constraint`).

## Deterministic RAG (`POST /api/ai/rag`)
- Combines live SQLAlchemy queries (`decision_ai.py`) with keyword-scored retrieval over `README.md` (`rag_query_docs`), returning grounded facts and source citations without hallucinating inventory figures.
