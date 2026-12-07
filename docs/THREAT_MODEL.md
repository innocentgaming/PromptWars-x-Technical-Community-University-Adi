# MediStock AI — Threat Model

| Threat | Vector | Mitigation Implemented | Verification | Residual Risk |
|---|---|---|---|---|
| T1: Privilege Escalation | Spoofing `X-User-Role: Admin` or registering as Admin | `get_current_user` validates signed HS256 JWT (`iss`, `aud`, `exp`); `/api/auth/register` hardcodes `Viewer` | `test_unauthenticated_and_forged_headers_rejected`, `test_privilege_escalation_and_forged_role_header_with_viewer_token` | Low |
| T2: Cross-Facility IDOR | `FacilityManager` modifying another facility's inventory/PO/batch | Server-side `user.facility_id` check on `PATCH /api/inventory/{id}`, `POST /api/inventory/ingest`, `POST /api/procurement/orders`, `POST /api/expiry/{id}/quarantine`, `approve` | `test_cross_facility_isolation_and_unauthorized_approvals` | Low |
| T3: SQL Injection | Malicious SQL in search/filter query params | SQLAlchemy ORM parameterized queries (`search` filtered in Python/ORM) | `test_adversarial_sql_injection_and_rag_prompt_injection` | Low |
| T4: Brute-Force / DoS | Flooding `/api/auth/login` or API routes | Bounded per-IP sliding-window rate limiter (`30/min` auth, `300/min` API) | `test_security_headers_and_rate_limiting` | Single-process memory |
| T5: Destructive DB Wipe | Calling `POST /api/simulation/reset` in prod | Requires `Admin` JWT + `{"confirm": "RESET_SIMULATION"}` + blocked when `ENVIRONMENT=production` | `test_simulation_reset_requires_admin_confirm_and_blocked_in_prod` | Low |
| T6: Prompt Injection / LLM Override | Prompt telling RAG/Gemini to transfer expired stock | Deterministic Python rules compute all facts & enforce constraints; LLM is read-only prose | `test_adversarial_sql_injection_and_rag_prompt_injection` | Low |
