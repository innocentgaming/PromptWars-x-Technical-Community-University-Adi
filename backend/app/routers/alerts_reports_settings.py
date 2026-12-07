from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import CurrentUser, require_roles
from app.config import get_settings
from app.database import get_db
from app.models import (
    Alert,
    AuditLog,
    Forecast,
    HealthcareFacility,
    Medicine,
    PurchaseOrder,
    RedistributionProposal,
    User,
)
from app.schemas import AlertOut, SettingsUpdate
from app.services.audit import log_audit
from app.services.forecasting import refresh_all_forecasts
from app.services.procurement import get_procurement_recommendations
from app.services.redistribution import estimate_transit_hours, haversine_km

router = APIRouter(prefix="/api", tags=["Alerts, Reports & Settings"])


@router.get("/alerts", response_model=list[AlertOut])
def list_alerts(
    severity: str | None = None,
    alert_type: str | None = None,
    include_resolved: bool = False,
    db: Session = Depends(get_db),
):
    q = db.query(Alert)
    if not include_resolved:
        q = q.filter(Alert.is_resolved == False)  # noqa: E712
    if severity and severity != "All":
        q = q.filter(Alert.severity == severity)
    if alert_type and alert_type != "All":
        q = q.filter(Alert.alert_type == alert_type)
    alerts = q.order_by(Alert.created_at.desc()).all()

    facs = {f.id: f.name for f in db.query(HealthcareFacility).all()}
    meds = {m.id: m.name for m in db.query(Medicine).all()}
    return [
        AlertOut(
            id=a.id,
            facility_id=a.facility_id,
            facility_name=facs.get(a.facility_id) if a.facility_id else None,
            medicine_id=a.medicine_id,
            medicine_name=meds.get(a.medicine_id) if a.medicine_id else None,
            alert_type=a.alert_type,
            severity=a.severity,
            title=a.title,
            message=a.message,
            is_resolved=a.is_resolved,
            created_at=a.created_at,
            resolved_at=a.resolved_at,
        )
        for a in alerts
    ]


@router.post("/alerts/{alert_id}/resolve")
def resolve_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(require_roles("Admin", "FacilityManager")),
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found.")
    alert.is_resolved = True
    alert.resolved_at = datetime.now(UTC)
    log_audit(
        db,
        actor=user.username,
        actor_role=user.role,
        action="RESOLVE_ALERT",
        entity_type="Alert",
        entity_id=alert.id,
        details=f"Resolved alert: {alert.title}",
    )
    db.commit()
    return {"id": alert.id, "is_resolved": True}


