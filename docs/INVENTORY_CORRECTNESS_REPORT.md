# MediStock AI — Inventory Correctness Report

## Stock State Definitions
- **Physical / Usable Stock (`Inventory.current_stock`):** Active non-quarantined units available for dispensing. Quarantined batches deduct from `current_stock` (`backend/app/routers/expiry.py`).
- **Safety Stock (`Inventory.safety_stock`):** Minimum protected buffer enforced by both `redistribution.py` and `optimizer.py`.
- **Incoming Stock (`Inventory.incoming_order_qty`):** Open PO units factored into procurement & risk scoring without double-counting.
- **Batch Traceability (`MedicineBatch` & `TransferRecord`):** Every approved redistribution deducts from the source `MedicineBatch` and credits/creates the matching batch at the destination inside a single DB transaction.

## Verification
- `CheckConstraint("current_stock >= 0")` prevents negative stock at the DB level (`test_agent_failure_isolation_request_id_and_db_check_constraint`).
- Duplicate/concurrent approval prevention verified in `test_approval_updates_inventory_and_blocks_double_approval`.
