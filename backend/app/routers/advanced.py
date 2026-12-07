from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.agents import CentralAIOrchestrator, rag_query_docs
from app.services.anomaly import detect_consumption_anomalies
from app.services.decision_ai import answer_question
from app.services.digital_twin import get_digital_twin_state, run_what_if_scenario
from app.services.llm import synthesize_grounded_answer
from app.services.optimizer import solve_network_redistribution_lp

router = APIRouter(prefix="/api", tags=["Advanced Intelligence & Digital Twin"])


class WhatIfRequest(BaseModel):
    scenario_type: str = "demand_spike"
    demand_increase_pct: float = 40.0
    supplier_delay_days: int = 5
    target_facility_id: int | None = None
    target_medicine_id: int | None = None
    blocked_facility_id: int | None = None


class RAGRequest(BaseModel):
    question: str


@router.get("/anomalies")
def list_anomalies(facility_id: int | None = None, db: Session = Depends(get_db)):
    return detect_consumption_anomalies(db, facility_id=facility_id)


@router.get("/optimizer/solve")
def run_lp_optimizer(db: Session = Depends(get_db)):
    return solve_network_redistribution_lp(db)


@router.get("/agents/orchestrate")
def orchestrate_multi_agent(db: Session = Depends(get_db)):
    return CentralAIOrchestrator().coordinate(db)


@router.post("/ai/rag")
def rag_intelligence(payload: RAGRequest, db: Session = Depends(get_db)):
    live = answer_question(db, payload.question)
    docs = rag_query_docs(payload.question)
    doc_snippets = [f"[{d['section']}] {d['snippet']}" for d in docs]
    synthesized, used_llm = synthesize_grounded_answer(
        question=payload.question,
        deterministic_answer=live["answer"],
        supporting_facts=live.get("supporting_facts", []) + doc_snippets,
        recommended_actions=live.get("recommended_actions", []),
    )
    return {
        **live,
        "answer": synthesized,
        "doc_citations": docs,
        "engine": (
            "Gemini Flash + Multi-Agent RAG Intelligence"
            if used_llm
            else "Multi-Agent RAG + Live Database Intelligence"
        ),
    }


@router.get("/digital-twin")
def digital_twin(db: Session = Depends(get_db)):
    return get_digital_twin_state(db)


@router.post("/what-if/run")
def what_if_simulation(payload: WhatIfRequest, db: Session = Depends(get_db)):
    return run_what_if_scenario(
        db,
        scenario_type=payload.scenario_type,
        demand_increase_pct=payload.demand_increase_pct,
        supplier_delay_days=payload.supplier_delay_days,
        target_facility_id=payload.target_facility_id,
        target_medicine_id=payload.target_medicine_id,
        blocked_facility_id=payload.blocked_facility_id,
    )
