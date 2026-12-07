import math
import threading
from datetime import UTC, date, datetime

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import (
    Alert,
    ConsumptionHistory,
    Forecast,
    HealthcareFacility,
    Inventory,
    Medicine,
    MedicineBatch,
    RedistributionProposal,
    Supplier,
    TransferRecord,
)
from app.services.audit import log_audit
from app.services.cache import cache_invalidate_all
from app.services.forecasting import compute_forecast_for_item


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.asin(math.sqrt(a)), 1)


def estimate_transit_hours(distance_km: float, requires_cold_chain: bool) -> float:
    avg_speed_kmh = 42.0 if requires_cold_chain else 50.0
    loading_overhead = 1.5 if requires_cold_chain else 1.0
    return round(distance_km / avg_speed_kmh + loading_overhead, 1)


def generate_redistribution_proposals(db: Session, today: date | None = None) -> list[RedistributionProposal]:
    """
    Scan all facilities for predicted shortages (Critical/High) and match with
    eligible donor facilities holding transferable surplus under all safety constraints.
    """
    settings = get_settings()
    ref_date = today or date.today()

    facilities = {f.id: f for f in db.query(HealthcareFacility).filter(HealthcareFacility.status == "Active").all()}
    medicines = {m.id: m for m in db.query(Medicine).all()}
    inventories = db.query(Inventory).all()
    forecasts = {(f.facility_id, f.medicine_id): f for f in db.query(Forecast).all()}
    inv_map = {(i.facility_id, i.medicine_id): i for i in inventories}

    # Existing pending proposals to avoid duplicates
    existing_pending = {
        (p.source_facility_id, p.destination_facility_id, p.medicine_id)
        for p in db.query(RedistributionProposal).filter(RedistributionProposal.approval_status == "Pending").all()
    }

    created: list[RedistributionProposal] = []
    # Find needy (destination) items sorted by highest risk
    needy_forecasts = [
        fc for fc in forecasts.values()
        if fc.risk_level in ("Critical", "High") and fc.facility_id in facilities
    ]
    needy_forecasts.sort(key=lambda x: (-x.risk_score, x.predicted_days_remaining))

    for dest_fc in needy_forecasts:
        dest_fac = facilities[dest_fc.facility_id]
        med = medicines.get(dest_fc.medicine_id)
        dest_inv = inv_map.get((dest_fc.facility_id, dest_fc.medicine_id))
        if not med or not dest_inv:
            continue

        # Storage compatibility check for destination
        if med.requires_cold_chain and not dest_fac.has_cold_chain:
            continue

        # Target needed to reach safe 14-day + safety stock coverage
        needed_qty = max(
            1,
            int(math.ceil(dest_fc.avg_daily_demand * 14 + dest_inv.safety_stock - dest_inv.current_stock)),
        )

        # Scan potential donor facilities for the same medicine
        candidates = []
        for (fac_id, med_id), src_inv in inv_map.items():
            if med_id != med.id or fac_id == dest_fac.id or fac_id not in facilities:
                continue
            src_fac = facilities[fac_id]
            if med.requires_cold_chain and not src_fac.has_cold_chain:
                continue

            src_fc = forecasts.get((fac_id, med_id))
            src_demand = src_fc.avg_daily_demand if src_fc else src_inv.avg_daily_consumption
            # Donor must retain safety_stock + 14 days of its own demand
            donor_reserved = int(math.ceil(src_inv.safety_stock + src_demand * 14))
            surplus = src_inv.current_stock - donor_reserved
            if surplus <= 0:
                continue

            dist_km = haversine_km(src_fac.latitude, src_fac.longitude, dest_fac.latitude, dest_fac.longitude)
            transit_hours = estimate_transit_hours(dist_km, med.requires_cold_chain)
            if med.requires_cold_chain and transit_hours > 24.0:
                continue
            transit_days = math.ceil(transit_hours / 24.0)

            # Find eligible non-expired, non-quarantined batches (FEFO order, preferring soonest safe expiry)
            batches = (
                db.query(MedicineBatch)
                .filter(
                    MedicineBatch.facility_id == fac_id,
                    MedicineBatch.medicine_id == med.id,
                    MedicineBatch.quantity > 0,
                    MedicineBatch.is_quarantined == False,  # noqa: E712
                )
                .order_by(MedicineBatch.expiry_date.asc())
                .all()
            )
            eligible_batch = None
            for b in batches:
                days_to_exp = (b.expiry_date - ref_date).days
                if days_to_exp <= 0:
                    continue  # Never transfer expired medicines
                if days_to_exp < transit_days + settings.MIN_SHELF_LIFE_AFTER_TRANSIT_DAYS:
                    continue  # Insufficient remaining shelf life after transit
                eligible_batch = b
                break

            if not eligible_batch:
                continue

            transfer_qty = min(needed_qty, surplus, eligible_batch.quantity)
            if transfer_qty <= 0:
                continue

            candidates.append((dist_km, -transfer_qty, src_fac, src_inv, eligible_batch, transfer_qty, transit_hours))

        candidates.sort(key=lambda x: (x[0], x[1]))
        if not candidates:
            continue

        dist_km, _, src_fac, src_inv, batch, transfer_qty, transit_hours = candidates[0]
        if (src_fac.id, dest_fac.id, med.id) in existing_pending:
            continue

        dest_new_days = (
            round((dest_inv.current_stock + transfer_qty) / dest_fc.avg_daily_demand, 1)
            if dest_fc.avg_daily_demand > 0.01
            else 999.0
        )
        code = f"RED-{ref_date.strftime('%Y%m%d')}-{src_fac.id}{dest_fac.id}{med.id}"
        # Ensure unique code
        suffix = db.query(RedistributionProposal).count() + len(created) + 1
        code = f"{code}-{suffix}"

        reason = (
            f"{dest_fac.name} is projected to run out of {med.name} in {dest_fc.predicted_days_remaining:.1f} days "
            f"(stock: {dest_inv.current_stock} {med.unit}, demand: {dest_fc.avg_daily_demand:.1f}/day). "
            f"{src_fac.name} holds {src_inv.current_stock} {med.unit} with transferable surplus above its "
            f"safety stock ({src_inv.safety_stock} {med.unit}) and batch {batch.batch_number} expiring {batch.expiry_date.isoformat()}."
        )
        risk_summary = (
            f"Extends {dest_fac.code} coverage from {dest_fc.predicted_days_remaining:.1f}d to {dest_new_days:.1f}d; "
            f"{src_fac.code} remains safely above safety stock."
        )
        savings = round(transfer_qty * med.unit_cost * 0.25 + 45.0, 2)  # Avoided emergency freight + wastage prevention

        proposal = RedistributionProposal(
            proposal_code=code,
            source_facility_id=src_fac.id,
            destination_facility_id=dest_fac.id,
            medicine_id=med.id,
            batch_id=batch.id,
            batch_number=batch.batch_number,
            quantity=transfer_qty,
            distance_km=dist_km,
            estimated_transit_hours=transit_hours,
            reason=reason,
            risk_reduction_summary=risk_summary,
            estimated_savings=savings,
            approval_status="Pending",
        )
        db.add(proposal)
        existing_pending.add((src_fac.id, dest_fac.id, med.id))
        created.append(proposal)

    if created:
        db.commit()
        cache_invalidate_all()
        for p in created:
            db.refresh(p)
    return created


