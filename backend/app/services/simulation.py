from datetime import date

from sqlalchemy.orm import Session

from app.models import (
    Forecast,
    HealthcareFacility,
    Inventory,
    Medicine,
    MedicineBatch,
    RedistributionProposal,
)
from app.seed import seed_database
from app.services.anomaly import invalidate_anomaly_cache
from app.services.cache import cache_invalidate_all
from app.services.redistribution import (
    approve_proposal,
    estimate_transit_hours,
    generate_redistribution_proposals,
    haversine_km,
)


def get_simulation_state(db: Session) -> dict:
    fac_a = db.query(HealthcareFacility).filter(HealthcareFacility.code == "FAC-02").first()
    fac_b = db.query(HealthcareFacility).filter(HealthcareFacility.code == "FAC-01").first()
    med_x = db.query(Medicine).filter(Medicine.sku == "MED-002").first()

    if not fac_a or not fac_b or not med_x:
        return {"ready": False}

    inv_a = db.query(Inventory).filter(Inventory.facility_id == fac_a.id, Inventory.medicine_id == med_x.id).first()
    inv_b = db.query(Inventory).filter(Inventory.facility_id == fac_b.id, Inventory.medicine_id == med_x.id).first()
    fc_a = db.query(Forecast).filter(Forecast.facility_id == fac_a.id, Forecast.medicine_id == med_x.id).first()
    fc_b = db.query(Forecast).filter(Forecast.facility_id == fac_b.id, Forecast.medicine_id == med_x.id).first()

    proposal = (
        db.query(RedistributionProposal)
        .filter(
            RedistributionProposal.source_facility_id == fac_b.id,
            RedistributionProposal.destination_facility_id == fac_a.id,
            RedistributionProposal.medicine_id == med_x.id,
        )
        .order_by(RedistributionProposal.id.desc())
        .first()
    )

    dist_km = haversine_km(fac_b.latitude, fac_b.longitude, fac_a.latitude, fac_a.longitude)
    transit_hours = estimate_transit_hours(dist_km, med_x.requires_cold_chain)

    donor_reserved = int(inv_b.safety_stock + (fc_b.avg_daily_demand if fc_b else inv_b.avg_daily_consumption) * 14)
    donor_surplus = max(0, inv_b.current_stock - donor_reserved)

    eligible_batches = (
        db.query(MedicineBatch)
        .filter(
            MedicineBatch.facility_id == fac_b.id,
            MedicineBatch.medicine_id == med_x.id,
            MedicineBatch.quantity > 0,
            MedicineBatch.is_quarantined == False,  # noqa: E712
            MedicineBatch.expiry_date > date.today(),
        )
        .order_by(MedicineBatch.expiry_date.asc())
        .all()
    )

    return {
        "ready": True,
        "facility_a": {
            "id": fac_a.id,
            "code": fac_a.code,
            "name": fac_a.name,
            "current_stock": inv_a.current_stock,
            "safety_stock": inv_a.safety_stock,
            "avg_daily_demand": fc_a.avg_daily_demand if fc_a else inv_a.avg_daily_consumption,
            "predicted_days_remaining": fc_a.predicted_days_remaining if fc_a else 0.0,
            "risk_level": fc_a.risk_level if fc_a else "Critical",
            "risk_score": fc_a.risk_score if fc_a else 95.0,
        },
        "facility_b": {
            "id": fac_b.id,
            "code": fac_b.code,
            "name": fac_b.name,
            "current_stock": inv_b.current_stock,
            "safety_stock": inv_b.safety_stock,
            "avg_daily_demand": fc_b.avg_daily_demand if fc_b else inv_b.avg_daily_consumption,
            "predicted_days_remaining": fc_b.predicted_days_remaining if fc_b else 0.0,
            "risk_level": fc_b.risk_level if fc_b else "Low",
            "transferable_surplus": donor_surplus,
        },
        "medicine": {
            "id": med_x.id,
            "sku": med_x.sku,
            "name": med_x.name,
            "unit": med_x.unit,
            "storage_requirement": med_x.storage_requirement,
        },
        "logistics": {
            "distance_km": dist_km,
            "estimated_transit_hours": transit_hours,
            "eligible_batches_count": len(eligible_batches),
            "selected_batch": eligible_batches[0].batch_number if eligible_batches else None,
            "selected_batch_expiry": eligible_batches[0].expiry_date.isoformat() if eligible_batches else None,
        },
        "proposal": {
            "id": proposal.id,
            "proposal_code": proposal.proposal_code,
            "quantity": proposal.quantity,
            "approval_status": proposal.approval_status,
            "risk_reduction_summary": proposal.risk_reduction_summary,
            "estimated_savings": proposal.estimated_savings,
        } if proposal else None,
    }


def execute_simulation_transfer(db: Session, *, actor: str, actor_role: str) -> dict:
    before = get_simulation_state(db)
    if not before.get("ready"):
        seed_database(db, force=True)
        before = get_simulation_state(db)

    prop_info = before.get("proposal")
    if not prop_info:
        generate_redistribution_proposals(db)
        before = get_simulation_state(db)
        prop_info = before.get("proposal")

    if prop_info and prop_info["approval_status"] == "Pending":
        approve_proposal(db, proposal_id=prop_info["id"], actor=actor, actor_role=actor_role)

    after = get_simulation_state(db)
    return {"before": before, "after": after}


def reset_simulation_state(db: Session) -> dict:
    invalidate_anomaly_cache()
    cache_invalidate_all()
    seed_database(db, force=True)
    return get_simulation_state(db)
