def test_dashboard_reports_alerts_and_settings_endpoints(client, admin_headers):
    # Readiness & Health
    assert client.get("/api/ready").status_code == 200
    assert client.get("/api/health").status_code == 200

    # Dashboard (global & facility-scoped)
    d_all = client.get("/api/dashboard").json()
    assert d_all["kpis"]["total_facilities"] == 5
    d_fac1 = client.get("/api/dashboard?facility_id=1").json()
    assert len(d_fac1["facility_comparison"]) == 1

    # Reports & Analytics
    rep = client.get("/api/reports/analytics").json()
    assert len(rep["heatmap"]) > 0
    assert len(rep["distance_matrix"]) == 10  # 5 choose 2

    # Alerts listing & resolve
    alerts = client.get("/api/alerts").json()
    assert len(alerts) > 0
    r_res = client.post(f"/api/alerts/{alerts[0]['id']}/resolve", headers=admin_headers)
    assert r_res.status_code == 200
    assert r_res.json()["is_resolved"] is True

    # Settings & threshold update
    s_before = client.get("/api/settings").json()
    assert len(s_before["users"]) == 3
    r_upd = client.put(
        "/api/settings/thresholds",
        json={
            "critical_days_threshold": 6,
            "high_days_threshold": 14,
            "medium_days_threshold": 30,
            "min_shelf_life_after_transit_days": 14,
        },
        headers=admin_headers,
    )
    assert r_upd.status_code == 200


def test_facilities_medicines_inventory_and_forecasts_filters(client, admin_headers):
    # Facilities search & create
    facs = client.get("/api/facilities?search=Metro&region=Metro%20Central").json()
    assert len(facs) == 1
    new_fac = client.post(
        "/api/facilities",
        json={
            "code": "FAC-99",
            "name": "Test Regional Hub",
            "facility_type": "Clinic",
            "region": "Metro Central",
            "address": "99 Test Ave",
            "latitude": 37.76,
            "longitude": -122.42,
            "has_cold_chain": False,
            "storage_capacity_units": 10000,
            "contact_name": "Dr. Test",
            "contact_email": "test@sim.org",
        },
        headers=admin_headers,
    )
    assert new_fac.status_code == 201
    # Duplicate facility code -> 400
    dup = client.post(
        "/api/facilities",
        json={
            "code": "FAC-99",
            "name": "Dup",
            "facility_type": "Clinic",
            "region": "Metro",
            "address": "1 St",
            "latitude": 37.7,
            "longitude": -122.4,
            "has_cold_chain": True,
            "storage_capacity_units": 5000,
            "contact_name": "A",
            "contact_email": "a@b.c",
        },
        headers=admin_headers,
    )
    assert dup.status_code == 400

    # Medicines & Inventory filters
    meds = client.get("/api/medicines?category=Antibiotic&search=Amox").json()
    assert len(meds) >= 1
    invs = client.get("/api/inventory?category=Antibiotic&risk_level=Critical&search=FAC-02").json()
    assert len(invs) >= 1

    # Forecasts list & refresh
    fcs = client.get("/api/forecasts?risk_level=Critical&search=Amox").json()
    assert len(fcs) >= 1
    assert client.post("/api/forecasts/refresh", headers=admin_headers).status_code == 200


def test_expiry_quarantine_and_cold_chain_restriction_scenario(client, admin_headers):
    # Scenario 5: Quarantine batch
    exp = client.get("/api/expiry?status_filter=Expired").json()
    assert len(exp["items"]) >= 1
    batch_id = exp["items"][0]["id"]
    q_res = client.post(f"/api/expiry/{batch_id}/quarantine", headers=admin_headers)
    assert q_res.status_code == 200
    assert q_res.json()["is_quarantined"] is True

    # Scenario 6: Cold-chain restricted medicine cannot be ingested into ambient-only FAC-05
    facs = {f["code"]: f for f in client.get("/api/facilities").json()}
    meds = {m["sku"]: m for m in client.get("/api/medicines").json()}
    r_cold = client.post(
        "/api/inventory/ingest",
        json={
            "facility_id": facs["FAC-05"]["id"],
            "medicine_id": meds["MED-006"]["id"],  # Insulin Glargine (Cold Chain)
            "batch_number": "BTH-COLD-BLOCK",
            "manufacturing_date": "2026-01-01",
            "expiry_date": "2027-06-01",
            "quantity": 10,
        },
        headers=admin_headers,
    )
    assert r_cold.status_code == 400
    assert "cold-chain" in r_cold.json()["detail"].lower()


def test_redistribution_reject_procurement_orders_and_decision_ai_branches(client, admin_headers):
    # Reject a pending proposal
    pending = client.get("/api/redistribution/proposals?status_filter=Pending").json()
    assert len(pending) >= 2
    rej = client.post(
        f"/api/redistribution/proposals/{pending[1]['id']}/reject",
        json={"notes": "Route closed"},
        headers=admin_headers,
    )
    assert rej.status_code == 200
    assert rej.json()["approval_status"] == "Rejected"

    # Approve first proposal and check transfer ledger
    app = client.post(f"/api/redistribution/proposals/{pending[0]['id']}/approve", headers=admin_headers)
    assert app.status_code == 200
    transfers = client.get("/api/redistribution/transfers").json()
    assert len(transfers) >= 1

    # Regenerate proposals
    assert client.post("/api/redistribution/generate", headers=admin_headers).status_code == 200

    # Create Purchase Order & list orders
    recs = client.get("/api/procurement/recommendations").json()
    po = client.post(
        "/api/procurement/orders",
        json={
            "facility_id": recs[0]["facility_id"],
            "medicine_id": recs[0]["medicine_id"],
            "quantity": 25,
            "priority": "High",
            "notes": "Test PO",
        },
        headers=admin_headers,
    )
    assert po.status_code == 201
    assert len(client.get("/api/procurement/orders").json()) >= 3

    # Decision AI Briefs & all Q&A intent branches
    briefs = client.get("/api/ai/briefs").json()
    assert len(briefs) > 0
    for q in [
        "Explain why Amoxicillin 500mg is critical",
        "Which facilities have surplus inventory?",
        "What medicines should be reordered this week?",
        "Show redistribution opportunities",
        "What batches are expiring soon?",
        "Give me a general network overview",
    ]:
        ans = client.post("/api/ai/ask", json={"question": q})
        assert ans.status_code == 200
        assert len(ans.json()["answer"]) > 10


def test_what_if_all_scenarios_anomalies_and_admin_user_creation(client, admin_headers):
    # Test all 5 What-If scenarios
    for st in ["demand_spike", "supplier_delay", "facility_stockout", "transport_unavailable", "multi_facility_surge"]:
        res = client.post("/api/what-if/run", json={"scenario_type": st})
        assert res.status_code == 200
        assert res.json()["scenario_type"] == st

    # Anomalies endpoint
    anom = client.get("/api/anomalies")
    assert anom.status_code == 200

    # Admin create user & login
    u = client.post(
        "/api/auth/users",
        json={
            "username": "new_mgr",
            "full_name": "New Manager",
            "email": "mgr@medistock.sim",
            "password": "StrongPassword!9",
            "role": "FacilityManager",
            "facility_id": 1,
        },
        headers=admin_headers,
    )
    assert u.status_code == 201
    login = client.post("/api/auth/login", json={"username": "new_mgr", "password": "StrongPassword!9"})
    assert login.status_code == 200
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {login.json()['access_token']}"})
    assert me.status_code == 200
    assert me.json()["role"] == "FacilityManager"