_approval_lock = threading.Lock()


def approve_proposal(
    db: Session,
    *,
    proposal_id: int,
    actor: str,
    actor_role: str,
    today: date | None = None,
) -> RedistributionProposal:
    """
    Atomically approve and execute a redistribution proposal within a serialized DB transaction.
    Uses conditional atomic UPDATE (WHERE approval_status == 'Pending') + lock to prevent
    concurrent double-approvals and re-validates all safety constraints.
    """
    with _approval_lock:
        return _approve_proposal_impl(
            db, proposal_id=proposal_id, actor=actor, actor_role=actor_role, today=today
        )


def _approve_proposal_impl(
    db: Session,
    *,
    proposal_id: int,
    actor: str,
    actor_role: str,
    today: date | None = None,
) -> RedistributionProposal:
    settings = get_settings()
    ref_date = today or date.today()

    proposal = db.query(RedistributionProposal).filter(RedistributionProposal.id == proposal_id).first()
    if not proposal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Redistribution proposal not found.")
    if proposal.approval_status != "Pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Proposal is already '{proposal.approval_status}' and cannot be approved again.",
        )

    updated_rows = (
        db.query(RedistributionProposal)
        .filter(
            RedistributionProposal.id == proposal_id,
            RedistributionProposal.approval_status == "Pending",
        )
        .update(
            {
                "approval_status": "Approved",
                "approved_by": actor,
                "reviewed_at": datetime.now(UTC),
            },
            synchronize_session=False,
        )
    )
    if updated_rows != 1:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Proposal was already processed by a concurrent request.",
        )
    db.refresh(proposal)

    src_inv = (
        db.query(Inventory)
        .filter(
            Inventory.facility_id == proposal.source_facility_id,
            Inventory.medicine_id == proposal.medicine_id,
        )
        .first()
    )
    dest_inv = (
        db.query(Inventory)
        .filter(
            Inventory.facility_id == proposal.destination_facility_id,
            Inventory.medicine_id == proposal.medicine_id,
        )
        .first()
    )
    src_batch = db.query(MedicineBatch).filter(MedicineBatch.id == proposal.batch_id).first()
    med = db.query(Medicine).filter(Medicine.id == proposal.medicine_id).first()
    src_fac = db.query(HealthcareFacility).filter(HealthcareFacility.id == proposal.source_facility_id).first()
    dest_fac = db.query(HealthcareFacility).filter(HealthcareFacility.id == proposal.destination_facility_id).first()

    if not all([src_inv, dest_inv, src_batch, med, src_fac, dest_fac]):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Referenced inventory or batch missing.")

    # Safety re-validation (rollback conditional approval if any safety rule fails)
    try:
        if src_batch.is_quarantined or src_batch.expiry_date <= ref_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Safety block: Cannot transfer an expired or quarantined batch.",
            )
        transit_days = math.ceil(proposal.estimated_transit_hours / 24.0)
        if (src_batch.expiry_date - ref_date).days < transit_days + settings.MIN_SHELF_LIFE_AFTER_TRANSIT_DAYS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Safety block: Batch remaining shelf life is insufficient for transit + clinical buffer.",
            )
        if src_batch.quantity < proposal.quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient batch quantity ({src_batch.quantity} available, {proposal.quantity} requested).",
            )
        if src_inv.current_stock - proposal.quantity < src_inv.safety_stock:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Safety block: Transfer would reduce {src_fac.name} below safety stock "
                    f"({src_inv.current_stock - proposal.quantity} < {src_inv.safety_stock})."
                ),
            )
        if med.requires_cold_chain and (not src_fac.has_cold_chain or not dest_fac.has_cold_chain):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Safety block: Cold-chain capability required at both source and destination.",
            )
    except HTTPException:
        db.rollback()
        raise

    # Execute inventory & batch update
    src_batch.quantity -= proposal.quantity
    src_inv.current_stock -= proposal.quantity

    dest_batch = (
        db.query(MedicineBatch)
        .filter(
            MedicineBatch.facility_id == proposal.destination_facility_id,
            MedicineBatch.medicine_id == proposal.medicine_id,
            MedicineBatch.batch_number == src_batch.batch_number,
        )
        .first()
    )
    if dest_batch:
        dest_batch.quantity += proposal.quantity
    else:
        dest_batch = MedicineBatch(
            facility_id=proposal.destination_facility_id,
            medicine_id=proposal.medicine_id,
            batch_number=src_batch.batch_number,
            manufacturing_date=src_batch.manufacturing_date,
            expiry_date=src_batch.expiry_date,
            quantity=proposal.quantity,
            storage_location=dest_inv.storage_location,
            is_quarantined=False,
        )
        db.add(dest_batch)

    dest_inv.current_stock += proposal.quantity

    proposal.approval_status = "Approved"
    proposal.approved_by = actor
    proposal.reviewed_at = datetime.now(UTC)

    transfer = TransferRecord(
        proposal_id=proposal.id,
        source_facility_id=proposal.source_facility_id,
        destination_facility_id=proposal.destination_facility_id,
        medicine_id=proposal.medicine_id,
        batch_number=proposal.batch_number,
        quantity=proposal.quantity,
        executed_by=actor,
        status="Completed",
    )
    db.add(transfer)

    # Recompute forecasts for source & destination
    sup = db.query(Supplier).filter(Supplier.id == med.supplier_id).first()
    for fac, inv in [(src_fac, src_inv), (dest_fac, dest_inv)]:
        hist = (
            db.query(ConsumptionHistory)
            .filter(ConsumptionHistory.facility_id == fac.id, ConsumptionHistory.medicine_id == med.id)
            .order_by(ConsumptionHistory.date.asc())
            .all()
        )
        fc_data = compute_forecast_for_item(
            facility=fac, medicine=med, supplier=sup, inventory=inv, history_rows=hist, today=ref_date
        )
        fc_row = (
            db.query(Forecast)
            .filter(Forecast.facility_id == fac.id, Forecast.medicine_id == med.id)
            .first()
        )
        if fc_row:
            fc_row.avg_daily_demand = fc_data["avg_daily_demand"]
            fc_row.predicted_days_remaining = fc_data["predicted_days_remaining"]
            fc_row.estimated_stockout_date = fc_data["estimated_stockout_date"]
            fc_row.reorder_point = fc_data["reorder_point"]
            fc_row.risk_score = fc_data["risk_score"]
            fc_row.risk_level = fc_data["risk_level"]
            fc_row.recommended_replenishment_qty = fc_data["recommended_replenishment_qty"]
            fc_row.explanation = fc_data["explanation"]

        # Resolve stockout alerts if destination is no longer Critical/High
        if fac.id == dest_fac.id and fc_data["risk_level"] in ("Low", "Medium"):
            open_alerts = (
                db.query(Alert)
                .filter(
                    Alert.facility_id == dest_fac.id,
                    Alert.medicine_id == med.id,
                    Alert.alert_type == "Stockout",
                    Alert.is_resolved == False,  # noqa: E712
                )
                .all()
            )
            for al in open_alerts:
                al.is_resolved = True
                al.resolved_at = datetime.now(UTC)

    log_audit(
        db,
        actor=actor,
        actor_role=actor_role,
        action="APPROVE_REDISTRIBUTION",
        entity_type="RedistributionProposal",
        entity_id=proposal.id,
        details=(
            f"Approved transfer {proposal.proposal_code}: {proposal.quantity} {med.unit} of {med.name} "
            f"(Batch {proposal.batch_number}) from {src_fac.name} to {dest_fac.name}."
        ),
    )

    db.commit()
    cache_invalidate_all()
    db.refresh(proposal)
    return proposal


def reject_proposal(
    db: Session,
    *,
    proposal_id: int,
    actor: str,
    actor_role: str,
    notes: str | None = None,
) -> RedistributionProposal:
    proposal = db.query(RedistributionProposal).filter(RedistributionProposal.id == proposal_id).first()
    if not proposal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Redistribution proposal not found.")
    if proposal.approval_status != "Pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Proposal is already '{proposal.approval_status}'.",
        )
    proposal.approval_status = "Rejected"
    proposal.approved_by = actor
    proposal.reviewed_at = datetime.now(UTC)
    if notes:
        proposal.reason = f"{proposal.reason} [Rejection note: {notes}]"

    log_audit(
        db,
        actor=actor,
        actor_role=actor_role,
        action="REJECT_REDISTRIBUTION",
        entity_type="RedistributionProposal",
        entity_id=proposal.id,
        details=f"Rejected transfer {proposal.proposal_code}. Notes: {notes or 'None'}",
    )
    db.commit()
    cache_invalidate_all()
    db.refresh(proposal)
    return proposal
