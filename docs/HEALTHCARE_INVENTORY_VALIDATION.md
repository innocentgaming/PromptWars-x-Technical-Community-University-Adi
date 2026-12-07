# MediStock AI — Healthcare Inventory Validation Report

## Validated Business Rules & Invariants
1. **Non-Negative Stock (`models.py`, `schemas.py`):** SQLAlchemy `CheckConstraint("current_stock >= 0")` + Pydantic `ge=0` (`test_property_days_remaining_and_invalid_input_rejection` rejects negative stock with `422`).
2. **FEFO & Expiry Exclusion (`expiry.py`, `redistribution.py`):** Expired (`expiry_date <= ref_date`), quarantined (`is_quarantined=True`), and insufficient-post-transit-shelf-life batches are blocked (`test_never_transfer_expired_batch`, `test_fefo_selects_soonest_safe_expiring_batch`).
3. **Donor Safety Stock (`redistribution.py`, `optimizer.py`):** Donor stock cannot fall below `safety_stock` (`test_never_reduce_donor_below_safety_stock`, `test_healthcare_invariants_across_all_proposals_and_milp`).
4. **Cold-Chain Compatibility (`redistribution.py`, `optimizer.py`, `inventory.py`):** Cold-chain medicines (`requires_cold_chain=True`) cannot be transferred or ingested into facilities with `has_cold_chain=False`.
5. **Procurement Double-Order Prevention (`procurement.py`):** Accounts for `incoming_order_qty`, open `PurchaseOrder`s (`Draft`, `Ordered`, `In Transit`), pending redistributions, and missing/zero supplier lead times (safe 7d default), exposing `expected_coverage_days` (`test_procurement_avoids_double_ordering`).
6. **Human Oversight & Simulation Separation:** Proposals require authenticated `Admin`/`FacilityManager` approval (`Pending` -> `Approved`); What-If simulations never mutate database inventory (`test_what_if_does_not_mutate_db_and_procurement_avoids_double_order`); UI clearly labels simulated network data.

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
