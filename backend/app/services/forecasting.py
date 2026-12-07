import math
from datetime import date, timedelta

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import ConsumptionHistory, Forecast, HealthcareFacility, Inventory, Medicine, Supplier
from app.services.cache import cache_invalidate_all


def _build_features(dates: pd.Series, start_t: int = 0) -> np.ndarray:
    t = np.arange(start_t, start_t + len(dates), dtype=float)
    dow = pd.to_datetime(dates).dt.day_of_week.to_numpy(dtype=float)
    return np.column_stack([
        t,
        np.sin(2 * np.pi * dow / 7.0),
        np.cos(2 * np.pi * dow / 7.0),
    ])


def benchmark_models(df: pd.DataFrame) -> tuple[list[dict], str]:
    """
    Phase 06: Backtest Ridge, Random Forest, Gradient Boosting, EWMA, and Moving Average
    on the last 14 days of history to compare against simple baselines.
    """
    if len(df) < 28:
        return [], "scikit_learn_ridge_timeseries"

    split = len(df) - 14
    train_df = df.iloc[:split]
    test_df = df.iloc[split:]

    X_train = _build_features(train_df["date"], 0)
    y_train = train_df["qty"].to_numpy(dtype=float)
    X_test = _build_features(test_df["date"], split)
    y_test = test_df["qty"].to_numpy(dtype=float)

    candidates: dict[str, np.ndarray] = {}

    # Baseline 1: Simple Moving Average (14d)
    sma_val = float(train_df["qty"].tail(14).mean())
    candidates["Simple Moving Average"] = np.full_like(y_test, sma_val)

    # Baseline 2: Exponential Smoothing (EWMA)
    ewma_val = float(train_df["qty"].ewm(alpha=0.3, adjust=False).mean().iloc[-1])
    candidates["Exponential Smoothing (EWMA)"] = np.full_like(y_test, ewma_val)

    # ML 1: Ridge Regression
    ridge = Ridge(alpha=1.0).fit(X_train, y_train)
    candidates["Ridge Regression"] = np.clip(ridge.predict(X_test), 0.0, None)

    # ML 2: Random Forest
    rf = RandomForestRegressor(n_estimators=40, max_depth=5, random_state=42).fit(X_train, y_train)
    candidates["Random Forest"] = np.clip(rf.predict(X_test), 0.0, None)

    # ML 3: Gradient Boosting
    gbr = GradientBoostingRegressor(n_estimators=40, max_depth=3, random_state=42).fit(X_train, y_train)
    candidates["Gradient Boosting"] = np.clip(gbr.predict(X_test), 0.0, None)

    benchmarks = []
    denom = float(np.sum(np.abs(y_test)))
    for name, pred in candidates.items():
        mae = float(np.mean(np.abs(y_test - pred)))
        rmse = float(np.sqrt(np.mean((y_test - pred) ** 2)))
        wape = float(np.sum(np.abs(y_test - pred)) / denom * 100.0) if denom > 1e-6 else 0.0
        benchmarks.append({
            "model": name,
            "mae": round(mae, 3),
            "rmse": round(rmse, 3),
            "wape": round(wape, 1),
        })
    benchmarks.sort(key=lambda b: b["mae"])
    best_name = benchmarks[0]["model"]
    return benchmarks, best_name


