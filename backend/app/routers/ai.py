from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import CurrentUser, require_roles
from app.config import get_settings
from app.database import get_db
from app.schemas import AIAskRequest, AIAskResponse
from app.services.audit import log_audit
from app.services.decision_ai import answer_question, get_decision_briefs
from app.services.llm import synthesize_grounded_answer
from app.services.simulation import (
    execute_simulation_transfer,
    get_simulation_state,
    reset_simulation_state,
)

router = APIRouter(prefix="/api", tags=["AI & Live Simulation"])


class SimulationResetRequest(BaseModel):
    confirm: str = ""


@router.get("/ai/briefs")
def list_ai_briefs(db: Session = Depends(get_db)):
    return get_decision_briefs(db)


@router.post("/ai/ask", response_model=AIAskResponse)
def ask_ai_assistant(payload: AIAskRequest, db: Session = Depends(get_db)):
    base = answer_question(db, payload.question)
    synthesized, used_llm = synthesize_grounded_answer(
        question=payload.question,
        deterministic_answer=base["answer"],
        supporting_facts=base.get("supporting_facts", []),
        recommended_actions=base.get("recommended_actions", []),
    )
    base["answer"] = synthesized
    if used_llm:
        base["engine"] = "Gemini Flash + Deterministic Grounded Engine"
    return AIAskResponse(**base)


@router.get("/simulation/state")
def simulation_state(db: Session = Depends(get_db)):
    return get_simulation_state(db)


@router.post("/simulation/execute")
def simulation_execute(
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(require_roles("Admin", "FacilityManager")),
):
    return execute_simulation_transfer(db, actor=user.username, actor_role=user.role)


@router.post("/simulation/reset")
def simulation_reset(
    payload: SimulationResetRequest | None = None,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(require_roles("Admin")),
):
    settings = get_settings()
    if settings.ENVIRONMENT.lower() == "production" or not settings.ENABLE_DEMO_RESET:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo simulation reset is disabled in production environments.",
        )
    if not payload or payload.confirm != "RESET_SIMULATION":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit confirmation required: {\"confirm\": \"RESET_SIMULATION\"}.",
        )
    state = reset_simulation_state(db)
    log_audit(
        db,
        actor=user.username,
        actor_role=user.role,
        action="SIMULATION_RESET",
        entity_type="System",
        entity_id="simulation",
        details="Admin explicitly reset simulated dataset.",
    )
    db.commit()
    return state
