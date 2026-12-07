# MediStock AI — Optimisation Validation Report

## Mathematical Formulation (`backend/app/services/optimizer.py`)
- **Solver:** SciPy HiGHS MILP (`scipy.optimize.milp`) with integer decision variables `x_{i,j}` (transfer quantity) and `unmet_j` (shortage slack).
- **Objective:** Minimize `sum_j (priority_weight_j * 500 * unmet_j) + sum_{i,j} (unit_cost_{i,j} * x_{i,j})`.
- **Hard Constraints:**
  - Donor supply: `sum_j x_{i,j} <= min(surplus_i, eligible_batch_qty_i)` (never breaches `safety_stock + 14 * demand`).
  - Recipient balance: `sum_i x_{i,j} + unmet_j >= need_j` and `sum_i x_{i,j} <= need_j`.
  - Cold-chain compatibility (`has_cold_chain` and transit <= 24h) and post-transit shelf life (`>= transit_days + 14d`).

## Verification
- `test_pulp_lp_optimizer_solves_optimally`, `test_never_transfer_expired_batch`, `test_never_reduce_donor_below_safety_stock`, `test_procurement_avoids_double_ordering`.
