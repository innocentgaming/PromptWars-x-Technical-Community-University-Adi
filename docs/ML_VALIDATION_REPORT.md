# MediStock AI — ML Validation Report

## Demand Forecasting & Chronological Backtesting (`backend/app/services/forecasting.py`)
- **No Data Leakage:** Strict chronological 14-day holdout split (`train = [:n-14]`, `test = [n-14:]`) on 90-day consumption history.
- **Models Benchmarked:** Simple Moving Average (14d), Exponential Smoothing (EWMA, `alpha=0.3`), Ridge Regression (`alpha=1.0` + trend + cyclical weekday features), Random Forest Regressor (`n_estimators=40`), Gradient Boosting Regressor (`n_estimators=40`).
- **Metrics:** `MAE`, `RMSE`, and `WAPE` (%) computed per series.
- **Uncertainty & Edge Cases:** 90% prediction intervals (`days_remaining_low`–`days_remaining_high`), EWMA (`3–13d`) & baseline (`<3d`) fallbacks, zero-stock (`0.0d`, `Critical`), zero-demand (`999.0d`, `Low`).

## Anomaly Detection (`backend/app/services/anomaly.py`)
- Single pooled `IsolationForest(n_estimators=50, contamination=0.04, random_state=42)` on standardized `[z_score, rolling_diff_z]` features with 300s TTL cache.

## MILP Optimisation (`backend/app/services/optimizer.py`)
- **Solver:** SciPy HiGHS MILP (`scipy.optimize.milp`).
- **Objective:** Minimize weighted unmet shortages + transport cost (with FEFO urgency bonus).
- **Constraints:** Donor safety stock + 14-day buffer, recipient demand cap, FEFO batch expiry, post-transit shelf life, and cold-chain compatibility.
