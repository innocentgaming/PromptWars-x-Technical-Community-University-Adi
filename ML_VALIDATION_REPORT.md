# MediStock AI — ML & AI Validation Report

## Demand Forecasting & Backtesting (`backend/app/services/forecasting.py`)
- **Chronological Evaluation:** 14-day holdout split on 90-day consumption history (`train = [:n-14]`, `test = [n-14:]`), preventing future data leakage.
- **Models Benchmarked:** Simple Moving Average (14d baseline), Exponential Smoothing (EWMA, `alpha=0.3`), Ridge Regression (`alpha=1.0` + trend + cyclical weekday features), Random Forest Regressor (`n_estimators=40`), Gradient Boosting Regressor (`n_estimators=40`).
- **Metrics Computed:** `MAE`, `RMSE`, and `WAPE` (%) per series (`ModelBenchmarkOut`).
- **Uncertainty & Fallbacks:** 90% prediction intervals (`days_remaining_low`–`days_remaining_high` and per-day `lower_bound`–`upper_bound`), EWMA fallback (`3–13d`), baseline fallback (`<3d`), and deterministic handling for zero stock (`0.0d`, `Critical`) and zero demand (`999.0d`, `Low`).

## Anomaly Detection (`backend/app/services/anomaly.py`)
- Pooled `IsolationForest(n_estimators=50, contamination=0.04, random_state=42)` on standardized `[z_score, rolling_diff_z]` features across recent 14-day windows.

## Optimisation & Multi-Agent Safety (`optimizer.py`, `agents.py`, `redistribution.py`)
- **SciPy HiGHS MILP:** Minimizes weighted unmet shortages + transport costs subject to donor safety stock + 14-day buffer, FEFO batch expiry, post-transit shelf life, and cold-chain constraints.
- **Deterministic Guardrails:** All 5 agents (`Forecast`, `Inventory`, `Expiry`, `Redistribution`, `Procurement`) use deterministic math and require human-in-the-loop approval before mutating inventory.
