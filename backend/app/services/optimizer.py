import math
from datetime import date

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Forecast, HealthcareFacility, Inventory, Medicine, MedicineBatch
from app.services.cache import cache_get, cache_set
from app.services.redistribution import estimate_transit_hours, haversine_km


def solve_network_redistribution_lp(
    db: Session,
    *,
    today: date | None = None,
    demand_multiplier: float = 1.0,
    blocked_facility_ids: set[int] | None = None,
    stock_overrides: dict[tuple[int, int], int] | None = None,
) -> dict:
    """
    Phase 12: Multi-facility Mixed-Integer Linear Programming (MILP via SciPy HiGHS) optimizer.
    Minimizes weighted expected shortage + transfer cost + wastage risk while strictly
    enforcing donor safety stock, FEFO batch expiry, cold-chain, and transit constraints.
    """
    settings = get_settings()
    ref_date = today or date.today()
    blocked = blocked_facility_ids or set()
    overrides = stock_overrides or {}

    is_default_query = today is None and demand_multiplier == 1.0 and not blocked and not overrides
    if is_default_query:
        cached = cache_get("optimizer:default", ttl_seconds=30.0)
        if cached is not None:
            return cached

    facilities = {
        f.id: f
        for f in db.query(HealthcareFacility).filter(HealthcareFacility.status == "Active").all()
    }
    medicines = {m.id: m for m in db.query(Medicine).all()}
    inventories = db.query(Inventory).all()
    forecasts = {(f.facility_id, f.medicine_id): f for f in db.query(Forecast).all()}
    inv_map = {(i.facility_id, i.medicine_id): i for i in inventories}

    all_batches = (
        db.query(MedicineBatch)
        .filter(
            MedicineBatch.quantity > 0,
            MedicineBatch.is_quarantined == False,  # noqa: E712
        )
        .order_by(MedicineBatch.expiry_date.asc())
        .all()
    )
    batches_by_key: dict[tuple[int, int], list[MedicineBatch]] = {}
    for b in all_batches:
        batches_by_key.setdefault((b.facility_id, b.medicine_id), []).append(b)

    allocations: list[dict] = []
    total_shortage_before = 0
    total_units_moved = 0
    total_transfer_cost = 0.0
    total_savings = 0.0
    solver_statuses: list[bool] = []

    for med_id, med in medicines.items():
        destinations: list[dict] = []
        donors: list[dict] = []

        for fac_id, fac in facilities.items():
            inv = inv_map.get((fac_id, med_id))
            if not inv:
                continue
            if med.requires_cold_chain and not fac.has_cold_chain:
                continue

            current_stock = overrides.get((fac_id, med_id), inv.current_stock)
            fc = forecasts.get((fac_id, med_id))
            base_demand = fc.avg_daily_demand if fc else inv.avg_daily_consumption
            demand = base_demand * demand_multiplier

            target_14d = int(math.ceil(demand * 14 + inv.safety_stock))
            deficit = target_14d - current_stock
            days_rem = round(current_stock / demand, 1) if demand > 0.01 else 999.0

            if deficit > 0 and (days_rem <= settings.HIGH_DAYS_THRESHOLD or current_stock <= inv.safety_stock):
                priority_weight = 3.0 if days_rem <= settings.CRITICAL_DAYS_THRESHOLD else 1.5
                destinations.append({
                    "facility": fac,
                    "inv": inv,
                    "stock": current_stock,
                    "demand": demand,
                    "days_rem": days_rem,
                    "need": deficit,
                    "priority_weight": priority_weight,
                })
            elif fac_id not in blocked:
                surplus = current_stock - target_14d
                if surplus > 0:
                    donors.append({
                        "facility": fac,
                        "inv": inv,
                        "stock": current_stock,
                        "demand": demand,
                        "surplus": surplus,
                    })

        if not destinations or not donors:
            continue

        for d in destinations:
            total_shortage_before += d["need"]

        edges: list[dict] = []
        for src in donors:
            i = src["facility"].id
            if i in blocked:
                continue
            src_batches = batches_by_key.get((i, med_id), [])
            for dest in destinations:
                j = dest["facility"].id
                if i == j or j in blocked:
                    continue

                dist_km = haversine_km(
                    src["facility"].latitude, src["facility"].longitude,
                    dest["facility"].latitude, dest["facility"].longitude,
                )
                transit_hours = estimate_transit_hours(dist_km, med.requires_cold_chain)
                if med.requires_cold_chain and transit_hours > 24.0:
                    continue
                transit_days = math.ceil(transit_hours / 24.0)

                eligible_batch = None
                for b in src_batches:
                    days_to_exp = (b.expiry_date - ref_date).days
                    if days_to_exp > 0 and days_to_exp >= transit_days + settings.MIN_SHELF_LIFE_AFTER_TRANSIT_DAYS:
                        eligible_batch = b
                        break
                if not eligible_batch:
                    continue

                max_edge = min(src["surplus"], eligible_batch.quantity, dest["need"])
                if max_edge <= 0:
                    continue

                days_to_exp = (eligible_batch.expiry_date - ref_date).days
                fefo_bonus = 2.0 if days_to_exp <= 30 else 0.0
                unit_cost = max(0.1, round(0.15 * dist_km + (1.5 if med.requires_cold_chain else 0.5) - fefo_bonus, 3))

                edges.append({
                    "src_id": i,
                    "dest_id": j,
                    "src": src,
                    "dest": dest,
                    "batch": eligible_batch,
                    "dist_km": dist_km,
                    "transit_hours": transit_hours,
                    "unit_cost": unit_cost,
                    "max_edge": max_edge,
                })

        if not edges:
            continue

        n_edges = len(edges)
        n_dests = len(destinations)
        n_vars = n_edges + n_dests

        # Variables: [x_0..x_{n_edges-1}, unmet_0..unmet_{n_dests-1}]
        c = np.zeros(n_vars, dtype=float)
        lb = np.zeros(n_vars, dtype=float)
        ub = np.zeros(n_vars, dtype=float)
        for idx, e in enumerate(edges):
            c[idx] = e["unit_cost"]
            ub[idx] = float(e["max_edge"])
        for d_idx, dest in enumerate(destinations):
            c[n_edges + d_idx] = dest["priority_weight"] * 500.0
            ub[n_edges + d_idx] = float(dest["need"])

        A_rows = []
        con_lb = []
        con_ub = []

        # 1. Donor supply constraints: sum_j x_{i,j} <= surplus_i
        for src in donors:
            row = np.zeros(n_vars, dtype=float)
            has_edge = False
            for idx, e in enumerate(edges):
                if e["src_id"] == src["facility"].id:
                    row[idx] = 1.0
                    has_edge = True
            if has_edge:
                A_rows.append(row)
                con_lb.append(0.0)
                con_ub.append(float(src["surplus"]))

        # 2. Destination demand balance: sum_i x_{i,j} + unmet_j >= need_j
        #    and cap: sum_i x_{i,j} <= need_j
        for d_idx, dest in enumerate(destinations):
            row_bal = np.zeros(n_vars, dtype=float)
            row_cap = np.zeros(n_vars, dtype=float)
            for idx, e in enumerate(edges):
                if e["dest_id"] == dest["facility"].id:
                    row_bal[idx] = 1.0
                    row_cap[idx] = 1.0
            row_bal[n_edges + d_idx] = 1.0
            A_rows.append(row_bal)
            con_lb.append(float(dest["need"]))
            con_ub.append(float(dest["need"]) * 2.0)

            A_rows.append(row_cap)
            con_lb.append(0.0)
            con_ub.append(float(dest["need"]))

        res = milp(
            c=c,
            integrality=np.ones(n_vars, dtype=int),
            bounds=Bounds(lb, ub),
            constraints=LinearConstraint(np.array(A_rows), con_lb, con_ub),
        )
        solver_statuses.append(bool(res.success))
        if not res.success or res.x is None:
            continue

        for idx, e in enumerate(edges):
            qty = int(round(res.x[idx]))
            if qty <= 0:
                continue
            src_fac = e["src"]["facility"]
            dest_fac = e["dest"]["facility"]
            dest_demand = e["dest"]["demand"]
            new_days = round((e["dest"]["stock"] + qty) / dest_demand, 1) if dest_demand > 0.01 else 999.0
            edge_cost = round(qty * e["unit_cost"], 2)
            edge_savings = round(qty * med.unit_cost * 0.25 + 45.0, 2)

            total_units_moved += qty
            total_transfer_cost += edge_cost
            total_savings += edge_savings

            allocations.append({
                "medicine_id": med.id,
                "medicine_name": med.name,
                "medicine_sku": med.sku,
                "unit": med.unit,
                "source_facility_id": src_fac.id,
                "source_code": src_fac.code,
                "source_name": src_fac.name,
                "destination_facility_id": dest_fac.id,
                "destination_code": dest_fac.code,
                "destination_name": dest_fac.name,
                "batch_id": e["batch"].id,
                "batch_number": e["batch"].batch_number,
                "batch_expiry": e["batch"].expiry_date.isoformat(),
                "quantity": qty,
                "distance_km": e["dist_km"],
                "estimated_transit_hours": e["transit_hours"],
                "transfer_cost": edge_cost,
                "estimated_savings": edge_savings,
                "dest_days_before": e["dest"]["days_rem"],
                "dest_days_after": new_days,
            })

    allocations.sort(key=lambda a: (a["dest_days_before"], -a["quantity"]))
    result = {
        "solver": "SciPy HiGHS MILP",
        "solver_status": "Optimal" if solver_statuses and all(solver_statuses) else "No Eligible Transfers",
        "total_shortage_units_detected": total_shortage_before,
        "total_units_redistributed": total_units_moved,
        "shortage_coverage_pct": round((total_units_moved / total_shortage_before) * 100.0, 1) if total_shortage_before > 0 else 100.0,
        "total_transfer_cost": round(total_transfer_cost, 2),
        "total_estimated_savings": round(total_savings, 2),
        "allocations": allocations,
    }
    if is_default_query:
        cache_set("optimizer:default", result)
    return result
