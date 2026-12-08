# MediStock AI — Enterprise Security Assurance (`ENTERPRISE_SECURITY_ASSURANCE.md`)

**Date:** `2026-12-08` | **Environment:** FastAPI (`auth.py`, `rate_limit.py`, `main.py`)

## 1. STRIDE Threat Model Summary
| Asset / Boundary | STRIDE Threat | Mitigation Implemented | Verification |
|---|---|---|---|
| **JWT Bearer Session** | Spoofing / Tampering | HS256 signature + required `exp`, `iat`, `sub`, `iss`, `aud` claims; `401` token cleanup in `client.ts` | `test_security.py` (`6/6` passed) |
| **Password Store** | Credential Cracking | `hashlib.scrypt` (`n=16384, r=8, p=1, dklen=32`) + `hmac.compare_digest` | Verified in `auth.py` |
| **Inventory & Proposals** | Elevation of Privilege | `require_roles`, server-side role checks, facility-level isolation | `test_cross_facility_isolation_and_unauthorized_approvals` |
| **Simulation Reset** | Repudiation / Tampering | Admin-only + explicit `RESET_SIMULATION` confirmation + blocked when `ENVIRONMENT=production` | `test_simulation_reset_requires_admin_confirm_and_blocked_in_prod` |
| **API Edge** | Denial of Service | Sliding-window rate limiter (`300/min` API, `30/min` auth) + Redis Lua script | `test_security_headers_and_rate_limiting` |
| **Supply Chain** | Vulnerable Packages | `pip-audit -r backend\requirements.txt` (`0` vulns), `npm audit --audit-level=high` (`0` vulns), `permissions: contents: read` in CI | Executed (`task-1715`) |

## 2. Remaining Limitations
- Live distributed Redis & PostgreSQL container tests are defined in `.github/workflows/live-infrastructure-tests.yml` and marked `BLOCKED` locally on this Windows host (`docker`, `psql`, `redis-server` `NOT_FOUND`).
