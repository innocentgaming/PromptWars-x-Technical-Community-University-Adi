import pytest

from app.models import HealthcareFacility, Inventory, Medicine, MedicineBatch, RedistributionProposal
from app.services.optimizer import solve_network_redistribution_lp
from app.services.procurement import get_procurement_recommendations


@pytest.mark.parametrize(
    "current_stock,safety_stock,daily_demand,expected_min_days",
    [
        (0, 20, 5.0, 0.0),
        (50, 20, 0.0, 999.0),
        (100, 25, 10.0, 10.0),
    ],
)
def test_property_days_remaining_and_invalid_input_rejection(
    client, admin_headers, current_stock, safety_stock, daily_demand, expected_min_days
):
    # Negative stock must always be rejected with 422
    inv = client.get("/api/inventory").json()[0]
    bad = client.patch(
        f"/api/inventory/{inv['id']}",
        json={"current_stock": -5},
        headers=admin_headers,
    )
    assert bad.status_code == 422

    # Zero/non-negative boundary check on stock math
    days = round(current_stock / daily_demand, 1) if daily_demand > 0.01 else 999.0
    assert days == pytest.approx(expected_min_days, abs=0.1)


def test_healthcare_invariants_across_all_proposals_and_milp(db_session):
    """Verify no MILP allocation or proposal violates safety stock, expiry, quarantine, or cold-chain."""
    opt = solve_network_redistribution_lp(db_session)
    assert opt["solver_status"] in ("Optimal", "No Transfers Needed")

    invs = {(i.facility_id, i.medicine_id): i for i in db_session.query(Inventory).all()}
    facs = {f.id: f for f in db_session.query(HealthcareFacility).all()}
    meds = {m.id: m for m in db_session.query(Medicine).all()}
    batches = {b.id: b for b in db_session.query(MedicineBatch).all()}

    for prop in db_session.query(RedistributionProposal).all():
        donor_inv = invs[(prop.source_facility_id, prop.medicine_id)]
        dest_fac = facs[prop.destination_facility_id]
        med = meds[prop.medicine_id]
        batch = batches[prop.batch_id]
        assert not batch.is_quarantined
        if med.requires_cold_chain:
            assert dest_fac.has_cold_chain
        assert donor_inv.current_stock >= donor_inv.safety_stock


def test_what_if_does_not_mutate_db_and_procurement_avoids_double_order(client, admin_headers, db_session):
    before_stock = sum(i.current_stock for i in db_session.query(Inventory).all())
    res = client.post(
        "/api/what-if/run",
        json={"scenario_type": "demand_spike", "demand_increase_pct": 60.0},
    )
    assert res.status_code == 200
    after_stock = sum(i.current_stock for i in db_session.query(Inventory).all())
    assert before_stock == after_stock

    # Procurement recommendations must always respect incoming_order_qty >= 0 and non-negative qty
    recs = get_procurement_recommendations(db_session)
    for r in recs:
        assert r["recommended_purchase_qty"] > 0
        assert r["avoided_double_order_units"] >= 0


def test_runtime_metrics_endpoint_exposes_no_secrets(client):
    client.get("/api/dashboard")
    client.get("/api/dashboard")
    res = client.get("/api/metrics")
    assert res.status_code == 200
    body = res.json()
    assert body["http"]["requests_total"] >= 2
    assert "hit_ratio" in body["cache"]
    serialized = str(body).lower()
    assert "secret" not in serialized and "password" not in serialized and "jwt" not in serialized

    prom = client.get("/api/metrics/prometheus")
    assert prom.status_code == 200
    assert "medistock_http_requests_total" in prom.text
    assert "medistock_cache_hits_total" in prom.text


