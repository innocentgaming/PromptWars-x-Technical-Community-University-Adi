import time

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sqlalchemy.orm import Session

from app.models import ConsumptionHistory, HealthcareFacility, Medicine

# In-memory TTL cache for precomputed anomaly results
_anomaly_cache: dict[str, object] = {"ts": 0.0, "data": None}
_CACHE_TTL_SECONDS = 300.0


def invalidate_anomaly_cache() -> None:
    _anomaly_cache["ts"] = 0.0
    _anomaly_cache["data"] = None


def detect_consumption_anomalies(
    db: Session,
    facility_id: int | None = None,
    medicine_id: int | None = None,
    use_cache: bool = True,
) -> list[dict]:
    """
    Phase 08 & Phase 2 Performance:
    Detect unexpected consumption spikes or unusual inventory drops using a single
    pooled IsolationForest on normalized per-series features + rolling Z-score analysis,
    with TTL caching to eliminate per-request multi-model fitting overhead.
    """
    now = time.monotonic()
    cached_data = _anomaly_cache["data"]
    if (
        use_cache
        and facility_id is None
        and medicine_id is None
        and isinstance(cached_data, list)
        and (now - float(_anomaly_cache["ts"])) < _CACHE_TTL_SECONDS
    ):
        return cached_data

    q = db.query(ConsumptionHistory)
    if facility_id is not None:
        q = q.filter(ConsumptionHistory.facility_id == facility_id)
    if medicine_id is not None:
        q = q.filter(ConsumptionHistory.medicine_id == medicine_id)
    rows = q.order_by(ConsumptionHistory.date.asc()).all()

    if not rows:
        return []

    facilities = {f.id: f for f in db.query(HealthcareFacility).all()}
    medicines = {m.id: m for m in db.query(Medicine).all()}

    df = pd.DataFrame(
        [
            {
                "facility_id": r.facility_id,
                "medicine_id": r.medicine_id,
                "date": r.date,
                "qty": float(r.quantity_consumed),
            }
            for r in rows
        ]
    )

    # Vectorized per-series normalization and feature extraction for pooled IsolationForest
    feature_rows: list[np.ndarray] = []
    meta_rows: list[tuple[int, int, str, float, float, float]] = []

    for (fid, mid), grp in df.groupby(["facility_id", "medicine_id"]):
        grp = grp.sort_values("date").reset_index(drop=True)
        if len(grp) < 14:
            continue

        vals = grp["qty"].to_numpy(dtype=float)
        mean_val = float(np.mean(vals))
        std_val = float(np.std(vals))
        if std_val < 1e-6:
            continue

        rolling_mean = grp["qty"].rolling(window=7, min_periods=1).mean().to_numpy()
        z_vals = (vals - mean_val) / std_val
        diff_z = (vals - rolling_mean) / std_val

        # Only inspect recent 14 days for actionable anomalies, while scoring against full series
        recent_start = max(0, len(grp) - 14)
        for idx in range(recent_start, len(grp)):
            feature_rows.append(np.array([z_vals[idx], diff_z[idx]], dtype=float))
            meta_rows.append(
                (
                    int(fid),
                    int(mid),
                    grp.loc[idx, "date"].isoformat(),
                    vals[idx],
                    mean_val,
                    float(z_vals[idx]),
                )
            )

    if not feature_rows:
        return []

    X = np.vstack(feature_rows)
    iso = IsolationForest(n_estimators=50, contamination=0.04, random_state=42)
    preds = iso.fit_predict(X)
    scores = iso.decision_function(X)

    anomalies: list[dict] = []
    for idx, (fid, mid, date_str, obs_qty, mean_val, z_score) in enumerate(meta_rows):
        if preds[idx] == -1 and abs(z_score) >= 1.8:
            fac = facilities.get(fid)
            med = medicines.get(mid)
            if not fac or not med:
                continue
            kind = "Consumption Spike" if z_score > 0 else "Unusual Demand Drop"
            anomalies.append(
                {
                    "facility_id": fac.id,
                    "facility_name": fac.name,
                    "facility_code": fac.code,
                    "medicine_id": med.id,
                    "medicine_name": med.name,
                    "medicine_sku": med.sku,
                    "date": date_str,
                    "observed_qty": round(obs_qty, 1),
                    "baseline_mean": round(mean_val, 2),
                    "z_score": round(z_score, 2),
                    "isolation_score": round(float(scores[idx]), 4),
                    "anomaly_type": kind,
                    "severity": "High" if abs(z_score) >= 2.5 else "Medium",
                }
            )

    anomalies.sort(key=lambda a: -abs(a["z_score"]))

    if facility_id is None and medicine_id is None:
        _anomaly_cache["ts"] = now
        _anomaly_cache["data"] = anomalies

    return anomalies
