from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.models import (
    Forecast,
    HealthcareFacility,
    Inventory,
    Medicine,
    RedistributionProposal,
    Supplier,
)
from app.services.expiry import get_expiry_intelligence
from app.services.procurement import get_procurement_recommendations


def get_decision_briefs(db: Session) -> list[dict]:
    """Generate structured, explainable AI decision briefs from live DB calculations."""
    forecasts = (
        db.query(Forecast)
        .filter(Forecast.risk_level.in_(["Critical", "High"]))
        .order_by(Forecast.risk_score.desc(), Forecast.predicted_days_remaining.asc())
        .all()
    )
    facilities = {f.id: f for f in db.query(HealthcareFacility).all()}
    medicines = {m.id: m for m in db.query(Medicine).all()}
    suppliers = {s.id: s for s in db.query(Supplier).all()}
    inv_map = {(i.facility_id, i.medicine_id): i for i in db.query(Inventory).all()}
    pending_proposals = (
        db.query(RedistributionProposal)
        .filter(RedistributionProposal.approval_status == "Pending")
        .all()
    )
    proposal_by_dest = {(p.destination_facility_id, p.medicine_id): p for p in pending_proposals}

    briefs: list[dict] = []
    for fc in forecasts:
        fac = facilities.get(fc.facility_id)
        med = medicines.get(fc.medicine_id)
        inv = inv_map.get((fc.facility_id, fc.medicine_id))
        if not fac or not med or not inv:
            continue
        sup = suppliers[med.supplier_id]

        # Find alternative facilities with surplus above safety_stock + 14d demand
        alternatives = []
        for (alt_fac_id, alt_med_id), alt_inv in inv_map.items():
            if alt_med_id != med.id or alt_fac_id == fac.id:
                continue
            alt_fac = facilities.get(alt_fac_id)
            if not alt_fac:
                continue
            surplus = alt_inv.current_stock - int(alt_inv.safety_stock + alt_inv.avg_daily_consumption * 14)
            if surplus > 0:
                alternatives.append({
                    "facility_id": alt_fac.id,
                    "facility_name": alt_fac.name,
                    "surplus_units": surplus,
                    "current_stock": alt_inv.current_stock,
                })

        prop = proposal_by_dest.get((fac.id, med.id))
        if prop:
            src_fac = facilities.get(prop.source_facility_id)
            recommended_action = (
                f"Approve Redistribution Proposal {prop.proposal_code}: transfer {prop.quantity} {med.unit} "
                f"from {src_fac.name if src_fac else 'donor'} (est. transit {prop.estimated_transit_hours}h)."
            )
        elif alternatives:
            best = max(alternatives, key=lambda a: a["surplus_units"])
            recommended_action = (
                f"Generate redistribution from {best['facility_name']} ({best['surplus_units']} {med.unit} surplus) "
                f"and place backup PO with {sup.name}."
            )
        else:
            recommended_action = (
                f"Place expedited purchase order for {fc.recommended_replenishment_qty} {med.unit} "
                f"with {sup.name} (lead time: {sup.lead_time_days} days)."
            )

        stockout_str = fc.estimated_stockout_date.isoformat() if fc.estimated_stockout_date else "N/A"
        if fc.predicted_days_remaining <= 0:
            consequence = (
                f"Immediate stockout active at {fac.name}. Patient care continuity for {med.category} "
                f"is disrupted until emergency replenishment arrives."
            )
        else:
            consequence = (
                f"If no action is taken, {fac.name} will exhaust {med.name} by {stockout_str} "
                f"({fc.predicted_days_remaining:.1f} days), before a standard {sup.lead_time_days}-day "
                f"supplier delivery can arrive."
            )

        briefs.append({
            "id": f"brief-{fac.id}-{med.id}",
            "risk_level": fc.risk_level,
            "risk_score": fc.risk_score,
            "problem_detected": f"{fc.risk_level} Stockout Risk — {med.name}",
            "facility_id": fac.id,
            "facility_name": fac.name,
            "medicine_id": med.id,
            "medicine_name": med.name,
            "days_remaining": fc.predicted_days_remaining,
            "why_happening": (
                f"Current stock ({inv.current_stock} {med.unit}) is below/near safety threshold ({inv.safety_stock} {med.unit}) "
                f"with average demand of {fc.avg_daily_demand:.1f} {med.unit}/day ({fc.model_used})."
            ),
            "alternative_facilities": alternatives,
            "recommended_action": recommended_action,
            "if_no_action": consequence,
            "pending_proposal_id": prop.id if prop else None,
        })

    return briefs