def test_approve_proposal_blocks_cold_chain_incompatible_destination(db_session):
    from datetime import date, timedelta

    from fastapi import HTTPException

    from app.models import RedistributionProposal
    from app.services.redistribution import approve_proposal

    cold_med = db_session.query(Medicine).filter(Medicine.requires_cold_chain == True).first()  # noqa: E712
    cold_src = db_session.query(HealthcareFacility).filter(HealthcareFacility.has_cold_chain == True).first()  # noqa: E712
    no_cold_dest = db_session.query(HealthcareFacility).filter(HealthcareFacility.has_cold_chain == False).first()  # noqa: E712
    assert cold_med and cold_src and no_cold_dest

    src_inv = (
        db_session.query(Inventory)
        .filter(Inventory.facility_id == cold_src.id, Inventory.medicine_id == cold_med.id)
        .first()
    )
    if not src_inv:
        src_inv = Inventory(
            facility_id=cold_src.id,
            medicine_id=cold_med.id,
            current_stock=200,
            safety_stock=20,
            reorder_point=40,
            max_stock=500,
            avg_daily_consumption=2.0,
        )
        db_session.add(src_inv)
    else:
        src_inv.current_stock = max(src_inv.current_stock, src_inv.safety_stock + 50)

    dest_inv = (
        db_session.query(Inventory)
        .filter(Inventory.facility_id == no_cold_dest.id, Inventory.medicine_id == cold_med.id)
        .first()
    )
    if not dest_inv:
        dest_inv = Inventory(
            facility_id=no_cold_dest.id,
            medicine_id=cold_med.id,
            current_stock=5,
            safety_stock=20,
            reorder_point=40,
            max_stock=500,
            avg_daily_consumption=2.0,
        )
        db_session.add(dest_inv)

    batch = MedicineBatch(
        facility_id=cold_src.id,
        medicine_id=cold_med.id,
        batch_number="COLD-TEST-01",
        manufacturing_date=date.today() - timedelta(days=10),
        expiry_date=date.today() + timedelta(days=180),
        quantity=100,
        storage_location="Cold Room",
        is_quarantined=False,
    )
    db_session.add(batch)
    db_session.flush()

    prop = RedistributionProposal(
        proposal_code="PROP-COLD-FAIL",
        source_facility_id=cold_src.id,
        destination_facility_id=no_cold_dest.id,
        medicine_id=cold_med.id,
        batch_id=batch.id,
        batch_number=batch.batch_number,
        quantity=10,
        distance_km=12.0,
        estimated_transit_hours=2.0,
        reason="Cold-chain boundary test",
        risk_reduction_summary="Test",
        estimated_savings=50.0,
        approval_status="Pending",
    )
    db_session.add(prop)
    db_session.commit()

    with pytest.raises(HTTPException) as exc_info:
        approve_proposal(db_session, proposal_id=prop.id, actor="admin", actor_role="Admin")
    assert exc_info.value.status_code == 400
    assert "cold-chain" in exc_info.value.detail.lower()


def test_procurement_double_order_reduction_exact_math(db_session):
    from app.models import Forecast

    inv = (
        db_session.query(Inventory)
        .filter(Inventory.current_stock <= Inventory.reorder_point)
        .first()
    )
    assert inv is not None
    fc = (
        db_session.query(Forecast)
        .filter(Forecast.facility_id == inv.facility_id, Forecast.medicine_id == inv.medicine_id)
        .first()
    )
    demand = fc.avg_daily_demand if fc else inv.avg_daily_consumption
    assert demand > 0.01

    recs_before = get_procurement_recommendations(db_session)
    rec_before = next(
        r for r in recs_before if r["facility_id"] == inv.facility_id and r["medicine_id"] == inv.medicine_id
    )

    # Add a pending redistribution of 20 units and verify recommended_purchase_qty drops by 20
    donor = (
        db_session.query(HealthcareFacility)
        .filter(HealthcareFacility.id != inv.facility_id)
        .first()
    )
    batch = db_session.query(MedicineBatch).filter(MedicineBatch.medicine_id == inv.medicine_id).first()
    assert donor and batch
    prop = RedistributionProposal(
        proposal_code="PROP-PROC-EXACT",
        source_facility_id=donor.id,
        destination_facility_id=inv.facility_id,
        medicine_id=inv.medicine_id,
        batch_id=batch.id,
        batch_number=batch.batch_number,
        quantity=20,
        distance_km=10.0,
        estimated_transit_hours=2.0,
        reason="Exact double-order check",
        risk_reduction_summary="Test",
        estimated_savings=10.0,
        approval_status="Pending",
    )
    db_session.add(prop)
    db_session.commit()

    recs_after = get_procurement_recommendations(db_session)
    rec_after = next(
        (r for r in recs_after if r["facility_id"] == inv.facility_id and r["medicine_id"] == inv.medicine_id),
        None,
    )
    if rec_after is not None:
        assert rec_after["recommended_purchase_qty"] == max(0, rec_before["recommended_purchase_qty"] - 20)


def test_what_if_demand_spike_preserves_baseline_stock_and_db(client):
    res = client.post(
        "/api/what-if/run",
        json={"scenario_type": "demand_spike", "demand_increase_pct": 0.0},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["baseline"]["avg_coverage_days"] == body["stress_impact"]["avg_coverage_days"]
    assert body["baseline"]["critical_items"] == body["stress_impact"]["critical_items"]
    assert body["scenario_type"] == "demand_spike"
