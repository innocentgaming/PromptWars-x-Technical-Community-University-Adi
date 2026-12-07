def test_pulp_lp_optimizer_solves_optimally(client):
    res = client.get("/api/optimizer/solve").json()
    assert res["solver"] == "SciPy HiGHS MILP"
    assert res["solver_status"] == "Optimal"
    assert res["total_units_redistributed"] > 0
    assert len(res["allocations"]) > 0


def test_five_agent_orchestrator(client):
    res = client.get("/api/agents/orchestrate").json()
    assert res["orchestrator"] == "Central AI Orchestrator"
    assert len(res["agent_traces"]) == 5
    agent_names = {a["agent"] for a in res["agent_traces"]}
    assert agent_names == {
        "Forecast Agent",
        "Inventory Agent",
        "Expiry Agent",
        "Redistribution Agent",
        "Procurement Agent",
    }


def test_digital_twin_and_what_if_simulation(client):
    twin = client.get("/api/digital-twin").json()
    assert len(twin["nodes"]) == 5
    assert len(twin["connections"]) > 0

    what_if = client.post(
        "/api/what-if/run",
        json={"scenario_type": "demand_spike", "demand_increase_pct": 40},
    ).json()
    assert what_if["stress_impact"]["critical_items"] >= what_if["baseline"]["critical_items"]
    assert what_if["lp_intervention"]["units_redistributed"] > 0


def test_forecast_benchmarks_and_rag(client):
    invs = client.get("/api/inventory").json()
    first = invs[0]
    detail = client.get(f"/api/forecasts/{first['facility_id']}/{first['medicine_id']}").json()
    assert len(detail["model_benchmarks"]) == 5  # SMA, EWMA, Ridge, RF, GBR
    assert detail["days_remaining_low"] is not None

    rag = client.post("/api/ai/rag", json={"question": "How does MediStock AI prevent stockouts?"}).json()
    assert len(rag["doc_citations"]) > 0


def test_full_ten_step_workflow_end_to_end(client, admin_headers):
    """
    Verifies the complete deliverable workflow:
    Inventory ingestion -> Demand forecasting -> Stockout prediction -> Surplus detection ->
    Redistribution optimisation -> Human approval -> Inventory update -> Risk recalculation ->
    Procurement planning -> Audit reporting.
    """
    from datetime import date, timedelta

    today = date.today()
    facs = {f["code"]: f for f in client.get("/api/facilities").json()}
    meds = {m["sku"]: m for m in client.get("/api/medicines").json()}
    fac1_id = facs["FAC-01"]["id"]
    fac2_id = facs["FAC-02"]["id"]
    med2_id = meds["MED-002"]["id"]

    ingest_res = client.post(
        "/api/inventory/ingest",
        json={
            "facility_id": fac1_id,
            "medicine_id": med2_id,
            "batch_number": "BTH-INGEST-999",
            "manufacturing_date": (today - timedelta(days=30)).isoformat(),
            "expiry_date": (today + timedelta(days=300)).isoformat(),
            "quantity": 40,
            "storage_location": "Receiving Dock A",
        },
        headers=admin_headers,
    )
    assert ingest_res.status_code == 201
    assert "X-Process-Time-Ms" in ingest_res.headers

    fc_before = client.get(f"/api/forecasts/{fac2_id}/{med2_id}").json()
    assert fc_before["avg_daily_demand"] > 0
    assert fc_before["risk_level"] in ("Critical", "High")

    opt = client.get("/api/optimizer/solve").json()
    assert opt["solver_status"] == "Optimal"
    assert opt["total_units_redistributed"] > 0

    sim_exec = client.post("/api/simulation/execute", headers=admin_headers).json()
    assert sim_exec["after"]["facility_a"]["current_stock"] > sim_exec["before"]["facility_a"]["current_stock"]
    assert (
        sim_exec["after"]["facility_a"]["predicted_days_remaining"]
        > sim_exec["before"]["facility_a"]["predicted_days_remaining"]
    )

    # 9. Procurement planning
    proc_recs = client.get("/api/procurement/recommendations").json()
    assert isinstance(proc_recs, list) and len(proc_recs) > 0

    # 10. Audit reporting
    settings_data = client.get("/api/settings").json()
    actions = [a["action"] for a in settings_data["audit_logs"]]
    assert "INGEST_BATCH" in actions
    assert "APPROVE_REDISTRIBUTION" in actions


def test_agent_failure_isolation_request_id_and_db_check_constraint(client, db_session):
    import pytest
    from sqlalchemy.exc import IntegrityError

    from app.models import Inventory
    from app.services.agents import CentralAIOrchestrator

    # 1. X-Request-ID header generation & propagation
    r = client.get("/api/health", headers={"X-Request-ID": "req-audit-123"})
    assert r.headers.get("X-Request-ID") == "req-audit-123"

    # 2. Agent failure isolation (never reports Optimal if an agent crashes)
    orch = CentralAIOrchestrator()
    def _boom(_db):
        raise RuntimeError("Simulated ML failure")
    orch.agents[0].run = _boom
    res = orch.coordinate(db_session)
    assert res["status"] == "Degraded"
    assert "Forecast Agent" in res["failed_agents"]
    assert res["agent_traces"][0]["status"] == "Failed"

    # 3. DB-level CheckConstraint blocks negative stock
    inv = db_session.query(Inventory).first()
    inv.current_stock = -10
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()


def test_gemini_grounded_synthesis_and_fallback(client, monkeypatch):
    import app.services.llm as llm_mod
    from app.config import get_settings

    settings = get_settings()
    orig_key = settings.GEMINI_API_KEY
    settings.GEMINI_API_KEY = "test-key"

    class FakeResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "candidates": [
                    {"content": {"parts": [{"text": "Grounded Gemini summary: Amoxicillin is critical."}]}}
                ]
            }

    try:
        monkeypatch.setattr(llm_mod.httpx, "post", lambda *a, **kw: FakeResp())
        res = client.post("/api/ai/rag", json={"question": "Which medicines are at highest risk?"}).json()
        assert "Gemini Flash" in res["engine"]
        assert "Grounded Gemini summary" in res["answer"]

        # Failure fallback
        def _fail(*_a, **_kw):
            raise RuntimeError("Network timeout")

        monkeypatch.setattr(llm_mod.httpx, "post", _fail)
        res_fb = client.post("/api/ai/ask", json={"question": "Which medicines are at highest risk?"}).json()
        assert "Deterministic" in res_fb["engine"]
    finally:
        settings.GEMINI_API_KEY = orig_key
