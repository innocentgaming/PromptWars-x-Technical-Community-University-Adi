# MediStock AI — Redistribution Optimisation Audit

## HiGHS MILP & Safety Guardrails (`backend/app/services/optimizer.py`, `redistribution.py`)
- **Solver:** SciPy HiGHS MILP (`scipy.optimize.milp`), cold solve `383.64 ms` (`1.81 MB` peak memory, `Optimal`), warm 30s TTL cache `0.03 ms`.
- **Hard Constraints Enforced:**
  1. Donor inventory strictly retains `safety_stock` + 14-day buffer (`test_never_reduce_donor_below_safety_stock`, `M1` mutant killed).
  2. Expired (`expiry_date <= ref_date`) and quarantined batches excluded (`test_never_transfer_expired_batch`, `M2` mutant killed).
  3. Post-transit shelf-life (`MIN_SHELF_LIFE_AFTER_TRANSIT_DAYS = 14`) and FEFO ordering enforced (`test_fefo_selects_soonest_safe_expiring_batch`).
  4. Cold-chain facility compatibility enforced at both source and destination.
  5. Concurrent approval race protection via `_approval_lock` + atomic conditional SQL `UPDATE ... WHERE id = :id AND approval_status = 'Pending'` + rollback on safety failure (`test_concurrent_duplicate_approvals_only_one_succeeds`).

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
