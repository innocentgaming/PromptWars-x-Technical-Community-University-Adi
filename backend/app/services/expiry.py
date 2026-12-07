from datetime import date

from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Forecast, HealthcareFacility, Inventory, Medicine, MedicineBatch


def analyze_batch_expiry(
    batch: MedicineBatch,
    facility: HealthcareFacility,
    medicine: Medicine,
    avg_daily_demand: float,
    today: date | None = None,
) -> dict:
    settings = get_settings()
    ref_date = today or date.today()
    days_to_expiry = (batch.expiry_date - ref_date).days

    if days_to_expiry < 0:
        expiry_status = "Expired"
        expected_consumption = 0.0
        at_risk_qty = batch.quantity
        recommended_action = "Quarantine immediately and dispose per biomedical waste protocol. Never distribute."
    elif days_to_expiry <= settings.EXPIRY_WINDOW_URGENT_DAYS:
        expiry_status = "Within 7 Days"
        expected_consumption = round(days_to_expiry * avg_daily_demand, 1)
        at_risk_qty = max(0, int(round(batch.quantity - expected_consumption)))
        if at_risk_qty > 0:
            recommended_action = (
                f"Urgent FEFO prioritization + emergency redistribution of {at_risk_qty} {medicine.unit} "
                f"to high-demand facility if transit permits."
            )
        else:
            recommended_action = "Prioritize via FEFO (First Expiry, First Out); expected to be consumed before expiry."
    elif days_to_expiry <= settings.EXPIRY_WINDOW_SOON_DAYS:
        expiry_status = "Within 30 Days"
        expected_consumption = round(days_to_expiry * avg_daily_demand, 1)
        at_risk_qty = max(0, int(round(batch.quantity - expected_consumption)))
        if at_risk_qty > 0:
            recommended_action = (
                f"Enforce FEFO dispensing, pause new procurement, and evaluate redistribution of {at_risk_qty} {medicine.unit}."
            )
        else:
            recommended_action = "Enforce FEFO dispensing; projected consumption covers batch quantity."
    elif days_to_expiry <= settings.EXPIRY_WINDOW_WATCH_DAYS:
        expiry_status = "Within 60 Days"
        expected_consumption = round(days_to_expiry * avg_daily_demand, 1)
        at_risk_qty = max(0, int(round(batch.quantity - expected_consumption)))
        recommended_action = (
            "Monitor under FEFO queue and adjust upcoming procurement cycle."
            if at_risk_qty > 0
            else "On track under FEFO consumption schedule."
        )
    else:
        expiry_status = "Healthy"
        expected_consumption = round(days_to_expiry * avg_daily_demand, 1)
        at_risk_qty = 0
        recommended_action = "Standard FEFO rotation."

    return {
        "id": batch.id,
        "facility_id": batch.facility_id,
        "facility_name": facility.name,
        "medicine_id": batch.medicine_id,
        "medicine_name": medicine.name,
        "medicine_sku": medicine.sku,
        "batch_number": batch.batch_number,
        "manufacturing_date": batch.manufacturing_date,
        "expiry_date": batch.expiry_date,
        "days_to_expiry": days_to_expiry,
        "quantity": batch.quantity,
        "storage_location": batch.storage_location,
        "is_quarantined": batch.is_quarantined,
        "expiry_status": expiry_status,
        "expected_consumption_before_expiry": expected_consumption,
        "at_risk_quantity": at_risk_qty,
        "recommended_action": recommended_action,
        "unit_cost": medicine.unit_cost,
    }


def get_expiry_intelligence(db: Session, facility_id: int | None = None, status_filter: str | None = None) -> dict:
    query = db.query(MedicineBatch).filter(MedicineBatch.quantity > 0)
    if facility_id is not None:
        query = query.filter(MedicineBatch.facility_id == facility_id)

    batches = query.order_by(MedicineBatch.expiry_date.asc()).all()
    facilities = {f.id: f for f in db.query(HealthcareFacility).all()}
    medicines = {m.id: m for m in db.query(Medicine).all()}
    forecasts = {(f.facility_id, f.medicine_id): f for f in db.query(Forecast).all()}
    inventories = {(i.facility_id, i.medicine_id): i for i in db.query(Inventory).all()}

    items = []
    summary = {
        "expired_batches": 0,
        "expiring_7d_batches": 0,
        "expiring_30d_batches": 0,
        "expiring_60d_batches": 0,
        "healthy_batches": 0,
        "potential_wastage_units": 0,
        "potential_wastage_value": 0.0,
    }

    for b in batches:
        fac = facilities[b.facility_id]
        med = medicines[b.medicine_id]
        fc = forecasts.get((b.facility_id, b.medicine_id))
        inv = inventories.get((b.facility_id, b.medicine_id))
        demand = fc.avg_daily_demand if fc else (inv.avg_daily_consumption if inv else 1.0)
        analyzed = analyze_batch_expiry(b, fac, med, demand)

        st = analyzed["expiry_status"]
        if st == "Expired":
            summary["expired_batches"] += 1
        elif st == "Within 7 Days":
            summary["expiring_7d_batches"] += 1
        elif st == "Within 30 Days":
            summary["expiring_30d_batches"] += 1
        elif st == "Within 60 Days":
            summary["expiring_60d_batches"] += 1
        else:
            summary["healthy_batches"] += 1

        if analyzed["at_risk_quantity"] > 0:
            summary["potential_wastage_units"] += analyzed["at_risk_quantity"]
            summary["potential_wastage_value"] = round(
                summary["potential_wastage_value"] + analyzed["at_risk_quantity"] * med.unit_cost, 2
            )

        if status_filter and status_filter != "All" and analyzed["expiry_status"] != status_filter:
            continue
        items.append(analyzed)

    return {"summary": summary, "items": items}
