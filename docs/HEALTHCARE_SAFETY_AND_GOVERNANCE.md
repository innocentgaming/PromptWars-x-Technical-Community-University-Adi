# MediStock AI — Healthcare Safety & Governance (`HEALTHCARE_SAFETY_AND_GOVERNANCE.md`)

**Date:** `2026-12-08` | **Status:** **PASS (Simulated Healthcare Network Scope)**

## Deterministic Safety Invariants (Verified `52/52` Pytest + `5/5` Mutants Killed)
1. **No negative inventory** (`test_rbac_viewer_blocked_and_invalid_quantity_rejected`, DB constraint).
2. **No expired medicine transfer** (`test_never_transfer_expired_batch`, mutant `M2` killed).
3. **No quarantined medicine transfer** (`test_expiry_quarantine_and_cold_chain_restriction_scenario`).
4. **Donor safety stock preservation** (`test_never_reduce_donor_below_safety_stock`, mutant `M1` killed).
5. **FEFO batch ordering** (`test_fefo_selects_soonest_safe_expiring_batch`).
6. **Cold-chain compatibility** (`test_approve_proposal_blocks_cold_chain_incompatible_destination`, mutant `M3` killed).
7. **Incoming purchase-order accounting & no duplicate procurement** (`test_procurement_avoids_double_ordering`, mutant `M4` killed).
8. **Atomic redistribution approval & facility isolation** (`test_approval_updates_inventory_and_blocks_double_approval`, `test_cross_facility_isolation_and_unauthorized_approvals`).
9. **What-If non-mutation & deterministic AI fallback** (`test_what_if_demand_spike_preserves_baseline_stock_and_db` mutant `M5` killed, `test_gemini_grounded_synthesis_and_fallback`).

*Governance Rule:* AI recommendations explain input evidence and never bypass deterministic safety checks or execute transfers without human administrator approval.
