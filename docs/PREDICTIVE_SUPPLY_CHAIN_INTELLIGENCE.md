# MediStock AI 2.0 — Predictive Supply-Chain Intelligence (`PREDICTIVE_SUPPLY_CHAIN_INTELLIGENCE.md`)

- **Implemented & Tested:** Ridge regression (`scikit_learn_ridge_timeseries`), EWMA fallback (`exponential_smoothing_fallback`), deterministic zero-stock/zero-demand/missing-history fallbacks, 14-day chronological holdout benchmarks (`MAE`, `RMSE`, `WAPE`), configurable risk thresholds (`Critical`, `High`, `Medium`, `Low`), and Z-score demand anomaly detection (`tests/test_forecasting.py` `5/5`, `test_forecast_benchmarks_and_rag`).
- **Simulated:** Synthetic multi-day historical consumption observations.
- **Planned:** Automated seasonality decomposition for >90-day live hospital feeds.