@router.get("/reports/analytics")
def get_reports_analytics(facility_id: int | None = None, db: Session = Depends(get_db)):
    facilities = db.query(HealthcareFacility).all()
    medicines = db.query(Medicine).all()
    fac_map = {f.id: f for f in facilities}
    med_map = {m.id: m for m in medicines}

    fc_q = db.query(Forecast)
    if facility_id is not None:
        fc_q = fc_q.filter(Forecast.facility_id == facility_id)
    forecasts = fc_q.all()

    # Stockout Risk Heatmap: facility x medicine risk_score
    heatmap = []
    for fc in forecasts:
        fac = fac_map.get(fc.facility_id)
        med = med_map.get(fc.medicine_id)
        if not fac or not med:
            continue
        heatmap.append({
            "facility_code": fac.code,
            "facility_name": fac.name,
            "medicine_sku": med.sku,
            "medicine_name": med.name,
            "risk_score": fc.risk_score,
            "risk_level": fc.risk_level,
            "days_remaining": fc.predicted_days_remaining,
        })

    # Procurement Cost Analysis by category
    recs = get_procurement_recommendations(db)
    if facility_id is not None:
        recs = [r for r in recs if r["facility_id"] == facility_id]
    cat_costs: dict[str, dict] = {}
    for r in recs:
        med = med_map.get(r["medicine_id"])
        cat = med.category if med else "Other"
        if cat not in cat_costs:
            cat_costs[cat] = {"category": cat, "estimated_cost": 0.0, "units": 0, "avoided_units": 0}
        cat_costs[cat]["estimated_cost"] = round(cat_costs[cat]["estimated_cost"] + r["estimated_cost"], 2)
        cat_costs[cat]["units"] += r["recommended_purchase_qty"]
        cat_costs[cat]["avoided_units"] += r["avoided_double_order_units"]

    # Redistribution Network Links
    proposals = db.query(RedistributionProposal).all()
    network_links = []
    for p in proposals:
        src = fac_map.get(p.source_facility_id)
        dst = fac_map.get(p.destination_facility_id)
        med = med_map.get(p.medicine_id)
        if not src or not dst or not med:
            continue
        network_links.append({
            "id": p.id,
            "proposal_code": p.proposal_code,
            "source_code": src.code,
            "source_name": src.name,
            "dest_code": dst.code,
            "dest_name": dst.name,
            "medicine_name": med.name,
            "quantity": p.quantity,
            "distance_km": p.distance_km,
            "transit_hours": p.estimated_transit_hours,
            "status": p.approval_status,
        })

    # Facility distance matrix
    distance_matrix = []
    for f1 in facilities:
        for f2 in facilities:
            if f1.id < f2.id:
                d = haversine_km(f1.latitude, f1.longitude, f2.latitude, f2.longitude)
                distance_matrix.append({
                    "from": f1.code,
                    "to": f2.code,
                    "distance_km": d,
                    "est_hours": estimate_transit_hours(d, False),
                })

    total_po_spend = round(sum(po.estimated_cost for po in db.query(PurchaseOrder).all()), 2)

    return {
        "heatmap": heatmap,
        "procurement_by_category": list(cat_costs.values()),
        "network_links": network_links,
        "distance_matrix": distance_matrix,
        "total_active_po_spend": total_po_spend,
    }


@router.get("/settings")
def get_system_settings(db: Session = Depends(get_db)):
    s = get_settings()
    users = db.query(User).all()
    audits = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(30).all()
    return {
        "thresholds": {
            "critical_days_threshold": s.CRITICAL_DAYS_THRESHOLD,
            "high_days_threshold": s.HIGH_DAYS_THRESHOLD,
            "medium_days_threshold": s.MEDIUM_DAYS_THRESHOLD,
            "min_shelf_life_after_transit_days": s.MIN_SHELF_LIFE_AFTER_TRANSIT_DAYS,
        },
        "users": [
            {
                "id": u.id,
                "username": u.username,
                "full_name": u.full_name,
                "email": u.email,
                "role": u.role,
                "facility_id": u.facility_id,
                "is_active": u.is_active,
            }
            for u in users
        ],
        "audit_logs": [
            {
                "id": a.id,
                "actor": a.actor,
                "actor_role": a.actor_role,
                "action": a.action,
                "entity_type": a.entity_type,
                "entity_id": a.entity_id,
                "details": a.details,
                "created_at": a.created_at.isoformat(),
            }
            for a in audits
        ],
    }


@router.put("/settings/thresholds")
def update_system_thresholds(
    payload: SettingsUpdate,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(require_roles("Admin")),
):
    s = get_settings()
    s.CRITICAL_DAYS_THRESHOLD = payload.critical_days_threshold
    s.HIGH_DAYS_THRESHOLD = payload.high_days_threshold
    s.MEDIUM_DAYS_THRESHOLD = payload.medium_days_threshold
    s.MIN_SHELF_LIFE_AFTER_TRANSIT_DAYS = payload.min_shelf_life_after_transit_days

    log_audit(
        db,
        actor=user.username,
        actor_role=user.role,
        action="UPDATE_THRESHOLDS",
        entity_type="Settings",
        entity_id="thresholds",
        details=f"Updated thresholds: critical={payload.critical_days_threshold}d, high={payload.high_days_threshold}d.",
    )
    db.commit()
    refresh_all_forecasts(db)
    return {"status": "updated", "thresholds": payload.model_dump()}
