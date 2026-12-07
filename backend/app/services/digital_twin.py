from sqlalchemy.orm import Session

from app.models import (
    Forecast,
    HealthcareFacility,
    Inventory,
    Medicine,
    PurchaseOrder,
    RedistributionProposal,
    Supplier,
)
from app.services.cache import cache_get, cache_set
from app.services.expiry import get_expiry_intelligence
from app.services.optimizer import solve_network_redistribution_lp


def get_digital_twin_state(db: Session) -> dict:
    """
    Phase 21: Virtual representation of the healthcare supply network:
    facilities, inventory, consumption rates, incoming supplies, expiry risks,
    transfer connections, and predicted shortage points.
    """
    cached = cache_get("digital_twin:default", ttl_seconds=30.0)
    if cached is not None:
        return cached
    facilities = db.query(HealthcareFacility).order_by(HealthcareFacility.code.asc()).all()
    inventories = db.query(Inventory).all()
    forecasts = {(f.facility_id, f.medicine_id): f for f in db.query(Forecast).all()}
    medicines = {m.id: m for m in db.query(Medicine).all()}
    exp_items = get_expiry_intelligence(db)["items"]
    open_pos = db.query(PurchaseOrder).filter(PurchaseOrder.status.in_(["Ordered", "In Transit"])).all()
    proposals = db.query(RedistributionProposal).all()

    nodes = []
    for fac in facilities:
        f_invs = [i for i in inventories if i.facility_id == fac.id]
        f_fcs = [forecasts[(fac.id, i.medicine_id)] for i in f_invs if (fac.id, i.medicine_id) in forecasts]
        f_exp = [b for b in exp_items if b["facility_id"] == fac.id and b["expiry_status"] in ("Expired", "Within 7 Days", "Within 30 Days")]
        f_pos = [po for po in open_pos if po.facility_id == fac.id]

        total_stock = sum(i.current_stock for i in f_invs)
        daily_burn = round(sum(fc.avg_daily_demand for fc in f_fcs), 1)
        incoming_units = sum(i.incoming_order_qty for i in f_invs) + sum(po.quantity for po in f_pos)
        critical_items = [
            {
                "medicine_name": medicines[fc.medicine_id].name,
                "days_remaining": fc.predicted_days_remaining,
                "risk_level": fc.risk_level,
            }
            for fc in sorted(f_fcs, key=lambda x: x.predicted_days_remaining)
            if fc.risk_level in ("Critical", "High")
        ]

        status = "Critical" if any(c["risk_level"] == "Critical" for c in critical_items) else (
            "Warning" if critical_items or f_exp else "Healthy"
        )

        nodes.append({
            "id": fac.id,
            "code": fac.code,
            "name": fac.name,
            "facility_type": fac.facility_type,
            "region": fac.region,
            "latitude": fac.latitude,
            "longitude": fac.longitude,
            "has_cold_chain": fac.has_cold_chain,
            "status": status,
            "total_stock": total_stock,
            "storage_capacity": fac.storage_capacity_units,
            "utilization_pct": round((total_stock / max(1, fac.storage_capacity_units)) * 100.0, 1),
            "daily_consumption_rate": daily_burn,
            "incoming_supplies_units": incoming_units,
            "expiry_risk_batches": len(f_exp),
            "shortage_points": critical_items[:4],
        })

    fac_code_map = {f.id: f.code for f in facilities}
    connections = [
        {
            "id": p.id,
            "proposal_code": p.proposal_code,
            "from_id": p.source_facility_id,
            "from_code": fac_code_map.get(p.source_facility_id, ""),
            "to_id": p.destination_facility_id,
            "to_code": fac_code_map.get(p.destination_facility_id, ""),
            "medicine_name": medicines[p.medicine_id].name if p.medicine_id in medicines else "",
            "quantity": p.quantity,
            "distance_km": p.distance_km,
            "transit_hours": p.estimated_transit_hours,
            "status": p.approval_status,
        }
        for p in proposals
    ]

    result = {"nodes": nodes, "connections": connections}
    cache_set("digital_twin:default", result, ttl_seconds=30.0)
    return result


