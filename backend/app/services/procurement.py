import math
from datetime import date, timedelta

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


def get_procurement_recommendations(db: Session, today: date | None = None) -> list[dict]:
    ref_date = today or date.today()
    inventories = db.query(Inventory).all()
    facilities = {f.id: f for f in db.query(HealthcareFacility).all()}
    medicines = {m.id: m for m in db.query(Medicine).all()}
    suppliers = {s.id: s for s in db.query(Supplier).all()}
    forecasts = {(f.facility_id, f.medicine_id): f for f in db.query(Forecast).all()}

    # Sum pending incoming redistributions per (destination_facility_id, medicine_id)
    pending_redist: dict[tuple[int, int], int] = {}
    for p in db.query(RedistributionProposal).filter(RedistributionProposal.approval_status == "Pending").all():
        key = (p.destination_facility_id, p.medicine_id)
        pending_redist[key] = pending_redist.get(key, 0) + p.quantity

    # Sum active open PurchaseOrders per (facility_id, medicine_id)
    open_po_qty: dict[tuple[int, int], int] = {}
    for po in db.query(PurchaseOrder).filter(PurchaseOrder.status.in_(["Draft", "Ordered", "In Transit"])).all():
        key = (po.facility_id, po.medicine_id)
        open_po_qty[key] = open_po_qty.get(key, 0) + po.quantity

    recommendations: list[dict] = []
    for inv in inventories:
        fac = facilities[inv.facility_id]
        med = medicines[inv.medicine_id]
        sup = suppliers.get(med.supplier_id)
        lead_time = sup.lead_time_days if (sup and sup.lead_time_days and sup.lead_time_days > 0) else 7
        sup_name = sup.name if sup else "Default Supplier"
        fc = forecasts.get((inv.facility_id, inv.medicine_id))

        demand = fc.avg_daily_demand if fc else inv.avg_daily_consumption
        days_rem = fc.predicted_days_remaining if fc else (
            round(inv.current_stock / demand, 1) if demand > 0.01 else 999.0
        )
        reorder_pt = fc.reorder_point if fc else inv.reorder_point

        redist_qty = pending_redist.get((inv.facility_id, inv.medicine_id), 0)
        active_po = max(inv.incoming_order_qty, open_po_qty.get((inv.facility_id, inv.medicine_id), 0))

        # Target 30 days demand + safety_stock
        target_stock = int(math.ceil(demand * 30 + inv.safety_stock))
        gross_needed = max(0, target_stock - inv.current_stock - active_po)
        net_needed = max(0, gross_needed - redist_qty)
        avoided_double_order = min(gross_needed, redist_qty)

        # Recommend procurement when effective stock (current + active_po + redist) is at or below reorder_point
        effective_stock = inv.current_stock + active_po + redist_qty
        if net_needed <= 0 or (effective_stock > reorder_pt and days_rem > lead_time + 10):
            continue

        # Suggested reorder date = stockout_date - lead_time_days (clamped to today)
        if demand > 0.01:
            days_until_reorder = max(0, int(math.floor(days_rem - lead_time)))
        else:
            days_until_reorder = 14
        suggested_date = ref_date + timedelta(days=days_until_reorder)

        if days_rem <= 7 or inv.current_stock < inv.safety_stock * 0.5:
            priority = "Critical"
        elif days_rem <= lead_time + 5 or inv.current_stock <= inv.safety_stock:
            priority = "High"
        else:
            priority = "Medium"

        est_cost = round(net_needed * med.unit_cost, 2)
        expected_coverage_days = round((effective_stock + net_needed) / demand, 1) if demand > 0.01 else 999.0
        justification = (
            f"{fac.name} has {inv.current_stock} {med.unit} of {med.name} ({days_rem:.1f} days remaining; "
            f"reorder point {reorder_pt}). Supplier {sup_name} lead time is {lead_time} days. "
            f"Order targets {expected_coverage_days:.1f}d total coverage."
        )
        if avoided_double_order > 0:
            justification += (
                f" Reduced order by {avoided_double_order} {med.unit} to avoid double-ordering "
                f"with pending redistribution."
            )

        recommendations.append({
            "facility_id": fac.id,
            "facility_name": fac.name,
            "medicine_id": med.id,
            "medicine_name": med.name,
            "medicine_sku": med.sku,
            "current_stock": inv.current_stock,
            "incoming_order_qty": active_po,
            "pending_redistribution_qty": redist_qty,
            "avg_daily_demand": round(demand, 2),
            "predicted_days_remaining": days_rem,
            "supplier_id": sup.id,
            "supplier_name": sup.name,
            "supplier_lead_time_days": sup.lead_time_days,
            "recommended_purchase_qty": net_needed,
            "suggested_reorder_date": suggested_date,
            "estimated_cost": est_cost,
            "priority": priority,
            "justification": justification,
            "avoided_double_order_units": avoided_double_order,
        })

    priority_rank = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3}
    recommendations.sort(key=lambda r: (priority_rank.get(r["priority"], 4), r["predicted_days_remaining"]))
    return recommendations