def compute_forecast_for_item(
    *,
    facility: HealthcareFacility,
    medicine: Medicine,
    supplier: Supplier,
    inventory: Inventory,
    history_rows: list[ConsumptionHistory],
    today: date | None = None,
    include_benchmarks: bool = False,
) -> dict:
    """
    Compute stockout forecast using Scikit-learn time-series models when >= 14 days of history exist,
    with transparent EWMA / baseline fallbacks, uncertainty intervals, and optional model backtesting.
    Risk score is a deterministic heuristic index (0-100), not a calibrated probability.
    """
    settings = get_settings()
    ref_date = today or date.today()

    series_points: list[dict] = []
    if history_rows:
        df = pd.DataFrame(
            [{"date": r.date, "qty": float(r.quantity_consumed)} for r in history_rows]
        ).sort_values("date")
        df = df.groupby("date", as_index=False)["qty"].sum()
    else:
        df = pd.DataFrame(columns=["date", "qty"])

    n_days = len(df)
    benchmarks: list[dict] = []
    best_benchmark_model = None
    residual_std = 0.0

    if n_days >= 14:
        if include_benchmarks and n_days >= 28:
            benchmarks, best_benchmark_model = benchmark_models(df)

        X = _build_features(df["date"], 0)
        y = df["qty"].to_numpy(dtype=float)

        model = Ridge(alpha=1.0)
        model.fit(X, y)
        in_sample_preds = np.clip(model.predict(X), 0.0, None)
        residual_std = float(np.std(y - in_sample_preds))

        future_dates = [ref_date + timedelta(days=i + 1) for i in range(14)]
        X_future = _build_features(pd.Series(future_dates), n_days)
        preds = np.clip(model.predict(X_future), 0.0, None)

        ewma_recent = float(df["qty"].ewm(alpha=0.3, adjust=False).mean().iloc[-1])
        avg_daily_demand = round(max(0.0, 0.65 * float(np.mean(preds)) + 0.35 * ewma_recent), 2)
        model_used = "scikit_learn_ridge_timeseries"

        recent_df = df.tail(14)
        for _, row in recent_df.iterrows():
            series_points.append({
                "date": row["date"].isoformat(),
                "actual": round(float(row["qty"]), 2),
                "predicted": None,
                "lower_bound": None,
                "upper_bound": None,
                "projected_stock": None,
            })
        running_stock = float(inventory.current_stock)
        margin = 1.64 * residual_std  # ~90% interval
        for idx, d in enumerate(future_dates):
            pred_val = round(float(preds[idx]), 2)
            running_stock = max(0.0, running_stock - pred_val)
            series_points.append({
                "date": d.isoformat(),
                "actual": None,
                "predicted": pred_val,
                "lower_bound": round(max(0.0, pred_val - margin), 2),
                "upper_bound": round(pred_val + margin, 2),
                "projected_stock": round(running_stock, 1),
            })
    elif n_days >= 3:
        ewma = float(df["qty"].ewm(alpha=0.35, adjust=False).mean().iloc[-1])
        avg_daily_demand = round(max(0.0, ewma), 2)
        residual_std = float(df["qty"].std() or 0.0)
        model_used = "exponential_smoothing_fallback"

        for _, row in df.iterrows():
            series_points.append({
                "date": row["date"].isoformat(),
                "actual": round(float(row["qty"]), 2),
                "predicted": None,
                "lower_bound": None,
                "upper_bound": None,
                "projected_stock": None,
            })
        running_stock = float(inventory.current_stock)
        for i in range(1, 15):
            d = ref_date + timedelta(days=i)
            running_stock = max(0.0, running_stock - avg_daily_demand)
            series_points.append({
                "date": d.isoformat(),
                "actual": None,
                "predicted": avg_daily_demand,
                "lower_bound": round(max(0.0, avg_daily_demand - residual_std), 2),
                "upper_bound": round(avg_daily_demand + residual_std, 2),
                "projected_stock": round(running_stock, 1),
            })
    else:
        avg_daily_demand = round(max(0.0, float(inventory.avg_daily_consumption)), 2)
        model_used = "baseline_average_fallback"
        running_stock = float(inventory.current_stock)
        for i in range(1, 15):
            d = ref_date + timedelta(days=i)
            running_stock = max(0.0, running_stock - avg_daily_demand)
            series_points.append({
                "date": d.isoformat(),
                "actual": None,
                "predicted": avg_daily_demand,
                "lower_bound": avg_daily_demand,
                "upper_bound": avg_daily_demand,
                "projected_stock": round(running_stock, 1),
            })

    current_stock = int(inventory.current_stock)
    safety_stock = int(inventory.safety_stock)
    lead_time = int(supplier.lead_time_days)
    incoming = int(inventory.incoming_order_qty)

    if current_stock <= 0:
        predicted_days_remaining = 0.0
        days_remaining_low = 0.0
        days_remaining_high = 0.0
        estimated_stockout_date = ref_date
    elif avg_daily_demand <= 0.01:
        predicted_days_remaining = 999.0
        days_remaining_low = 999.0
        days_remaining_high = 999.0
        estimated_stockout_date = None
    else:
        predicted_days_remaining = round(current_stock / avg_daily_demand, 1)
        high_demand = max(0.01, avg_daily_demand + 1.28 * residual_std)
        low_demand = max(0.01, avg_daily_demand - 1.28 * residual_std)
        days_remaining_low = round(current_stock / high_demand, 1)
        days_remaining_high = round(min(999.0, current_stock / low_demand), 1)
        estimated_stockout_date = ref_date + timedelta(days=int(math.floor(predicted_days_remaining)))

    reorder_point = int(math.ceil(avg_daily_demand * lead_time + safety_stock))

    if current_stock <= 0:
        risk_score = 99.0
        risk_level = "Critical"
    elif avg_daily_demand <= 0.01:
        risk_score = 5.0 if current_stock >= safety_stock else 25.0
        risk_level = "Low"
    else:
        effective_days = (current_stock + incoming * 0.5) / avg_daily_demand
        if predicted_days_remaining <= settings.CRITICAL_DAYS_THRESHOLD or current_stock < safety_stock * 0.5:
            risk_level = "Critical"
            risk_score = min(98.0, max(80.0, 98.0 - predicted_days_remaining * 2.2))
        elif predicted_days_remaining <= max(settings.HIGH_DAYS_THRESHOLD, lead_time) or current_stock <= safety_stock:
            risk_level = "High"
            risk_score = min(79.0, max(55.0, 80.0 - effective_days * 1.4))
        elif predicted_days_remaining <= settings.MEDIUM_DAYS_THRESHOLD or current_stock <= reorder_point:
            risk_level = "Medium"
            risk_score = min(54.0, max(30.0, 58.0 - effective_days * 0.8))
        else:
            risk_level = "Low"
            risk_score = max(5.0, min(29.0, 35.0 - effective_days * 0.3))

    risk_score = round(risk_score, 1)
    target_stock = int(math.ceil(avg_daily_demand * 30 + safety_stock))
    recommended_replenishment_qty = max(0, target_stock - current_stock - incoming)

    if risk_level == "Critical":
        explanation = (
            f"{facility.name} has {current_stock} {medicine.unit} of {medicine.name} "
            f"(safety stock: {safety_stock}). At {avg_daily_demand:.1f} {medicine.unit}/day, "
            f"stock is projected to deplete in {predicted_days_remaining:.1f} days "
            f"(uncertainty: {days_remaining_low:.1f}–{days_remaining_high:.1f}d), "
            f"below the {lead_time}-day supplier lead time."
        )
        recommended_action = (
            "Initiate immediate emergency redistribution from a surplus facility; "
            "if unavailable, place an expedited purchase order."
        )
    elif risk_level == "High":
        explanation = (
            f"{facility.name} holds {current_stock} {medicine.unit} of {medicine.name} "
            f"({predicted_days_remaining:.1f} days remaining at {avg_daily_demand:.1f}/day), "
            f"which is within the {lead_time}-day supplier lead time window."
        )
        recommended_action = (
            f"Check regional redistribution surplus or reorder {recommended_replenishment_qty} {medicine.unit} immediately."
        )
    elif risk_level == "Medium":
        explanation = (
            f"{facility.name} is approaching its reorder point ({reorder_point} {medicine.unit}) "
            f"with {predicted_days_remaining:.1f} days of {medicine.name} remaining."
        )
        recommended_action = f"Schedule replenishment of {recommended_replenishment_qty} {medicine.unit} within 7 days."
    else:
        explanation = (
            f"{facility.name} maintains healthy stock of {medicine.name} ({current_stock} {medicine.unit}, "
            f"{predicted_days_remaining:.1f} days coverage)."
        )
        recommended_action = "No immediate action required; continue routine monitoring."

    return {
        "facility_id": facility.id,
        "facility_name": facility.name,
        "medicine_id": medicine.id,
        "medicine_name": medicine.name,
        "medicine_sku": medicine.sku,
        "current_stock": current_stock,
        "safety_stock": safety_stock,
        "incoming_order_qty": incoming,
        "supplier_lead_time_days": lead_time,
        "avg_daily_demand": avg_daily_demand,
        "predicted_days_remaining": predicted_days_remaining,
        "days_remaining_low": days_remaining_low,
        "days_remaining_high": days_remaining_high,
        "estimated_stockout_date": estimated_stockout_date,
        "reorder_point": reorder_point,
        "risk_score": risk_score,
        "risk_level": risk_level,
        "recommended_replenishment_qty": recommended_replenishment_qty,
        "model_used": model_used,
        "best_benchmark_model": best_benchmark_model,
        "model_benchmarks": benchmarks,
        "explanation": explanation,
        "recommended_action": recommended_action,
        "series": series_points,
    }