def run_what_if_scenario(
    db: Session,
    *,
    scenario_type: str,
    demand_increase_pct: float = 40.0,
    supplier_delay_days: int = 5,
    target_facility_id: int | None = None,
    target_medicine_id: int | None = None,
    blocked_facility_id: int | None = None,
) -> dict:
    """
    Phase 22: What-If Scenario Simulator comparing Baseline vs. Stress Scenario vs. PuLP LP Intervention.
    """
    inventories = db.query(Inventory).all()
    forecasts = {(f.facility_id, f.medicine_id): f for f in db.query(Forecast).all()}
    medicines = {m.id: m for m in db.query(Medicine).all()}
    suppliers = {s.id: s for s in db.query(Supplier).all()}

    # Baseline metrics
    baseline_critical = sum(1 for fc in forecasts.values() if fc.risk_level == "Critical")
    baseline_high = sum(1 for fc in forecasts.values() if fc.risk_level == "High")
    baseline_avg_days = round(
        sum(min(fc.predicted_days_remaining, 90.0) for fc in forecasts.values()) / max(1, len(forecasts)), 1
    )

    demand_mult = 1.0
    lead_delay = 0
    stock_overrides: dict[tuple[int, int], int] = {}
    blocked_ids: set[int] = set()

    if scenario_type == "demand_spike":
        demand_mult = 1.0 + (demand_increase_pct / 100.0)
        title = f"Demand Spike (+{demand_increase_pct:.0f}% consumption)"
    elif scenario_type == "supplier_delay":
        lead_delay = supplier_delay_days
        title = f"Supplier Delivery Delay (+{supplier_delay_days} days lead time)"
    elif scenario_type == "facility_stockout":
        fac_id = target_facility_id or (inventories[0].facility_id if inventories else 1)
        med_id = target_medicine_id or (inventories[0].medicine_id if inventories else 1)
        stock_overrides[(fac_id, med_id)] = 0
        title = f"Sudden Facility Stockout (Facility #{fac_id}, Medicine #{med_id} = 0)"
    elif scenario_type == "transport_unavailable":
        b_id = blocked_facility_id or 1
        blocked_ids.add(b_id)
        title = f"Transportation Unavailable (Facility #{b_id} Hub Isolated)"
    else:  # multi_facility_surge
        demand_mult = 1.5
        lead_delay = 3
        title = "Multi-Facility Concurrent Surge (+50% demand & +3d delay)"

    stress_critical = 0
    stress_high = 0
    stress_days_list = []

    for inv in inventories:
        fc = forecasts.get((inv.facility_id, inv.medicine_id))
        med = medicines[inv.medicine_id]
        sup = suppliers[med.supplier_id]
        base_demand = fc.avg_daily_demand if fc else inv.avg_daily_consumption
        sim_demand = base_demand * demand_mult
        sim_stock = stock_overrides.get((inv.facility_id, inv.medicine_id), inv.current_stock)
        sim_lead = sup.lead_time_days + lead_delay

        days_rem = (sim_stock / sim_demand) if sim_demand > 0.01 else 999.0
        stress_days_list.append(min(days_rem, 90.0))

        if sim_stock == 0 or days_rem <= 7 or sim_stock < inv.safety_stock * 0.5:
            stress_critical += 1
        elif days_rem <= max(14, sim_lead) or sim_stock <= inv.safety_stock:
            stress_high += 1

    stress_avg_days = round(sum(stress_days_list) / max(1, len(stress_days_list)), 1)

    # Run PuLP MILP optimizer under stress conditions
    lp_solution = solve_network_redistribution_lp(
        db,
        demand_multiplier=demand_mult,
        blocked_facility_ids=blocked_ids,
        stock_overrides=stock_overrides,
    )

    # Estimate post-intervention critical count
    resolved_by_lp = {
        (a["destination_facility_id"], a["medicine_id"])
        for a in lp_solution["allocations"]
        if a["dest_days_after"] > 7.0
    }
    post_critical = max(0, stress_critical - len(resolved_by_lp))

    return {
        "scenario_title": title,
        "scenario_type": scenario_type,
        "baseline": {
            "critical_items": baseline_critical,
            "high_items": baseline_high,
            "avg_coverage_days": baseline_avg_days,
        },
        "stress_impact": {
            "critical_items": stress_critical,
            "high_items": stress_high,
            "avg_coverage_days": stress_avg_days,
            "additional_critical_risks": max(0, stress_critical - baseline_critical),
        },
        "lp_intervention": {
            "solver_status": lp_solution["solver_status"],
            "units_redistributed": lp_solution["total_units_redistributed"],
            "shortage_coverage_pct": lp_solution["shortage_coverage_pct"],
            "post_intervention_critical_items": post_critical,
            "critical_risks_mitigated": max(0, stress_critical - post_critical),
            "estimated_savings": lp_solution["total_estimated_savings"],
            "top_allocations": lp_solution["allocations"][:6],
        },
    }
