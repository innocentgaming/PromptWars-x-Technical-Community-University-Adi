# MediStock AI — Real-World Pilot Readiness (`REAL_WORLD_PILOT_READINESS.md`)

**Date:** `2026-12-08` | **Status:** **Controlled Pilot Assessment (Simulated Data Only)**

## 1. Capability Classification
- **Demonstrated & Verified Capabilities:** Role-based JWT authentication, multi-facility inventory & FEFO batch tracking, HiGHS MILP redistribution optimization, atomic approval with audit trail, automated CI/CD checks, and live Render deployment.
- **Simulated Capabilities:** Seeded facility network, historical medicine consumption series, supplier lead times, and 9-step Live Simulation scenario (`Simulated Healthcare Network Data` banner).
- **Unverified / Out-of-Scope Assumptions:** Real hospital ERP/HL7/FHIR integration, clinical regulatory certification, and real clinic pharmacist training/SOPs have **not** been executed.

## 2. Pilot Prerequisites Before Live Clinical Rollout
1. Run `.github/workflows/live-infrastructure-tests.yml` against managed PostgreSQL & Redis.
2. Execute hospital catalogue SKU mapping, cold-chain hardware validation, and role/permission provisioning.
3. Complete human NVDA/JAWS accessibility sign-off (`docs/FINAL_MANUAL_ACCESSIBILITY_REPORT.md`) and staff UAT.
