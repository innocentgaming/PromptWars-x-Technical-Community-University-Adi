from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import CurrentUser, require_roles
from app.database import get_db
from app.models import (
    HealthcareFacility,
    Inventory,
    Medicine,
    MedicineBatch,
    RedistributionProposal,
    TransferRecord,
)
from app.schemas import RedistributionActionRequest, RedistributionProposalOut
from app.services.redistribution import (
    approve_proposal,
    generate_redistribution_proposals,
    reject_proposal,
)

router = APIRouter(prefix="/api/redistribution", tags=["Smart Redistribution"])


def _serialize_proposal(
    p: RedistributionProposal,
    fac_map: dict,
    med_map: dict,
    batch_map: dict,
    inv_map: dict,
) -> RedistributionProposalOut:
    src_fac = fac_map.get(p.source_facility_id)
    dest_fac = fac_map.get(p.destination_facility_id)
    med = med_map.get(p.medicine_id)
    batch = batch_map.get(p.batch_id)
    src_inv = inv_map.get((p.source_facility_id, p.medicine_id))
    dest_inv = inv_map.get((p.destination_facility_id, p.medicine_id))

    src_stock = src_inv.current_stock if src_inv else 0
    dest_stock = dest_inv.current_stock if dest_inv else 0
    if p.approval_status == "Pending":
        src_before, src_after = src_stock, max(0, src_stock - p.quantity)
        dest_before, dest_after = dest_stock, dest_stock + p.quantity
    elif p.approval_status == "Approved":
        src_before, src_after = src_stock + p.quantity, src_stock
        dest_before, dest_after = max(0, dest_stock - p.quantity), dest_stock
    else:
        src_before, src_after = src_stock, src_stock
        dest_before, dest_after = dest_stock, dest_stock

    return RedistributionProposalOut(
        id=p.id,
        proposal_code=p.proposal_code,
        source_facility_id=p.source_facility_id,
        source_facility_name=src_fac.name if src_fac else "Unknown",
        destination_facility_id=p.destination_facility_id,
        destination_facility_name=dest_fac.name if dest_fac else "Unknown",
        medicine_id=p.medicine_id,
        medicine_name=med.name if med else "Unknown",
        medicine_sku=med.sku if med else "",
        batch_id=p.batch_id,
        batch_number=p.batch_number,
        batch_expiry_date=batch.expiry_date if batch else None,
        quantity=p.quantity,
        distance_km=p.distance_km,
        estimated_transit_hours=p.estimated_transit_hours,
        reason=p.reason,
        risk_reduction_summary=p.risk_reduction_summary,
        estimated_savings=p.estimated_savings,
        approval_status=p.approval_status,
        approved_by=p.approved_by,
        reviewed_at=p.reviewed_at,
        created_at=p.created_at,
        source_before_stock=src_before,
        source_after_stock=src_after,
        dest_before_stock=dest_before,
        dest_after_stock=dest_after,
    )


@router.get("/proposals", response_model=list[RedistributionProposalOut])
def list_proposals(status_filter: str | None = None, db: Session = Depends(get_db)):
    q = db.query(RedistributionProposal)
    if status_filter and status_filter != "All":
        q = q.filter(RedistributionProposal.approval_status == status_filter)
    proposals = q.order_by(RedistributionProposal.created_at.desc(), RedistributionProposal.id.desc()).all()

    fac_map = {f.id: f for f in db.query(HealthcareFacility).all()}
    med_map = {m.id: m for m in db.query(Medicine).all()}
    batch_map = {b.id: b for b in db.query(MedicineBatch).all()}
    inv_map = {(i.facility_id, i.medicine_id): i for i in db.query(Inventory).all()}

    return [_serialize_proposal(p, fac_map, med_map, batch_map, inv_map) for p in proposals]


@router.post("/generate")
def run_redistribution_engine(
    db: Session = Depends(get_db),
    _user: CurrentUser = Depends(require_roles("Admin", "FacilityManager")),
):
    created = generate_redistribution_proposals(db)
    return {"generated_count": len(created)}


@router.post("/proposals/{proposal_id}/approve", response_model=RedistributionProposalOut)
def approve_redistribution(
    proposal_id: int,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(require_roles("Admin", "FacilityManager")),
):
    prop = db.query(RedistributionProposal).filter(RedistributionProposal.id == proposal_id).first()
    if not prop:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Proposal not found.")
    if (
        user.role == "FacilityManager"
        and user.facility_id is not None
        and user.facility_id not in (prop.source_facility_id, prop.destination_facility_id)
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="FacilityManager can only approve proposals involving their facility.",
        )

    approved = approve_proposal(db, proposal_id=proposal_id, actor=user.username, actor_role=user.role)
    fac_map = {f.id: f for f in db.query(HealthcareFacility).all()}
    med_map = {m.id: m for m in db.query(Medicine).all()}
    batch_map = {b.id: b for b in db.query(MedicineBatch).all()}
    inv_map = {(i.facility_id, i.medicine_id): i for i in db.query(Inventory).all()}
    return _serialize_proposal(approved, fac_map, med_map, batch_map, inv_map)


@router.post("/proposals/{proposal_id}/reject", response_model=RedistributionProposalOut)
def reject_redistribution(
    proposal_id: int,
    payload: RedistributionActionRequest | None = None,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(require_roles("Admin", "FacilityManager")),
):
    rejected = reject_proposal(
        db,
        proposal_id=proposal_id,
        actor=user.username,
        actor_role=user.role,
        notes=payload.notes if payload else None,
    )
    fac_map = {f.id: f for f in db.query(HealthcareFacility).all()}
    med_map = {m.id: m for m in db.query(Medicine).all()}
    batch_map = {b.id: b for b in db.query(MedicineBatch).all()}
    inv_map = {(i.facility_id, i.medicine_id): i for i in db.query(Inventory).all()}
    return _serialize_proposal(rejected, fac_map, med_map, batch_map, inv_map)


@router.get("/transfers")
def list_transfer_records(db: Session = Depends(get_db)):
    records = db.query(TransferRecord).order_by(TransferRecord.executed_at.desc()).all()
    fac_map = {f.id: f.name for f in db.query(HealthcareFacility).all()}
    med_map = {m.id: m.name for m in db.query(Medicine).all()}
    return [
        {
            "id": r.id,
            "proposal_id": r.proposal_id,
            "source_facility_name": fac_map.get(r.source_facility_id, "Unknown"),
            "destination_facility_name": fac_map.get(r.destination_facility_id, "Unknown"),
            "medicine_name": med_map.get(r.medicine_id, "Unknown"),
            "batch_number": r.batch_number,
            "quantity": r.quantity,
            "executed_by": r.executed_by,
            "status": r.status,
            "executed_at": r.executed_at.isoformat(),
        }
        for r in records
    ]
