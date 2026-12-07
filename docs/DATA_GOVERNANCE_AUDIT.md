# MediStock AI — Data Governance & Healthcare Safety Audit

- **Simulated Data Provenance:** All seeded network data is synthetic/simulated and labeled (`Simulated Healthcare Network Data` badge in UI); no real patient PHI/PII is stored or used.
- **Role-Based Access & Minimisation:** `Admin`, `FacilityManager` (scoped to `facility_id`), and `Viewer` (read-only); passwords hashed with `scrypt` + 16-byte CSPRNG salt; JWT tokens (`HS256`, `iss`, `aud`, `exp`, `iat`, `sub`).
- **Auditability:** All inventory updates, batch ingestions, quarantines, proposal generations, approvals/rejections, purchase orders, and facility creations write immutable `AuditLog` entries with UTC-aware timestamps (`DateTime(timezone=True)`).
- **Safe Operational Boundaries:** Human-in-the-Loop approval is mandatory before ledger mutation; `/api/metrics` exposes operational counters without exposing passwords, tokens, or secrets.
- **Regulatory Note:** No formal HIPAA/FDA regulatory certification is claimed; this is a technical engineering assessment of simulated supply-chain workflows.

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