def answer_question(db: Session, question: str) -> dict:
    """Deterministic Q&A assistant grounded strictly in live database records."""
    q = question.lower().strip()
    facilities = {f.id: f for f in db.query(HealthcareFacility).all()}
    medicines = {m.id: m for m in db.query(Medicine).all()}
    inv_map = {(i.facility_id, i.medicine_id): i for i in db.query(Inventory).all()}

    # 1. Check if user asks about a specific medicine
    matched_med = None
    for m in medicines.values():
        if m.name.lower() in q or m.generic_name.lower() in q or m.sku.lower() in q:
            matched_med = m
            break

    if matched_med and ("why" in q or "explain" in q or "critical" in q or "status" in q or "risk" in q):
        fcs = (
            db.query(Forecast)
            .filter(Forecast.medicine_id == matched_med.id)
            .order_by(Forecast.risk_score.desc())
            .all()
        )
        if not fcs:
            return {
                "question": question,
                "answer": f"No inventory records found for {matched_med.name}.",
                "supporting_facts": [],
                "recommended_actions": [],
            }
        top = fcs[0]
        top_fac = facilities[top.facility_id]
        facts = [
            f"{facilities[f.facility_id].name}: {inv_map[(f.facility_id, f.medicine_id)].current_stock} {matched_med.unit}, "
            f"{f.predicted_days_remaining:.1f} days remaining ({f.risk_level} risk, score {f.risk_score})"
            for f in fcs
        ]
        actions = [
            f"Prioritize {top_fac.name} where {matched_med.name} has {top.predicted_days_remaining:.1f} days left.",
            "Review Smart Redistribution for eligible surplus transfers before placing new POs.",
        ]
        return {
            "question": question,
            "answer": (
                f"{matched_med.name} ({matched_med.sku}) is at highest risk at {top_fac.name} ({top.risk_level}, "
                f"{top.predicted_days_remaining:.1f} days remaining). {top.explanation}"
            ),
            "supporting_facts": facts[:5],
            "recommended_actions": actions,
        }

    # 2. Highest risk medicines
    if "highest risk" in q or "run out" in q or "critical" in q or "shortage" in q:
        top_fcs = (
            db.query(Forecast)
            .filter(Forecast.risk_level.in_(["Critical", "High"]))
            .order_by(Forecast.risk_score.desc(), Forecast.predicted_days_remaining.asc())
            .limit(5)
            .all()
        )
        facts = [
            f"{medicines[f.medicine_id].name} at {facilities[f.facility_id].name}: "
            f"{f.predicted_days_remaining:.1f} days remaining (Risk: {f.risk_level}, Score: {f.risk_score})"
            for f in top_fcs
        ]
        return {
            "question": question,
            "answer": (
                f"There are currently {len(top_fcs)} top-priority critical/high-risk medicine items requiring immediate attention."
                if top_fcs
                else "No medicines are currently in Critical or High stockout risk."
            ),
            "supporting_facts": facts,
            "recommended_actions": [
                "Approve pending redistribution proposals for Critical items.",
                "Trigger expedited procurement where no regional surplus exists.",
            ],
        }

    # 3. Surplus inventory
    if "surplus" in q or "excess" in q or "donor" in q:
        surplus_items = []
        for (fid, mid), inv in inv_map.items():
            surplus = inv.current_stock - int(inv.safety_stock + inv.avg_daily_consumption * 14)
            if surplus > 20:
                surplus_items.append((surplus, facilities[fid].name, medicines[mid].name, medicines[mid].unit))
        surplus_items.sort(reverse=True)
        facts = [f"{fac}: {qty} {unit} transferable surplus of {med}" for qty, fac, med, unit in surplus_items[:6]]
        return {
            "question": question,
            "answer": (
                f"Identified {len(surplus_items)} facility-medicine pairs with transferable surplus above safety stock and 14-day demand."
            ),
            "supporting_facts": facts,
            "recommended_actions": [
                "Use Smart Redistribution to match these donor surpluses with Critical/High-risk facilities."
            ],
        }

    # 4. Reorder this week / procurement
    if "reorder" in q or "purchase" in q or "buy" in q or "procurement" in q:
        recs = get_procurement_recommendations(db)
        week_cutoff = date.today() + timedelta(days=7)
        urgent = [r for r in recs if r["suggested_reorder_date"] <= week_cutoff]
        facts = [
            f"{r['medicine_name']} for {r['facility_name']}: order {r['recommended_purchase_qty']} units "
            f"(est. ${r['estimated_cost']:.2f}) by {r['suggested_reorder_date'].isoformat()} [{r['priority']}]"
            for r in urgent[:6]
        ]
        return {
            "question": question,
            "answer": (
                f"{len(urgent)} medicines should be reordered this week (out of {len(recs)} total procurement recommendations), "
                f"already adjusted to avoid double-ordering with pending redistributions."
            ),
            "supporting_facts": facts,
            "recommended_actions": [
                "Convert Critical and High priority recommendations into Purchase Orders on the Procurement page."
            ],
        }

    # 5. Redistribution opportunities
    if "redistribution" in q or "transfer" in q or "move" in q:
        pending = (
            db.query(RedistributionProposal)
            .filter(RedistributionProposal.approval_status == "Pending")
            .all()
        )
        facts = [
            f"{p.proposal_code}: Move {p.quantity} {medicines[p.medicine_id].unit} of {medicines[p.medicine_id].name} "
            f"from {facilities[p.source_facility_id].name} to {facilities[p.destination_facility_id].name} "
            f"(Transit: {p.estimated_transit_hours}h, Est. savings: ${p.estimated_savings:.2f})"
            for p in pending[:6]
        ]
        return {
            "question": question,
            "answer": f"There are {len(pending)} pending redistribution proposals ready for administrator review.",
            "supporting_facts": facts,
            "recommended_actions": [
                "Review and approve eligible transfers in Smart Redistribution to immediately lower stockout risk."
            ],
        }

    # 6. Expiry
    if "expir" in q or "wastage" in q or "fefo" in q:
        exp = get_expiry_intelligence(db)
        s = exp["summary"]
        return {
            "question": question,
            "answer": (
                f"Expiry intelligence tracks {s['expired_batches']} expired, {s['expiring_7d_batches']} within-7-day, "
                f"and {s['expiring_30d_batches']} within-30-day batches, with {s['potential_wastage_units']} units "
                f"(${s['potential_wastage_value']:.2f}) at wastage risk."
            ),
            "supporting_facts": [
                f"Expired batches requiring quarantine: {s['expired_batches']}",
                f"Expiring within 7 days: {s['expiring_7d_batches']}",
                f"Expiring within 30 days: {s['expiring_30d_batches']}",
            ],
            "recommended_actions": [
                "Quarantine all expired batches immediately.",
                "Enforce FEFO dispensing and redistribute near-expiry surplus where transit allows.",
            ],
        }

    # Default executive summary
    crit_count = db.query(Forecast).filter(Forecast.risk_level == "Critical").count()
    pending_count = db.query(RedistributionProposal).filter(RedistributionProposal.approval_status == "Pending").count()
    return {
        "question": question,
        "answer": (
            f"Network status: {len(facilities)} active facilities tracking {len(medicines)} essential medicines. "
            f"Currently {crit_count} items are at Critical stockout risk and {pending_count} redistribution proposals are pending."
        ),
        "supporting_facts": [
            "Try asking: 'Which medicines are at highest risk?'",
            "Try asking: 'Which facilities have surplus inventory?'",
            "Try asking: 'What medicines should be reordered this week?'",
            "Try asking: 'Show redistribution opportunities.'",
        ],
        "recommended_actions": [
            "Inspect AI Decision Intelligence briefs or run the Live Simulation."
        ],
    }