def refresh_all_forecasts(db: Session) -> list[dict]:
    """Recompute and persist Forecast records for all inventory items using batch-loaded history."""
    inventories = db.query(Inventory).all()
    facilities = {f.id: f for f in db.query(HealthcareFacility).all()}
    medicines = {m.id: m for m in db.query(Medicine).all()}
    suppliers = {s.id: s for s in db.query(Supplier).all()}

    # Batch-load all ConsumptionHistory in a single query to eliminate N+1 queries
    all_hist = (
        db.query(ConsumptionHistory)
        .order_by(
            ConsumptionHistory.facility_id.asc(),
            ConsumptionHistory.medicine_id.asc(),
            ConsumptionHistory.date.asc(),
        )
        .all()
    )
    hist_by_key: dict[tuple[int, int], list[ConsumptionHistory]] = {}
    for row in all_hist:
        hist_by_key.setdefault((row.facility_id, row.medicine_id), []).append(row)

    existing_forecasts = {
        (f.facility_id, f.medicine_id): f
        for f in db.query(Forecast).all()
    }

    results = []
    for inv in inventories:
        fac = facilities[inv.facility_id]
        med = medicines[inv.medicine_id]
        sup = suppliers[med.supplier_id]
        hist = hist_by_key.get((inv.facility_id, inv.medicine_id), [])
        res = compute_forecast_for_item(
            facility=fac,
            medicine=med,
            supplier=sup,
            inventory=inv,
            history_rows=hist,
        )
        inv.reorder_point = res["reorder_point"]
        if res["avg_daily_demand"] > 0:
            inv.avg_daily_consumption = res["avg_daily_demand"]

        existing = existing_forecasts.get((inv.facility_id, inv.medicine_id))
        if existing:
            existing.avg_daily_demand = res["avg_daily_demand"]
            existing.predicted_days_remaining = res["predicted_days_remaining"]
            existing.estimated_stockout_date = res["estimated_stockout_date"]
            existing.reorder_point = res["reorder_point"]
            existing.risk_score = res["risk_score"]
            existing.risk_level = res["risk_level"]
            existing.recommended_replenishment_qty = res["recommended_replenishment_qty"]
            existing.model_used = res["model_used"]
            existing.explanation = res["explanation"]
        else:
            existing = Forecast(
                facility_id=inv.facility_id,
                medicine_id=inv.medicine_id,
                avg_daily_demand=res["avg_daily_demand"],
                predicted_days_remaining=res["predicted_days_remaining"],
                estimated_stockout_date=res["estimated_stockout_date"],
                reorder_point=res["reorder_point"],
                risk_score=res["risk_score"],
                risk_level=res["risk_level"],
                recommended_replenishment_qty=res["recommended_replenishment_qty"],
                model_used=res["model_used"],
                explanation=res["explanation"],
            )
            db.add(existing)
        db.flush()
        res["id"] = existing.id
        results.append(res)

    db.commit()
    cache_invalidate_all()
    return results
