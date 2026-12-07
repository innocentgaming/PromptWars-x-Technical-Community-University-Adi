from datetime import UTC, datetime, timedelta

import jwt

from app.config import get_settings
from main import clear_rate_limiter


def test_unauthenticated_and_forged_headers_rejected(client):
    inv = client.get("/api/inventory").json()[0]

    # No token -> 401 even if forged X-User-Role: Admin header is sent
    r = client.patch(
        f"/api/inventory/{inv['id']}",
        json={"current_stock": 99},
        headers={"X-User-Role": "Admin", "X-User-Name": "Hacker"},
    )
    assert r.status_code == 401

    # Unauthenticated reset -> 401
    r_reset = client.post("/api/simulation/reset", json={"confirm": "RESET_SIMULATION"})
    assert r_reset.status_code == 401


def test_expired_and_invalid_signature_tokens_rejected(client):
    settings = get_settings()
    inv = client.get("/api/inventory").json()[0]

    # Expired token -> 401
    expired_payload = {
        "sub": "1",
        "username": "admin",
        "role": "Admin",
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "iat": int((datetime.now(UTC) - timedelta(minutes=10)).timestamp()),
        "exp": int((datetime.now(UTC) - timedelta(minutes=5)).timestamp()),
    }
    expired_token = jwt.encode(expired_payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    r_exp = client.patch(
        f"/api/inventory/{inv['id']}",
        json={"current_stock": 50},
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert r_exp.status_code == 401
    assert "expired" in r_exp.json()["detail"].lower()

    # Wrong issuer / audience -> 401
    bad_iss = jwt.encode(
        {
            "sub": "1",
            "role": "Admin",
            "iss": "evil-issuer",
            "aud": settings.JWT_AUDIENCE,
            "iat": int(datetime.now(UTC).timestamp()),
            "exp": int((datetime.now(UTC) + timedelta(minutes=10)).timestamp()),
        },
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    r_iss = client.patch(
        f"/api/inventory/{inv['id']}",
        json={"current_stock": 50},
        headers={"Authorization": f"Bearer {bad_iss}"},
    )
    assert r_iss.status_code == 401

    # Invalid signature -> 401
    bad_token = jwt.encode(
        {"sub": "1", "role": "Admin"},
        "wrong-secret-key-at-least-32-bytes-long-for-hs256",
        algorithm="HS256",
    )
    r_bad = client.patch(
        f"/api/inventory/{inv['id']}",
        json={"current_stock": 50},
        headers={"Authorization": f"Bearer {bad_token}"},
    )
    assert r_bad.status_code == 401


def test_privilege_escalation_and_forged_role_header_with_viewer_token(client, viewer_headers):
    inv = client.get("/api/inventory").json()[0]

    # Register endpoint must ignore any client-supplied role and create Viewer only
    reg = client.post(
        "/api/auth/register",
        json={
            "username": "new_user",
            "full_name": "New User",
            "email": "new@medistock.sim",
            "password": "StrongPassword!1",
            "role": "Admin",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["role"] == "Viewer"

    # Viewer token + forged X-User-Role: Admin header -> still 403
    r = client.patch(
        f"/api/inventory/{inv['id']}",
        json={"current_stock": 99},
        headers={**viewer_headers, "X-User-Role": "Admin"},
    )
    assert r.status_code == 403


def test_cross_facility_isolation_and_unauthorized_approvals(client, manager_headers, viewer_headers):
    facs = {f["code"]: f for f in client.get("/api/facilities").json()}
    fac1_id = facs["FAC-01"]["id"]

    # clinic_mgr belongs to FAC-02; attempting to modify FAC-01 inventory (even with forged X-Facility-Id) -> 403
    fac1_inv = next(i for i in client.get("/api/inventory").json() if i["facility_id"] == fac1_id)
    r_inv = client.patch(
        f"/api/inventory/{fac1_inv['id']}",
        json={"current_stock": 50},
        headers={**manager_headers, "X-Facility-Id": str(fac1_id)},
    )
    assert r_inv.status_code == 403

    # clinic_mgr attempting to create PO for FAC-01 -> 403
    r_po = client.post(
        "/api/procurement/orders",
        json={"facility_id": fac1_id, "medicine_id": fac1_inv["medicine_id"], "quantity": 10},
        headers=manager_headers,
    )
    assert r_po.status_code == 403

    # Viewer attempting to approve redistribution -> 403
    props = client.get("/api/redistribution/proposals?status_filter=Pending").json()
    assert len(props) > 0
    r_app = client.post(f"/api/redistribution/proposals/{props[0]['id']}/approve", headers=viewer_headers)
    assert r_app.status_code == 403


def test_simulation_reset_requires_admin_confirm_and_blocked_in_prod(client, admin_headers, viewer_headers):
    # Viewer blocked
    r_v = client.post("/api/simulation/reset", json={"confirm": "RESET_SIMULATION"}, headers=viewer_headers)
    assert r_v.status_code == 403

    # Admin without confirmation blocked
    r_no = client.post("/api/simulation/reset", json={"confirm": "wrong"}, headers=admin_headers)
    assert r_no.status_code == 400

    # Production environment blocks reset even for Admin
    settings = get_settings()
    orig_env = settings.ENVIRONMENT
    settings.ENVIRONMENT = "production"
    try:
        r_prod = client.post("/api/simulation/reset", json={"confirm": "RESET_SIMULATION"}, headers=admin_headers)
        assert r_prod.status_code == 403
    finally:
        settings.ENVIRONMENT = orig_env


def test_security_headers_and_rate_limiting(client):
    r = client.get("/api/health")
    assert r.headers["X-Content-Type-Options"] == "nosniff"
    assert r.headers["X-Frame-Options"] == "DENY"
    assert "Content-Security-Policy" in r.headers

    # Trigger auth rate limit
    clear_rate_limiter()
    settings = get_settings()
    orig_limit = settings.AUTH_RATE_LIMIT_PER_MINUTE
    settings.AUTH_RATE_LIMIT_PER_MINUTE = 3
    try:
        for _ in range(3):
            client.post("/api/auth/login", json={"username": "admin", "password": "wrong"})
        r_limited = client.post("/api/auth/login", json={"username": "admin", "password": "wrong"})
        assert r_limited.status_code == 429
        assert r_limited.headers.get("Retry-After") == "60"
    finally:
        settings.AUTH_RATE_LIMIT_PER_MINUTE = orig_limit
        clear_rate_limiter()
