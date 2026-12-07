def test_procurement_avoids_double_ordering(client):
    recs = client.get("/api/procurement/recommendations").json()
    assert len(recs) > 0
    assert any(r["avoided_double_order_units"] > 0 for r in recs)


def test_rbac_viewer_blocked_and_invalid_quantity_rejected(client, admin_headers, viewer_headers):
    inv = client.get("/api/inventory").json()[0]

    # Viewer cannot update inventory
    r_forbidden = client.patch(
        f"/api/inventory/{inv['id']}",
        json={"current_stock": 100},
        headers=viewer_headers,
    )
    assert r_forbidden.status_code == 403

    # Negative stock rejected with 422
    r_invalid = client.patch(
        f"/api/inventory/{inv['id']}",
        json={"current_stock": -5},
        headers=admin_headers,
    )
    assert r_invalid.status_code == 422


def test_live_simulation_execute_and_reset(client, admin_headers):
    before = client.get("/api/simulation/state").json()
    assert before["ready"] is True
    assert before["facility_a"]["current_stock"] == 5

    res = client.post("/api/simulation/execute", headers=admin_headers).json()
    assert res["after"]["facility_a"]["current_stock"] > 5
    assert res["after"]["facility_a"]["predicted_days_remaining"] > res["before"]["facility_a"]["predicted_days_remaining"]

    reset = client.post(
        "/api/simulation/reset",
        json={"confirm": "RESET_SIMULATION"},
        headers=admin_headers,
    ).json()
    assert reset["facility_a"]["current_stock"] == 5


def test_ai_assistant_grounded_response(client):
    res = client.post("/api/ai/ask", json={"question": "Which medicines are at highest risk?"}).json()
    assert len(res["supporting_facts"]) > 0
    assert "Deterministic" in res["engine"]
