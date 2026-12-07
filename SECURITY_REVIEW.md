# MediStock AI — Security Review

## Controls Verified
1. **Authentication (`backend/app/auth.py`, `backend/app/routers/auth.py`):**
   - Signed `HS256` JWT Bearer tokens via `PyJWT` with `sub`, `username`, `role`, `facility_id`, `iss` (`medistock-ai`), `aud` (`medistock-clients`), `iat`, and `exp` claims.
   - `decode_access_token` enforces fixed `algorithms=[settings.JWT_ALGORITHM]`, `issuer`, `audience`, and required claims (`exp`, `iat`, `sub`, `iss`, `aud`).
   - Passwords hashed with `hashlib.scrypt(n=16384, r=8, p=1, dklen=32)` + 16-byte random salt and verified via `hmac.compare_digest`.
   - Production startup guard in `backend/main.py` raises `RuntimeError` if `ENVIRONMENT=production` uses the default dev `JWT_SECRET_KEY`.
2. **Authorisation & Facility Isolation:**
   - All mutating endpoints require `require_roles(...)` backed by verified DB `User` lookup; forged `X-User-Role` / `X-Facility-Id` headers are ignored.
   - `FacilityManager` is restricted to their assigned `facility_id` on inventory updates, batch ingestion, batch quarantine, purchase orders, and redistribution approvals.
   - `POST /api/auth/register` strictly assigns `Viewer` role, blocking self-escalation to `Admin`.
3. **API & Simulation Protection:**
   - Sliding-window per-IP rate limiter (`300/min` API, `30/min` auth) with bounded memory eviction (>10,000 keys) returning `429` + `Retry-After`.
   - Security headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`, and `Strict-Transport-Security` (HTTPS/prod).
   - `POST /api/simulation/reset` requires `Admin` JWT, explicit `{"confirm": "RESET_SIMULATION"}`, and is blocked with `403` in `production`.

## Security Tests Executed (`backend/tests/test_security.py`)
- `test_unauthenticated_and_forged_headers_rejected` — PASSED
- `test_expired_and_invalid_signature_tokens_rejected` (including wrong `iss`/`aud`) — PASSED
- `test_privilege_escalation_and_forged_role_header_with_viewer_token` — PASSED
- `test_cross_facility_isolation_and_unauthorized_approvals` — PASSED
- `test_simulation_reset_requires_admin_confirm_and_blocked_in_prod` — PASSED
- `test_security_headers_and_rate_limiting` — PASSED

## Unresolved Risks
- In-memory rate limiter is per-process; multi-worker deployments should back rate limiting with Redis.
- Demo accounts share a documented local password (`MediStock@2026!`) for hackathon evaluation; production deployments must rotate/remove seeded demo users.
