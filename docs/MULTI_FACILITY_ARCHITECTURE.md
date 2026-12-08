# MediStock AI 2.0 — Multi-Facility Architecture (`MULTI_FACILITY_ARCHITECTURE.md`)

- **Implemented & Tested:** Hierarchy (`Region → Facility → Inventory → Medicine → Batch`), configurable facility profiles (`facility_type`, `region`, `has_cold_chain`, `storage_capacity_units`, `status`), and strict server-side RBAC (`Admin`, `FacilityManager`, `Viewer`) with facility isolation (`test_cross_facility_isolation_and_unauthorized_approvals`, `test_facilities_medicines_inventory_and_forecasts_filters`).
- **Simulated:** Regional 5-facility hospital/clinic network (`seed.py`).
- **Planned (Out of Current Scope):** Multi-tenant SaaS `Organisation` isolation table if onboarding independent hospital groups.
