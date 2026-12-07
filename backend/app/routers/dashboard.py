from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    Alert,
    ConsumptionHistory,
    Forecast,
    HealthcareFacility,
    Inventory,
    Medicine,
    RedistributionProposal,
)
from app.services.cache import cache_get, cache_set
from app.services.decision_ai import get_decision_briefs
from app.services.expiry import get_expiry_intelligence
from app.services.procurement import get_procurement_recommendations

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("")
def get_dashboard_overview(facility_id: int | None = None, db: Session = Depends(get_db)):
    cache_key = f"dashboard:{facility_id or 'all'}"
    cached = cache_get(cache_key, ttl_seconds=30.0)
    if cached is not None:
        return cached
    today = date.today()
    facilities = db.query(HealthcareFacility).all()
    fac_map = {f.id: f for f in facilities}
    medicines = db.query(Medicine).all()
    med_map = {m.id: m for m in medicines}

    inv_q = db.query(Inventory)
    fc_q = db.query(Forecast)
    if facility_id is not None:
        inv_q = inv_q.filter(Inventory.facility_id == facility_id)
        fc_q = fc_q.filter(Forecast.facility_id == facility_id)

    inventories = inv_q.all()
    forecasts = fc_q.all()

    total_units = sum(i.current_stock for i in inventories)
    critical_count = sum(1 for f in forecasts if f.risk_level == "Critical")
    high_count = sum(1 for f in forecasts if f.risk_level == "High")
    medium_count = sum(1 for f in forecasts if f.risk_level == "Medium")
    low_count = sum(1 for f in forecasts if f.risk_level == "Low")
    predicted_stockouts_14d = sum(1 for f in forecasts if f.predicted_days_remaining <= 14.0)

    expiry_data = get_expiry_intelligence(db, facility_id=facility_id)
    exp_summary = expiry_data["summary"]
    near_expiry_count = (
        exp_summary["expired_batches"]
        + exp_summary["expiring_7d_batches"]
        + exp_summary["expiring_30d_batches"]
    )

    pending_proposals = (
        db.query(RedistributionProposal)
        .filter(RedistributionProposal.approval_status == "Pending")
        .all()
    )
    approved_proposals = (
        db.query(RedistributionProposal)
        .filter(RedistributionProposal.approval_status == "Approved")
        .all()
    )
    proc_recs = get_procurement_recommendations(db)
    avoided_units_savings = sum(
        r["avoided_double_order_units"] * med_map[r["medicine_id"]].unit_cost
        for r in proc_recs
        if r["medicine_id"] in med_map
    )
    estimated_savings = round(
        sum(p.estimated_savings for p in pending_proposals)
        + sum(p.estimated_savings for p in approved_proposals)
        + avoided_units_savings,
        2,
    )

    # Demand trend (last 30 days aggregated)
    start_30d = today - timedelta(days=30)
    hist_q = db.query(
        ConsumptionHistory.date,
        func.sum(ConsumptionHistory.quantity_consumed).label("total"),
    ).filter(ConsumptionHistory.date >= start_30d)
    if facility_id is not None:
        hist_q = hist_q.filter(ConsumptionHistory.facility_id == facility_id)
    hist_rows = hist_q.group_by(ConsumptionHistory.date).order_by(ConsumptionHistory.date.asc()).all()
    demand_trends = [{"date": r.date.isoformat(), "consumed": int(r.total)} for r in hist_rows]

    # Facility-wise inventory comparison
    facility_comparison = []
    for f in facilities:
        f_invs = [i for i in inventories if i.facility_id == f.id] if facility_id is None else (inventories if f.id == facility_id else [])
        if facility_id is not None and f.id != facility_id:
            continue
        f_fcs = [fc for fc in forecasts if fc.facility_id == f.id]
        facility_comparison.append({
            "facility_id": f.id,
            "code": f.code,
            "name": f.name,
            "total_stock": sum(i.current_stock for i in f_invs),
            "safety_stock": sum(i.safety_stock for i in f_invs),
            "critical_items": sum(1 for fc in f_fcs if fc.risk_level == "Critical"),
            "high_items": sum(1 for fc in f_fcs if fc.risk_level == "High"),
        })

    # Stockout prediction chart (top 10 lowest days remaining)
    top_risks = sorted(forecasts, key=lambda x: (x.predicted_days_remaining, -x.risk_score))[:10]
    stockout_chart = [
        {
            "label": f"{med_map[fc.medicine_id].name.split()[0]} ({fac_map[fc.facility_id].code})",
            "medicine": med_map[fc.medicine_id].name,
            "facility": fac_map[fc.facility_id].name,
            "days_remaining": fc.predicted_days_remaining,
            "risk_score": fc.risk_score,
            "risk_level": fc.risk_level,
        }
        for fc in top_risks
        if fc.medicine_id in med_map and fc.facility_id in fac_map
    ]

    expiry_distribution = [
        {"name": "Expired", "value": exp_summary["expired_batches"]},
        {"name": "Within 7d", "value": exp_summary["expiring_7d_batches"]},
        {"name": "Within 30d", "value": exp_summary["expiring_30d_batches"]},
        {"name": "Within 60d", "value": exp_summary["expiring_60d_batches"]},
        {"name": "Healthy (>60d)", "value": exp_summary["healthy_batches"]},
    ]

    alerts = (
        db.query(Alert)
        .filter(Alert.is_resolved == False)  # noqa: E712
        .order_by(Alert.created_at.desc())
        .limit(6)
        .all()
    )
    critical_alerts = [
        {
            "id": a.id,
            "severity": a.severity,
            "alert_type": a.alert_type,
            "title": a.title,
            "message": a.message,
            "created_at": a.created_at.isoformat(),
        }
        for a in alerts
    ]

    briefs = get_decision_briefs(db)[:5]

    result = {
        "kpis": {
            "total_facilities": len(facilities),
            "total_medicines": len(medicines),
            "total_inventory_units": total_units,
            "critical_risk_count": critical_count,
            "predicted_stockouts_14d": predicted_stockouts_14d,
            "near_expiry_batches": near_expiry_count,
            "potential_wastage_units": exp_summary["potential_wastage_units"],
            "potential_wastage_value": exp_summary["potential_wastage_value"],
            "redistribution_opportunities": len(pending_proposals),
            "estimated_procurement_savings": estimated_savings,
        },
        "stock_health": {
            "Critical": critical_count,
            "High": high_count,
            "Medium": medium_count,
            "Low": low_count,
        },
        "demand_trends": demand_trends,
        "stockout_chart": stockout_chart,
        "facility_comparison": facility_comparison,
        "expiry_distribution": expiry_distribution,
        "recent_recommendations": briefs,
        "critical_alerts": critical_alerts,
    }
    cache_set(cache_key, result)
    return result
