from pathlib import Path

from sqlalchemy.orm import Session

from app.models import Forecast, HealthcareFacility, Inventory, Medicine, RedistributionProposal
from app.services.anomaly import detect_consumption_anomalies
from app.services.expiry import get_expiry_intelligence
from app.services.optimizer import solve_network_redistribution_lp
from app.services.procurement import get_procurement_recommendations


class ForecastAgent:
    name = "Forecast Agent"
    role = "Demand & Stockout Prediction"

    def run(self, db: Session) -> dict:
        critical = db.query(Forecast).filter(Forecast.risk_level == "Critical").count()
        high = db.query(Forecast).filter(Forecast.risk_level == "High").count()
        total = db.query(Forecast).count()
        top = (
            db.query(Forecast)
            .filter(Forecast.risk_level.in_(["Critical", "High"]))
            .order_by(Forecast.predicted_days_remaining.asc())
            .first()
        )
        summary = f"Evaluated {total} facility-medicine series: {critical} Critical, {high} High risk."
        if top:
            med = db.query(Medicine).filter(Medicine.id == top.medicine_id).first()
            fac = db.query(HealthcareFacility).filter(HealthcareFacility.id == top.facility_id).first()
            summary += f" Most urgent: {med.name} at {fac.code} ({top.predicted_days_remaining:.1f}d left)."
        return {"agent": self.name, "role": self.role, "status": "Completed", "findings": summary, "metrics": {"critical": critical, "high": high}}


class InventoryAgent:
    name = "Inventory Agent"
    role = "Surplus, Deficit & Anomaly Detection"

    def run(self, db: Session) -> dict:
        invs = db.query(Inventory).all()
        surplus_pairs = sum(
            1 for i in invs if i.current_stock > int(i.safety_stock + i.avg_daily_consumption * 14)
        )
        anomalies = detect_consumption_anomalies(db)
        summary = (
            f"Scanned {len(invs)} inventory records: {surplus_pairs} hold transferable surplus; "
            f"IsolationForest detected {len(anomalies)} recent consumption anomalies."
        )
        return {
            "agent": self.name,
            "role": self.role,
            "status": "Completed",
            "findings": summary,
            "metrics": {"surplus_pairs": surplus_pairs, "anomalies_count": len(anomalies)},
            "top_anomalies": anomalies[:3],
        }


class ExpiryAgent:
    name = "Expiry Agent"
    role = "Batch Shelf-Life & FEFO Monitoring"

    def run(self, db: Session) -> dict:
        exp = get_expiry_intelligence(db)
        s = exp["summary"]
        summary = (
            f"Flagged {s['expired_batches']} expired batches for quarantine, "
            f"{s['expiring_7d_batches']} within 7d, and {s['expiring_30d_batches']} within 30d "
            f"({s['potential_wastage_units']} units / ${s['potential_wastage_value']:.2f} wastage risk)."
        )
        return {"agent": self.name, "role": self.role, "status": "Completed", "findings": summary, "metrics": s}


class RedistributionAgent:
    name = "Redistribution Agent"
    role = "PuLP MILP Transfer Optimisation"

    def run(self, db: Session) -> dict:
        opt = solve_network_redistribution_lp(db)
        pending = db.query(RedistributionProposal).filter(RedistributionProposal.approval_status == "Pending").count()
        summary = (
            f"{opt['solver']} status: {opt['solver_status']}. "
            f"Optimal plan covers {opt['total_units_redistributed']} shortage units "
            f"({opt['shortage_coverage_pct']}% of eligible deficit) with ${opt['total_estimated_savings']:.2f} est. savings. "
            f"{pending} proposals awaiting human approval."
        )
        return {
            "agent": self.name,
            "role": self.role,
            "status": "Completed",
            "findings": summary,
            "metrics": {
                "solver_status": opt["solver_status"],
                "units_optimized": opt["total_units_redistributed"],
                "coverage_pct": opt["shortage_coverage_pct"],
                "pending_approvals": pending,
            },
        }


class ProcurementAgent:
    name = "Procurement Agent"
    role = "Replenishment & Double-Order Prevention"

    def run(self, db: Session) -> dict:
        recs = get_procurement_recommendations(db)
        avoided = sum(r["avoided_double_order_units"] for r in recs)
        total_cost = round(sum(r["estimated_cost"] for r in recs), 2)
        summary = (
            f"Generated {len(recs)} purchase recommendations totaling ${total_cost:,.2f}, "
            f"automatically avoiding {avoided} double-ordered units via pending redistributions."
        )
        return {
            "agent": self.name,
            "role": self.role,
            "status": "Completed",
            "findings": summary,
            "metrics": {"recommendations": len(recs), "avoided_double_orders": avoided, "total_cost": total_cost},
        }


class CentralAIOrchestrator:
    """Phase 17: Coordinates all 5 specialized agents and enforces deterministic safety guardrails."""

    def __init__(self):
        self.agents = [
            ForecastAgent(),
            InventoryAgent(),
            ExpiryAgent(),
            RedistributionAgent(),
            ProcurementAgent(),
        ]

    def coordinate(self, db: Session) -> dict:
        trace = []
        failed_agents = []
        for agent in self.agents:
            try:
                trace.append(agent.run(db))
            except Exception as exc:
                failed_agents.append(agent.name)
                trace.append({
                    "agent": agent.name,
                    "role": agent.role,
                    "status": "Failed",
                    "findings": f"Agent execution failed safely: {type(exc).__name__}",
                    "metrics": {},
                })
        guardrails = [
            "Expired & quarantined batches strictly excluded from all transfer recommendations.",
            "Donor safety stock + 14-day demand buffer enforced via MILP supply constraints.",
            "Cold-chain (2-8C) storage & <=24h transit compatibility verified.",
            "Human-in-the-Loop approval required before any inventory ledger mutation.",
        ]
        return {
            "orchestrator": "Central AI Orchestrator",
            "status": "Degraded" if failed_agents else "Optimal",
            "failed_agents": failed_agents,
            "execution_mode": "Deterministic Multi-Agent Coordination",
            "agent_traces": trace,
            "safety_guardrails": guardrails,
        }


def rag_query_docs(query: str) -> list[dict]:
    """Phase 18: Retrieve relevant sections from verified project documentation (README.md)."""
    readme_path = Path(__file__).resolve().parents[3] / "README.md"
    if not readme_path.exists():
        return []
    text = readme_path.read_text(encoding="utf-8")
    sections = text.split("\n## ")
    keywords = [w.lower() for w in query.split() if len(w) > 2]
    scored = []
    for idx, sec in enumerate(sections):
        sec_text = sec if idx == 0 else "## " + sec
        lower = sec_text.lower()
        score = sum(lower.count(k) for k in keywords)
        if score > 0:
            lines = sec_text.strip().splitlines()
            title = lines[0].lstrip("# ").strip()
            snippet = " ".join(lines[1:6]).strip()[:320]
            scored.append((score, {"source": "README.md", "section": title, "snippet": snippet}))
    scored.sort(key=lambda x: -x[0])
    return [item for _, item in scored[:3]]
