from datetime import date

import pytest
from fastapi import HTTPException

from app.models import HealthcareFacility, Inventory, MedicineBatch, RedistributionProposal
from app.services.expiry import get_expiry_intelligence
from app.services.redistribution import approve_proposal


def test_expiry_detection_windows(db_session):
    data = get_expiry_intelligence(db_session)
    summary = data["summary"]
    assert summary["expired_batches"] >= 1
    assert summary["expiring_7d_batches"] >= 2
    assert summary["expiring_30d_batches"] >= 2
    assert summary["potential_wastage_units"] > 0


def test_never_transfer_expired_batch(db_session):
    expired = db_session.query(MedicineBatch).filter(MedicineBatch.expiry_date < date.today()).first()
    assert expired is not None

    # Attempt to create and approve a proposal referencing an expired batch
    dest = db_session.query(HealthcareFacility).filter(HealthcareFacility.id != expired.facility_id).first()
    prop = RedistributionProposal(
        proposal_code="TEST-EXP-001",
        source_facility_id=expired.facility_id,
        destination_facility_id=dest.id,
        medicine_id=expired.medicine_id,
        batch_id=expired.id,
        batch_number=expired.batch_number,
        quantity=1,
        distance_km=10.0,
        estimated_transit_hours=2.0,
        reason="Test",
        risk_reduction_summary="Test",
        estimated_savings=10.0,
        approval_status="Pending",
    )
    db_session.add(prop)
    db_session.commit()

    with pytest.raises(HTTPException) as exc:
        approve_proposal(db_session, proposal_id=prop.id, actor="admin", actor_role="Admin")
    assert exc.value.status_code == 400
    assert "expired" in exc.value.detail.lower()


def test_never_reduce_donor_below_safety_stock(db_session):
    prop = db_session.query(RedistributionProposal).filter(RedistributionProposal.approval_status == "Pending").first()
    assert prop is not None
    src_inv = (
        db_session.query(Inventory)
        .filter(Inventory.facility_id == prop.source_facility_id, Inventory.medicine_id == prop.medicine_id)
        .first()
    )
    # Force source stock down to safety_stock so transfer would breach safety_stock
    src_inv.current_stock = src_inv.safety_stock
    db_session.commit()

    with pytest.raises(HTTPException) as exc:
        approve_proposal(db_session, proposal_id=prop.id, actor="admin", actor_role="Admin")
    assert exc.value.status_code == 400
    assert "safety stock" in exc.value.detail.lower()


def test_approval_updates_inventory_and_blocks_double_approval(db_session):
    prop = db_session.query(RedistributionProposal).filter(RedistributionProposal.approval_status == "Pending").first()
    assert prop is not None

    src_inv = (
        db_session.query(Inventory)
        .filter(Inventory.facility_id == prop.source_facility_id, Inventory.medicine_id == prop.medicine_id)
        .first()
    )
    dest_inv = (
        db_session.query(Inventory)
        .filter(Inventory.facility_id == prop.destination_facility_id, Inventory.medicine_id == prop.medicine_id)
        .first()
    )
    src_before = src_inv.current_stock
    dest_before = dest_inv.current_stock

    approved = approve_proposal(db_session, proposal_id=prop.id, actor="Dr. Vance", actor_role="Admin")
    assert approved.approval_status == "Approved"

    db_session.refresh(src_inv)
    db_session.refresh(dest_inv)
    assert src_inv.current_stock == src_before - prop.quantity
    assert dest_inv.current_stock == dest_before + prop.quantity

    # Concurrent / duplicate approval must fail
    with pytest.raises(HTTPException) as exc:
        approve_proposal(db_session, proposal_id=prop.id, actor="Dr. Vance", actor_role="Admin")
    assert exc.value.status_code == 400
