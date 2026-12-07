from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import CurrentUser, require_roles
from app.database import get_db
from app.models import (
    ConsumptionHistory,
    Forecast,
    HealthcareFacility,
    Inventory,
    Medicine,
    Supplier,
)
from app.schemas import ForecastOut
from app.services.cache import cache_get, cache_set
from app.services.forecasting import compute_forecast_for_item, refresh_all_forecasts

router = APIRouter(prefix="/api/forecasts", tags=["Forecasts"])


@router.get("", response_model=list[ForecastOut])
def list_forecasts(
    facility_id: int | None = None,
    risk_level: str | None = None,
    search: str | None = None,
    db: Session = Depends(get_db),
):
    cache_key = f"forecasts:{facility_id or 'all'}:{risk_level or 'All'}:{search or ''}"
    cached = cache_get(cache_key, ttl_seconds=30.0)
    if cached is not None:
        return cached
    q = db.query(Forecast)
    if facility_id is not None:
        q = q.filter(Forecast.facility_id == facility_id)
    if risk_level and risk_level != "All":
        q = q.filter(Forecast.risk_level == risk_level)
    fcs = q.order_by(Forecast.risk_score.desc(), Forecast.predicted_days_remaining.asc()).all()

    facilities = {f.id: f for f in db.query(HealthcareFacility).all()}
    medicines = {m.id: m for m in db.query(Medicine).all()}
    suppliers = {s.id: s for s in db.query(Supplier).all()}
    inv_map = {(i.facility_id, i.medicine_id): i for i in db.query(Inventory).all()}

    out = []
    for fc in fcs:
        fac = facilities.get(fc.facility_id)
        med = medicines.get(fc.medicine_id)
        inv = inv_map.get((fc.facility_id, fc.medicine_id))
        if not fac or not med or not inv:
            continue
        if search:
            s = search.lower()
            if not (s in med.name.lower() or s in med.sku.lower() or s in fac.name.lower()):
                continue
        sup = suppliers[med.supplier_id]
        out.append(
            ForecastOut(
                id=fc.id,
                facility_id=fc.facility_id,
                facility_name=fac.name,
                medicine_id=fc.medicine_id,
                medicine_name=med.name,
                medicine_sku=med.sku,
                current_stock=inv.current_stock,
                safety_stock=inv.safety_stock,
                incoming_order_qty=inv.incoming_order_qty,
                supplier_lead_time_days=sup.lead_time_days,
                avg_daily_demand=fc.avg_daily_demand,
                predicted_days_remaining=fc.predicted_days_remaining,
                estimated_stockout_date=fc.estimated_stockout_date,
                reorder_point=fc.reorder_point,
                risk_score=fc.risk_score,
                risk_level=fc.risk_level,
                recommended_replenishment_qty=fc.recommended_replenishment_qty,
                model_used=fc.model_used,
                explanation=fc.explanation,
                recommended_action=(
                    "Initiate immediate redistribution or emergency order"
                    if fc.risk_level == "Critical"
                    else "Monitor & schedule replenishment"
                ),
                series=[],
            ).model_dump()
        )
    cache_set(cache_key, out, ttl_seconds=30.0)
    return out


@router.get("/{facility_id}/{medicine_id}", response_model=ForecastOut)
def get_forecast_detail(facility_id: int, medicine_id: int, db: Session = Depends(get_db)):
    fac = db.query(HealthcareFacility).filter(HealthcareFacility.id == facility_id).first()
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    inv = db.query(Inventory).filter(Inventory.facility_id == facility_id, Inventory.medicine_id == medicine_id).first()
    if not fac or not med or not inv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory pair not found.")
    sup = db.query(Supplier).filter(Supplier.id == med.supplier_id).first()
    hist = (
        db.query(ConsumptionHistory)
        .filter(ConsumptionHistory.facility_id == facility_id, ConsumptionHistory.medicine_id == medicine_id)
        .order_by(ConsumptionHistory.date.asc())
        .all()
    )
    res = compute_forecast_for_item(
        facility=fac,
        medicine=med,
        supplier=sup,
        inventory=inv,
        history_rows=hist,
        include_benchmarks=True,
    )
    return ForecastOut(**res)


@router.post("/refresh")
def trigger_forecast_refresh(
    db: Session = Depends(get_db),
    _user: CurrentUser = Depends(require_roles("Admin", "FacilityManager")),
):
    results = refresh_all_forecasts(db)
    return {"refreshed_count": len(results)}
